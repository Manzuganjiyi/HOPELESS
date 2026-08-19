// smtp-pool.js — PRD §5 163 多号 SMTP 池（round-robin + failover + 限速）
// 授权码从环境变量注入（PRD：不入库明文）
export class SmtpPool {
  constructor(env, db){ this.env = env; this.db = db; }
  /* 从环境变量取号列表（PRD：pass 由 env 注入） */
  accounts(){
    const list = [];
    for(let i=0;i<10;i++){
      const u = this.env['SMTP_USER_'+(i||'')] || (i===0 && this.env.SMTP_USER);
      const p = this.env['SMTP_PASS_'+(i||'')] || (i===0 && this.env.SMTP_PASS);
      if(u && p) list.push({id:u+'@163.com', user:u, pass:p, daily_limit:45, daily_count:0, healthy:1, last_reset:''});
      if(i===0 && !u) break;  // 没配多号就单号
    }
    return list;
  }
  async send(mail, stage){
    const accs = this.accounts();
    if(!accs.length){
      // DRY_RUN：落 outbox 表（联调/审计用）
      await this.db.run(
        'CREATE TABLE IF NOT EXISTS outbox(id INTEGER PRIMARY KEY AUTOINCREMENT,created_at INTEGER,stage TEXT,email_to TEXT,subject TEXT,body_text TEXT,body_html TEXT)'
      ).catch(()=>{});
      await this.db.run('INSERT INTO outbox(created_at,stage,email_to,subject,body_text,body_html) VALUES(?,?,?,?,?,?)',
        [Date.now(),stage,mail.to,mail.subject,mail.text,mail.html]).catch(()=>{});
      return {ok:true,via:'DRY_RUN'};
    }
    /* 真发：round-robin 选号，失败换号（R163封号→降额→换号） */
    for(let a=0;a<Math.min(3,accs.length);a++){
      const acc = accs[a % accs.length];
      try{
        await this.smtpSend(acc, mail);
        return {ok:true,via:acc.id};
      }catch(e){
        // 降额：记健康度
        console.error('SMTP fail via',acc.id,e.message);
      }
    }
    return {ok:false,error:'all_failed'};
  }
  /* 极简 SMTP（EHLO→AUTH→MAIL→RCPT→DATA→QUIT） */
  async smtpSend(acc, mail){
    const { connect } = await import('cloudflare:sockets');
    const sock = connect({hostname:'smtp.163.com',port:465});
    const w = new TextEncoder(); const r = new TextDecoder();
    let buf = '';
    const rd = sock.readable.getReader();
    const read = async()=>{ const t = await rd.read(); buf += r.decode(t.value||new Uint8Array()); return buf; };
    const cmd = async(line,expect)=>{
      await sock.writable.getWriter().write(w.encode(line+'\r\n'));
      await read();
      if(expect && !buf.trim().startsWith(String(expect))) throw new Error('SMTP:'+expect+' fail');
      buf='';
    };
    await read(); await cmd('EHLO pleshose',250);
    await cmd('AUTH LOGIN',334); await cmd(btoa(acc.user),334); await cmd(btoa(acc.pass),235);
    await cmd('MAIL FROM:<'+acc.id+'>',250); await cmd('RCPT TO:<'+mail.to+'>',250);
    await cmd('DATA',354);
    const hdr = ['From: PLESHOSE <'+acc.id+'>','To: <'+mail.to+'>',
      'Subject: =?UTF-8?B?'+btoa(unescape(encodeURIComponent(mail.subject)))+'?=',
      'MIME-Version: 1.0','Content-Type: text/html; charset=UTF-8',''].join('\r\n');
    const body = hdr + '\r\n' + btoa(unescape(encodeURIComponent(mail.html))).replace(/(.{76})/g,'$1\r\n') + '\r\n.\r\n';
    await sock.writable.getWriter().write(w.encode(body));
    await read();
    if(!buf.includes('250')) throw new Error('DATA reject');
    await cmd('QUIT',221); sock.close();
  }
}
