// worker.js — PRD v1.1 严格实现
// 四API + Cron 03:00 滴灌，R9 零分叉（直接 import 同一份引擎）
import { buildLibrary, renderStory } from '../story-engine.mjs';
import { matchWish, ledgerCode } from '../cards-engine.mjs';
import { truthHintOf } from '../truth-hint.mjs';
import { buildEntryEmail, buildFateEmail } from './email-template.js';
import { SmtpPool } from './smtp-pool.js';

const DAY = 86400000;
const UP='零壹贰叁肆伍陆柒捌玖',LO='〇一二三四五六七八九';
const low = s => String(s||'').split('').map(c=>{const i=UP.indexOf(c);return i>=0?LO[i]:c;}).join('');
const STAGE_KEYS = ['entry','fate1','fate2','fate3','fate4','fate5','fate6','fate7'];

export default {
  async fetch(req, env, ctx){
    const url = new URL(req.url);
    const db = env.DB;
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOW_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if(req.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
    const J = (o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json',...cors}});

    try{
      /* ① POST /api/register — 登记、去重、生成不可猜 token、当天不发信 */
      if(url.pathname==='/api/register' && req.method==='POST'){
        const { email } = await req.json().catch(()=>({}));
        if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email||'')) return J({ok:false,err:'格式错误'},400);
        const existing = await db.all('SELECT email FROM users WHERE email=?',[email]);
        if(existing[0]) return J({ok:false,err:'重复登记'},409);
        // 限频：60 秒内同 IP 只许一次
        const ip = req.headers.get('CF-Connecting-IP')||'';
        const k = 'rate:'+ip;
        const last = await env.KV?.get(k);
        if(last && Date.now()-Number(last)<60000) return J({ok:false,err:'请求过于频繁'},429);
        await env.KV?.put(k,String(Date.now()),{expirationTtl:60});
        // PRD：crypto.randomBytes 不可猜（Workers 环境等价 crypto.getRandomValues）
        const buf = new Uint8Array(24); crypto.getRandomValues(buf);
        const token = Array.from(buf).map(b=>b.toString(16).padStart(2,'0')).join('');
        await db.run('INSERT INTO users(email,token,registered_at) VALUES(?,?,?)',[email,token,Date.now()]);
        return J({ok:true, msg:'登记成功，明夜你将收到一封来信'});
      }

      /* ② GET /api/confirm?u=token — confirmed=1，跳转燃烧页 */
      if(url.pathname==='/api/confirm' && req.method==='GET'){
        const token = url.searchParams.get('u')||'';
        const u = (await db.all('SELECT email,confirmed FROM users WHERE token=?',[token]))[0];
        if(!u) return J({ok:false,err:'token无效'},404);
        if(!u.confirmed) await db.run('UPDATE users SET confirmed=1 WHERE token=?',[token]);
        return Response.redirect((env.PAGES_URL||'https://pleshose.pages.dev')+'/burn?u='+encodeURIComponent(token),302);
      }

      /* ③ GET /api/verify?u=token — 燃烧页验身 */
      if(url.pathname==='/api/verify' && req.method==='GET'){
        const token = url.searchParams.get('u')||'';
        const u = (await db.all('SELECT confirmed, wish_at FROM users WHERE token=?',[token]))[0];
        if(!u) return J({ok:false,err:'token无效'},404);
        if(!u.confirmed) return J({ok:false,err:'未确认，请先从入口邮件点击确认链接',confirmed:false},403);
        if(u.wish_at) return J({ok:true,confirmed:true,wished:true});
        return J({ok:true,confirmed:true,wished:false});
      }

      /* ④ POST /api/wish — 绑定 wish / burn_count / wish_at；hasWished 锁 */
      if(url.pathname==='/api/wish' && req.method==='POST'){
        const { token, wish, burnCount } = await req.json().catch(()=>({}));
        if(!token) return J({ok:false,err:'token无效'},400);
        const u = (await db.all('SELECT email,wish_at,confirmed FROM users WHERE token=?',[token]))[0];
        if(!u) return J({ok:false,err:'token无效'},404);
        if(!u.confirmed) return J({ok:false,err:'未确认'},403);
        if(u.wish_at) return J({ok:false,err:'契已立，此生一次'},409);  // PRD 验收§10-10
        const b = Math.max(0, Math.min(3, +burnCount||0));            // PRD：burnCount 限 0-3
        const lib = buildLibrary();
        const r = matchWish(String(wish||''), lib, b);                 // R9 同一 lib
        if(r.pool==='forbidden') return J({ok:false,err:'操控时间之愿，天地所禁。强许者，符火反噬。',forbidden:true},422);
        const cardId = r.card ? r.card.id : null;
        await db.run('UPDATE users SET wish=?, burn_count=?, wish_at=?, card_id=? WHERE token=?',
          [String(wish||''), b, Date.now(), cardId, token]);
        // 收执名姓：与前端同源的 ledgerCode + 小写归一（R9 零分叉）
        const code = r.card ? low(ledgerCode(r.card)) : null;
        return J({ok:true, pool:r.pool, variant:r.variantKey, code});
      }

      /* 退订（PRD §7 合规） */
      if(url.pathname==='/u' && req.method==='GET'){
        const t = url.searchParams.get('u')||'';
        const em = url.searchParams.get('e')||'';
        if(t) await db.run('UPDATE users SET confirmed=0 WHERE token=?',[t]);
        else if(em) await db.run('UPDATE users SET confirmed=0 WHERE email=?',[em]);
        return new Response('已退订。这是虚构叙事，门一直开着。',{headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }

      /* ── 隐藏层 E2b：跨玩家半页/末字交换通道（后端只存 opaque 字段 + 按互补「学」匹配，R9 零分叉）── */

      /* ⑤ POST /api/truth/checkin — 记录玩家真相进度（学/半页/赠字），供配对 */
      if(url.pathname==='/api/truth/checkin' && req.method==='POST'){
        const { token, study, halfPage, giftTwo } = await req.json().catch(()=>({}));
        const u = (await db.all('SELECT token FROM users WHERE token=?',[token]))[0];
        if(!u) return J({ok:false,err:'token无效'},404);
        if(!['戒','定','慧'].includes(study)) return J({ok:false,err:'学无效'},400);
        await db.run(
          `INSERT INTO truth_progress(token,study,half_page,gift_two,paired_token,updated_at)
           VALUES(?,?,?,?,NULL,?)
           ON CONFLICT(token) DO UPDATE SET study=excluded.study, half_page=excluded.half_page,
           gift_two=excluded.gift_two, updated_at=excluded.updated_at`,
          [token, study, String(halfPage||''), String(giftTwo||''), Date.now()]);
        return J({ok:true});
      }

      /* ⑥ POST /api/truth/pair — 找互补学的未配对同伴；无则 solo 回退 */
      if(url.pathname==='/api/truth/pair' && req.method==='POST'){
        const { token } = await req.json().catch(()=>({}));
        const me = (await db.all('SELECT * FROM truth_progress WHERE token=?',[token]))[0];
        if(!me) return J({ok:false,err:'尚未 checkin'},404);
        if(me.paired_token){
          const peer = (await db.all('SELECT study,half_page,gift_two FROM truth_progress WHERE token=?',[me.paired_token]))[0];
          return J({ok:true, paired:true, solo:false, peer:{ study:peer.study, halfPage:peer.half_page, giftTwo:peer.gift_two }});
        }
        const comps = { '戒':['定','慧'], '定':['戒','慧'], '慧':['戒','定'] }[me.study] || [];
        const candidates = await db.all(
          'SELECT token,study,half_page,gift_two FROM truth_progress WHERE study IN (?,?) AND paired_token IS NULL AND token!=?',
          [comps[0], comps[1], token]);
        if(!candidates.length) return J({ok:true, paired:false, solo:true, study:me.study}); // 冷启动：客户端走 solo 择路
        const peer = candidates[0];
        await db.run('UPDATE truth_progress SET paired_token=? WHERE token=?',[peer.token, token]);
        await db.run('UPDATE truth_progress SET paired_token=? WHERE token=?',[token, peer.token]);
        return J({ok:true, paired:true, solo:false, peer:{ study:peer.study, halfPage:peer.half_page, giftTwo:peer.gift_two }});
      }

      /* ⑦ GET /api/truth/peer?u=token — 取配对同伴的赠字（同伴 checkin 后） */
      if(url.pathname==='/api/truth/peer' && req.method==='GET'){
        const token = url.searchParams.get('u')||'';
        const me = (await db.all('SELECT paired_token FROM truth_progress WHERE token=?',[token]))[0];
        if(!me || !me.paired_token) return J({ok:false,err:'未配对'},404);
        const peer = (await db.all('SELECT study,half_page,gift_two FROM truth_progress WHERE token=?',[me.paired_token]))[0];
        return J({ok:true, peer});
      }

      return new Response('Not Found',{status:404});
    }catch(e){ return J({ok:false,err:'内部错误'},500); }
  },

  /* Cron：每日 03:00 Asia/Shanghai（UTC 19:00 前日）；按「距事件经过 N 天」判定（R5 补发）；
     先发成功再标记（R6 幂等） */
  async scheduled(event, env, ctx){
    const db = env.DB;
    const now = Date.now();
    if(new Date(now).getUTCHours() !== 19) return;  // 只在 03:00 CST 档跑
    const pool = new SmtpPool(env, db);
    const lib = buildLibrary();
    const users = await db.all('SELECT * FROM users WHERE confirmed=1');
    for(const u of users){
      let sent;
      try{ sent = JSON.parse(u.sent_stages||'{}'); }catch(e){ sent = {}; }
      /* 入口邮件：registered_at + 24h 且未 confirmed 时已发过（入口邮件里带 confirm 链接）*/
      const base = env.PAGES_URL || 'https://pleshose.pages.dev';
      if(!sent.entry && u.registered_at + DAY <= now){
        const mail = buildEntryEmail(u.email, u.token, base);
        const r = await pool.send({to:u.email, ...mail}, 'entry');
        if(r.ok){ sent.entry = now; }                                    // R6：先发后标
        else continue;                                                    // 发不出去本轮跳过，下轮重试
      }
      /* 命运邮件 1-7：wish_at + N 天，逐日推进，漏跑补齐 */
      if(!u.wish_at || !u.card_id) continue;
      const elapsed = Math.floor((now - u.wish_at) / DAY);
      for(let n=1; n<=7; n++){
        const key = 'fate'+n;
        if(sent[key]) continue;          // 已发跳过
        if(elapsed < n) break;           // 还没到那一日
        const card = lib.find(c=>c.id===u.card_id);
        if(!card) break;
        const days = renderStory(card, lib);      // ← R9 同一份引擎，人物卡原文
        const d = days[n-1];
        const hint = (n===1 && !card.fallback && !card.seenThrough) ? truthHintOf(card) : null;
        const mail = buildFateEmail(n, d.label, low(d.text), u.wish, hint, u.token, base);
        const r = await pool.send({to:u.email, ...mail}, key);
        if(!r.ok) break;                  // 发不出去停在这天，下轮从这天继续
        sent[key] = now;                  // R6：先发后标
      }
      await db.run('UPDATE users SET sent_stages=? WHERE email=?',[JSON.stringify(sent),u.email]);
    }
  },
};
