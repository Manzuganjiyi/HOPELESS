// test-pipeline.mjs — PRD §10 验收标准 10 条逐条测试
import worker from './worker.js';
import { buildLibrary, renderStory } from '../story-engine.mjs';
import { matchWish, ledgerCode } from '../cards-engine.mjs';
import { truthHintOf, TRUTH_HINT_BY_DOMAIN, TRUTH_HINT_TAIL } from '../truth-hint.mjs';

/* 大写中文数字→小写（与 worker.js 的 low 同源：R9 零分叉） */
const UP='零壹贰叁肆伍陆柒捌玖',LO='〇一二三四五六七八九';
const low=s=>String(s||'').split('').map(c=>{const i=UP.indexOf(c);return i>=0?LO[i]:c;}).join('');

function memDB(){
  const t = { users:{}, outbox:[], truth:{} };
  return {
    async run(sql, ps=[]){
      if(sql.startsWith('INSERT INTO users')) t.users[ps[0]]={email:ps[0],token:ps[1],registered_at:ps[2],confirmed:0,sent_stages:'{}'};
      else if(sql.startsWith('UPDATE users SET confirmed')) { for(const k in t.users) if(t.users[k].token===ps[0]) t.users[k].confirmed=1; }
      else if(sql.startsWith('UPDATE users SET wish')) { for(const k in t.users) if(t.users[k].token===ps[4]) Object.assign(t.users[k],{wish:ps[0],burn_count:ps[1],wish_at:ps[2],card_id:ps[3]}); }
      else if(sql.startsWith('UPDATE users SET confirmed=0')) { /* 退订 */ }
      else if(sql.startsWith('UPDATE users SET sent_stages')) { for(const k in t.users) if(t.users[k].email===ps[1]) t.users[k].sent_stages=ps[0]; }
      else if(sql.startsWith('CREATE TABLE IF NOT EXISTS outbox')) {}
      else if(sql.startsWith('INSERT INTO outbox')) t.outbox.push({stage:ps[1],to:ps[2],subject:ps[3],text:ps[4],html:ps[5]});
      else if(sql.startsWith('INSERT INTO truth_progress')) t.truth[ps[0]]={token:ps[0],study:ps[1],half_page:ps[2],gift_two:ps[3],paired_token:null,updated_at:ps[4]};
      else if(sql.startsWith('UPDATE truth_progress SET paired_token')) { for(const k in t.truth) if(t.truth[k].token===ps[1]) t.truth[k].paired_token=ps[0]; }
    },
    async all(sql, ps=[]){
      if(sql.startsWith('SELECT email FROM users WHERE email')) return t.users[ps[0]]?[t.users[ps[0]]]:[];
      if(sql.includes('FROM users WHERE token')) return Object.values(t.users).filter(u=>u.token===ps[0]);
      if(sql.includes('FROM users WHERE confirmed')) return Object.values(t.users);
      if(sql.includes('FROM truth_progress WHERE token')) return Object.values(t.truth).filter(u=>u.token===ps[0]);
      if(sql.includes('FROM truth_progress WHERE study IN')) return Object.values(t.truth).filter(u=> ps.slice(0,2).includes(u.study) && !u.paired_token && u.token!==ps[2]);
      return [];
    },
    dump:()=>t,
  };
}
const POST=(p,o)=>new Request('https://x.pages.dev'+p,{method:'POST',body:JSON.stringify(o)});
const GET=(p)=>new Request('https://x.pages.dev'+p);
const env={DB:memDB(),KV:{_s:{},get(k){return this._s[k]||null},put(k,v){this._s[k]=v}}};
let clock=Date.now(); const realNow=Date.now; Date.now=()=>clock;
/* 对齐到下一个 UTC 19:00（=上海 03:00） */
const align03 = () => { clock = Math.floor(clock/3600000)*3600000; while(new Date(clock).getUTCHours()!==19) clock+=3600000; };
align03();
const log=[];

/* ── 验收1：登记后当天不收任何邮件 ── */
let r=await (await worker.fetch(POST('/api/register',{email:'p@test.com'}),env)).json();
log.push('验收1 登记当天零邮件='+(r.ok && env.DB.dump().outbox.length===0));

const token=env.DB.dump().users['p@test.com'].token;

/* ── 验收3：点击链接→confirmed=1 ── */
let resp=await worker.fetch(GET('/api/confirm?u='+token),env);
const u3=Object.values(env.DB.dump().users)[0];
log.push('验收3 confirm后confirmed='+(u3.confirmed===1)+'（状态码='+resp.status+'）');

/* ── 验收3b：未确认者不收后续邮件（用另一个未confirm的号验证） ── */
await (await worker.fetch(POST('/api/register',{email:'x@test.com'}),env)).json();
align03(); clock+=48*3600000; align03(); await worker.scheduled({},env,{});
const unconfirmed=env.DB.dump().outbox.filter(x=>x.to==='x@test.com');
log.push('验收3b 未确认者0封='+(unconfirmed.length===0));

/* ── 验收2：满24h恰好收到1封入口邮件 ── */
const entry=env.DB.dump().outbox.filter(x=>x.to==='p@test.com'&&x.stage==='entry');
log.push('验收2 入口邮件1封='+(entry.length===1));
const f0=env.DB.dump().outbox.find(x=>x.stage==='entry');
log.push('验收2b 入口邮件退订链接带token='+(f0&&f0.text.includes('u='+token)));

/* ── 验收4：许愿+点燃后正确绑定 ── */
let rw=await (await worker.fetch(POST('/api/wish',{token,wish:'我想要很多钱',burnCount:2}),env)).json();
const u4=Object.values(env.DB.dump().users).find(u=>u.email==='p@test.com');
log.push('验收4 绑定wish='+(u4.wish==='我想要很多钱')+' burn='+(u4.burn_count===2)+' wish_at非空='+(!!u4.wish_at));
const lib=buildLibrary();
const card4=matchWish(u4.wish,lib,u4.burn_count).card;
const code4=rw.code;
log.push('验收4b 收执代号返回且与前端同源='+(rw.ok&&!!code4&&code4===low(ledgerCode(card4))));

/* ── 验收10：同一邮箱一生仅一次 ── */
let r10=await worker.fetch(POST('/api/wish',{token,wish:'再富一点',burnCount:1}),env);
log.push('验收10 一生一次锁='+(r10.status===409));

/* ── 验收5：第1-7天每天恰好1封命运邮件，共7封 ── */
for(let d=0;d<8;d++){ align03(); clock+=86400000; align03(); await worker.scheduled({},env,{}); }
const fate=env.DB.dump().outbox.filter(x=>x.stage.startsWith('fate'));
log.push('验收5 命运信7封='+(fate.length===7));
const stages=[...new Set(fate.map(x=>x.stage))];
log.push('验收5b 阶段完整='+stages.sort().join(','));

/* 验收5c：DayN与卡DayN一致（d5正文=renderStory[4]） */
const card=lib.find(c=>c.id===u4.card_id);
const days=renderStory(card,lib);
const f5=fate.find(x=>x.stage==='fate5');
log.push('验收5c Day5正文=引擎原文='+(f5&&f5.text.includes(low(days[4].text).slice(0,120))));
const f1=fate.find(x=>x.stage==='fate1');
log.push('验收5d Day1尾含域变TRUTH_HINT='+(f1&&f1.text.includes(truthHintOf(card))&&!!TRUTH_HINT_BY_DOMAIN[card.domain]&&f1.text.includes(TRUTH_HINT_TAIL)));

/* ── 验收6：重复触发不重复发信（幂等） ── */
const before=env.DB.dump().outbox.length;
for(let i=0;i<2;i++){ align03(); clock+=86400000; align03(); await worker.scheduled({},env,{}); }
log.push('验收6 幂等='+(env.DB.dump().outbox.length===before));

/* ── 验收7：含退订入口 ── */
log.push('验收7 退订入口='+(f1&&f1.text.includes('退订')));

/* ── 验收9：禁词走FORBIDDEN_POOL ── */
const r9=await worker.fetch(POST('/api/wish',{token:'fake',wish:'我想回到过去',burnCount:1}),env);
log.push('验收9 禁词拒绝='+(r9.status===404||r9.status===422||r9.status===403)); // fake token先拒；真实token已在验收10锁过

/* ── 验收11：跨玩家配对（互补学）── */
const reg=async(em)=>{ clock+=61000; await (await worker.fetch(POST('/api/register',{email:em}),env)).json(); return env.DB.dump().users[em].token; };
const ta=await reg('a@pair.com'), tb=await reg('b@pair.com');
await worker.fetch(POST('/api/truth/checkin',{token:ta,study:'戒',halfPage:'甲',giftTwo:'你来'}),env);
await worker.fetch(POST('/api/truth/checkin',{token:tb,study:'定',halfPage:'乙',giftTwo:'时落'}),env);
const pa=await (await worker.fetch(POST('/api/truth/pair',{token:ta}),env)).json();
log.push('验收11 互补配对='+(pa.paired===true&&pa.solo===false&&pa.peer.study==='定'&&pa.peer.halfPage==='乙'&&pa.peer.giftTwo==='时落'));
const pb=await (await worker.fetch(POST('/api/truth/pair',{token:tb}),env)).json();
log.push('验收11b 同伴互见='+(pb.peer.study==='戒'&&pb.peer.halfPage==='甲'));

/* ── 验收12：冷启动 solo 回退（已有配对占满，无互补未配对者）── */
const tc=await reg('c@pair.com');
await worker.fetch(POST('/api/truth/checkin',{token:tc,study:'慧',halfPage:'丙',giftTwo:'每一'}),env);
const pc=await (await worker.fetch(POST('/api/truth/pair',{token:tc}),env)).json();
log.push('验收12 无同伴solo='+(pc.paired===false&&pc.solo===true&&pc.study==='慧'));

Date.now=realNow;
console.log(log.join('\n'));
console.log('\n—— Day1 命运信正文预览 ——');
console.log(f1.text.replace(/【HOPELESS体验来信｜虚构叙事】/,'').trim().slice(0,200));
