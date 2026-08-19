// email-template.js — PRD §7 邮件视觉规范：墨黑底/灰白字/朱砂#c0392b；table bgcolor+内联；含标识+退订
// 正文铁律：命运邮件 = 人物卡当日原文逐字；仅 Day1 尾附 TRUTH_HINT（框架既定）；不加任何其他文案
// base（PAGES_URL）与 token（退订链接携带）由 worker 传入，避免硬编码域名/无法退订

const DEFAULT_BASE = 'https://pleshose.pages.dev';
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

function shell(inner, subject, unsub){
  const unsubHref = unsub || (DEFAULT_BASE + '/u?off=1');
  return `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#0a0908;">
<table role="presentation" bgcolor="#0a0908" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0908;">
<tr><td align="center" style="padding:28px 12px 40px;">
<table role="presentation" bgcolor="#14110f" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#14110f;border:1px solid #332c26;">
<tr><td style="padding:22px 22px 6px;font-family:'Songti SC','Noto Serif SC',serif;color:#9a8f7e;font-size:12px;letter-spacing:4px;" align="center">HOPELESS 体验来信</td></tr>
<tr><td style="padding:0 22px;"><div style="border-top:1px solid #332c26;line-height:1px;font-size:0;">&nbsp;</div></td></tr>
<tr><td style="padding:18px 22px 22px;font-family:'Songti SC','Noto Serif SC',serif;color:#e8e0d4;font-size:16px;line-height:2.1;letter-spacing:.5px;">${inner}</td></tr>
<tr><td style="padding:0 22px;"><div style="border-top:1px solid #332c26;line-height:1px;font-size:0;">&nbsp;</div></td></tr>
<tr><td style="padding:12px 22px 20px;font-family:'Songti SC','Noto Serif SC',serif;color:#9a8f7e;font-size:11px;line-height:1.9;">
本信为 HOPELESS 体验来信（虚构叙事）。若不愿再收，<a href="${unsubHref}" style="color:#9a8f7e;text-decoration:underline;">点此退订</a>。
</td></tr></table></td></tr></table></body></html>`;
}
function textShell(inner, unsub){
  const unsubHref = unsub || (DEFAULT_BASE + '/u?off=1');
  return '【HOPELESS 体验来信｜虚构叙事】\n\n'+inner+'\n\n—\n退订：'+unsubHref;
}

/* 入口邮件（PRD §7.1：深夜来信感，含燃烧页链接+确认链接） */
export function buildEntryEmail(email, token, base){
  const BASE = base || DEFAULT_BASE;
  const confirmLink = `${BASE}/api/confirm?u=${encodeURIComponent(token)}`;
  const unsub = `${BASE}/u?u=${encodeURIComponent(token)}`;
  const subject = '您的来信';
  const inner =
    `<div style="color:#e8e0d4;">见字如面。</div>`+
    `<div style="color:#e8e0d4;margin-top:14px;">不知道这封信是怎么到你手里的。既然到了，就算个照面。</div>`+
    `<div style="color:#e8e0d4;margin-top:14px;">随信附黄纸一页，朱砂三道。心里有愿的，点它；没有的，把这信退订了也无妨。</div>`+
    `<div style="margin:24px 0;text-align:center;"><a href="${confirmLink}" style="display:inline-block;padding:12px 34px;border:1px solid #c0392b;color:#e8e0d4;text-decoration:none;font-family:'Songti SC','Noto Serif SC',serif;letter-spacing:6px;">拆 开 黄 纸</a></div>`+
    `<div style="color:#9a8f7e;font-size:12px;">若上方按钮不可用，复制此链接到浏览器：${confirmLink}</div>`+
    `<div style="color:#9a8f7e;font-size:12px;margin-top:10px;">天凉了，早些睡。</div>`;
  return { subject, text: textShell('见字如面。\n\n不知道这封信是怎么到你手里的。既然到了，就算个照面。随信附黄纸一页，朱砂三道。\n\n打开：'+confirmLink+'\n\n天凉了，早些睡。', unsub), html: shell(inner, subject, unsub) };
}

/* 命运邮件第 N 封（PRD §7.2：1:1 对应 DayN，原文逐字） */
export function buildFateEmail(n, dayLabel, dayText, wish, hint, token, base){
  const BASE = base || DEFAULT_BASE;
  const unsub = token ? `${BASE}/u?u=${encodeURIComponent(token)}` : null;
  const subject = n===7 ? '「'+(wish||'').slice(0,18)+'」' : (n===1 ? '您的来信 · 续' : '（无主题）');
  let inner = `<div style="color:#9a8f7e;font-size:12px;letter-spacing:3px;margin-bottom:14px;">${esc(dayLabel)}</div>`;
  inner += `<div style="color:#e8e0d4;">${esc(dayText).replace(/\n/g,'<br>')}</div>`;
  if(hint) inner += `<div style="color:#9a8f7e;font-size:13px;margin-top:18px;border-top:1px dashed #332c26;padding-top:12px;">${esc(hint)}</div>`;
  let text = dayLabel+'\n\n'+dayText;
  if(hint) text += '\n\n'+hint;
  return { subject, text: textShell(text, unsub), html: shell(inner, subject, unsub) };
}
