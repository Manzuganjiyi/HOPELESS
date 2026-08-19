// network-hooks.js — PLESHOSE 卡库关系网络层（overlay，不改引擎文件）
// 轴线七条（每张主池卡全具备）：
//   ① 主线因果环（引擎既有：上一环伤你d1 / 你传下一环d7）
//   ② 邮件同批钩（引擎既有：d4/d5 无发件人邮件里的下一环代号）
//   ③ 受害者簇（引擎既有：同簇卡 d3/d5 共享无名受害者碎片，一桩人祸全貌）
//   ④ 同渡组（本层复活 GROUP_EVENTS 断线：~25景，组员互见同一场旧梦）
//   ⑤ 镜像线（同域互补半区互配：他要的正是你躲的）
//   ⑥ 同价码线（同价码互配：你丢的那份，在另一封信里被谢过）
//   ⑦ 传递物线（六人一环，物从前门进、后门出：「终于到我了」）
// 联动协议：④⑤⑥⑦引用的代号全部是真实卡的 ledgerCode（小写显示）——
//   两名玩家比对邮件即可互认（互配轴天然双向；同渡组为集体共享）。
const NET=(function(){
  const UP='零壹贰叁肆伍陆柒捌玖',LO='〇一二三四五六七八九';
  const low=s=>String(s).split('').map(c=>{const i=UP.indexOf(c);return i>=0?LO[i]:c;}).join('');
  function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}

  /* 同渡情境二十五景（引擎 GROUP_EVENTS 原文摘录，接线为本层职责） */
  const GROUPS=[
    {name:'除夕末班渡船',scene:'你和你上不去岸的人挤在同一班渡船'},
    {name:'医院走廊第七夜',scene:'守在重症监护室外的长椅，灯惨白得没有温度'},
    {name:'老巷拆迁最后一晚',scene:'推土机在窗外，墙上的奖状还没揭'},
    {name:'划掉的请柬',scene:'同窗群里，红帖一个个弹出又消失'},
    {name:'末班地铁终点',scene:'车厢空了，只有你和影子'},
    {name:'打赏榜首夜',scene:'榜一换来换去，名字你都记得'},
    {name:'自习室靠窗位',scene:'那个位置谁坐谁上岸'},
    {name:'相亲角最后一排',scene:'父母举的牌子比人高'},
    {name:'漏水那层楼',scene:'楼上楼下都在等一个不来的维修'},
    {name:'产房外硬板凳',scene:'喜字贴反了没人发现'},
    {name:'催债最密那周',scene:'手机一响就手心冒汗'},
    {name:'免打扰那晚',scene:'同学会邀请静静躺在免打扰里'},
    {name:'最后一炷香',scene:'香炉满了，和尚说今日止'},
    {name:'面试之间',scene:'西装皱了，地铁挤丢了鞋'},
    {name:'天台那次',scene:'门锁了，但总有人翻上来'},
    {name:'老家雪夜',scene:'路封了，爹没回来'},
    {name:'透明人那月',scene:'工位在角落，工牌没照片'},
    {name:'整形医院走廊',scene:'麻药过后，镜子里的人陌生'},
    {name:'出海最后一班渔船',scene:'雷达坏了，星图也旧了'},
    {name:'祠堂堂前',scene:'牌位比活人多'},
    {name:'还款日最后三小时',scene:'余额差一位数'},
    {name:'异地恋绿皮车',scene:'四十八小时，座位对面是陌生人'},
    {name:'裁员邮件那晨',scene:'收件箱只有这一封'},
    {name:'坟前最后一遍酒',scene:'土还很新'},
    {name:'关播那一刻',scene:'人数归零，灯还亮'}
  ];
  const RELAY_OBJ=['一把黑伞','一盏白灯笼','一枚顶针','半张车票','一只纸鹤','一把铜钥匙','一截红绳','一块停了的怀表'];

  function mainOf(lib){return lib.filter(c=>!c.fallback&&!c.seenThrough);}
  /* 同渡组：优先用引擎既有接线（buildCardLibrary: groupId=(n*7+13)%25，groupEvent 存字符串名）；
     仅看破薄契等无 groupId 的卡退回哈希（它们本就不注入网络钩子）。 */
  function groupOf(c){
    const gi=(typeof c.groupId==='number'&&c.groupId>=0)?c.groupId:hashStr(c.id+'|grp');
    return GROUPS[gi%GROUPS.length];
  }
  function groupMembers(c,lib){const g=groupOf(c).name;return mainOf(lib).filter(x=>x.id!==c.id&&groupOf(x).name===g);}
  function groupFriend(c,lib){const ms=groupMembers(c,lib);return ms.length?ms[hashStr(c.id+'|gf')%ms.length]:null;}

  /* 镜像线：域内 避↔取 双指针互补互配；余者内部两两配；奇数余卡并入末对成三元环（闭合无孤点） */
  function mirrorMap(lib){
    const m=mainOf(lib),map={};
    const byDom={};
    m.forEach(c=>{(byDom[c.domain]=byDom[c.domain]||[]).push(c);});
    for(const d in byDom){
      const arr=byDom[d];
      const byId=(a,b)=>a.id<b.id?-1:1;
      const bi=arr.filter(c=>c.action==='避').sort(byId);
      const qu=arr.filter(c=>c.action==='取').sort(byId);
      const ot=arr.filter(c=>c.action!=='取'&&c.action!=='避').sort(byId);
      const pairs=[];
      while(bi.length&&qu.length){pairs.push([bi.shift(),qu.pop()]);}
      const rest=[].concat(bi,ot,qu).sort(byId);
      while(rest.length>=2){pairs.push([rest.shift(),rest.pop()]);}
      pairs.forEach(p=>{map[p[0].id]=p[1];map[p[1].id]=p[0];});
      if(rest.length===1&&pairs.length){
        const p=pairs[pairs.length-1];
        map[p[1].id]=rest[0];map[rest[0].id]=p[0]; /* a↔b 改为 a→b→c→a 三元环 */
      }
    }
    return map;
  }
  /* 同价码线：同价码组内 i 与 i+半区 互配 */
  function mateMap(lib){
    const m=mainOf(lib),map={};
    const byP={};
    m.forEach(c=>{(byP[c.price]=byP[c.price]||[]).push(c);});
    for(const p in byP){
      const arr=byP[p].sort((a,b)=>a.id<b.id?-1:1);
      const n=arr.length,half=Math.floor(n/2);
      for(let i=0;i<n;i++){const a=arr[i],b=arr[(i+half)%n];if(a.id!==b.id)map[a.id]=b;}
    }
    return map;
  }
  /* 传递物线：主池按 hash 排序，六人一环 */
  function relayOf(c,lib){
    const m=mainOf(lib);
    const order=m.slice().sort((a,b)=>{const ha=hashStr(a.id+'|rl'),hb=hashStr(b.id+'|rl');return ha!==hb?(ha<hb?-1:1):(a.id<b.id?-1:1);});
    const idx=order.findIndex(x=>x.id===c.id);
    if(idx<0)return null;
    const size=6,start=Math.floor(idx/size)*size,ring=order.slice(start,start+size);
    const pos=idx-start,chainNo=Math.floor(start/size);
    return {obj:RELAY_OBJ[chainNo%RELAY_OBJ.length],prev:ring[(pos-1+ring.length)%ring.length],next:ring[(pos+1)%ring.length]};
  }

  let MIRROR=null,MATE=null;
  function build(lib){MIRROR=mirrorMap(lib);MATE=mateMap(lib);}

  /* 每日网络钩子（返回 d2..d6 文案；代号一律小写） */
  function hooksFor(c,lib,codeOf){
    if(!MIRROR)build(lib);
    const grp=groupOf(c),fr=groupFriend(c,lib);
    const mir=MIRROR[c.id],mate=MATE[c.id],rl=relayOf(c,lib);
    const F={
      d2:'另：昨夜有人从门缝塞进来'+(rl?rl.obj:'一样东西')+'，没留话。今早你发现，门是从外面反锁的。',
      d3:'另：你想起一个画面，像自己经历过，又像听谁讲过：'+grp.scene+'。那一晚在场的人，不止你一个。',
      d4:'另：你做了一个别人的梦。梦里那个人拼命躲开的，正是你求来的这个。醒来你记不清他的脸，床头只多了一行小字：'+(mir?codeOf(mir):'一个陌生的代号')+'。',
      d5:'另：你翻旧账，发现你丢的那份'+(c.price||'东西')+'没有丢。它出现在另一封你没收到的信里，被人谢过。谢的人，代号'+(mate?codeOf(mate):'一个陌生的代号')+'。',
      d6:'另：黄昏有人敲门，你把'+(rl?rl.obj:'那件东西')+'递了出去，接的人只说了句「终于到我了」。同一晚，网上有个代号'+(fr?codeOf(fr):'无名')+'的人说，他也梦见'+grp.name+'那晚的事。'
    };
    return F;
  }

  return {GROUPS,groupOf,groupMembers,groupFriend,relayOf,
    mirrorOf:(c)=>(MIRROR||{})[c.id]||null,
    priceMate:(c)=>(MATE||{})[c.id]||null,
    hooksFor,build,low};
})();
