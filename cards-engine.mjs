// cards-engine.mjs — HOPELESS 愿望→人物卡 匹配引擎（独立、自包含、无 DOM 依赖）
// 浏览器（<script type="module">）与 Cloudflare Worker（ESM import）共用同一份，
// 避免 PRD v1.1 R9「内容投递不一致」：前端游戏与后端发信走同一个匹配逻辑。
//
// 算法来源：index.html 中既有的 parseWish + pickCardForWish + FORBIDDEN_WORDS
// （1678 行附近），此处原样抽出为可移植模块，并补两处 PRD v1.1 §6.7 要求：
//   1) 禁词拦截 → 走 FORBIDDEN_POOL（残酷结局池）
//   2) 守护型 + 家人/平安 → 偏丙申温柔批次
//
// 用法：
//   import { matchWish } from './cards-engine.mjs';
//   const r = matchWish('我希望老公身体健康', cards, 2); // cards = cards-data.json
//   // r = { pool, card, code, variant, variantKey, dims, forbiddenIndex? }

// ---------- 基础哈希（与 index.html 一致） ----------
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------- 名册代号（与 index.html ledgerCode 一致） ----------
const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const CN = '零壹贰叁肆伍陆柒捌玖';
export function ledgerCode(c) {
  const s = hashStr(c.id + '|code');
  const i = s % 60; // 0..59 -> 合法干支（i%10 与 i%12 同奇偶，杜绝丁寅/甲丑）
  const a = GAN[i % 10];
  const b = ZHI[i % 12];
  const s2 = hashStr(c.id + '|code2');
  const n = s2 % 9000; // 0..8999
  const ser = CN[Math.floor(n / 1000)] + CN[Math.floor(n / 100) % 10] + CN[Math.floor(n / 10) % 10] + CN[n % 10];
  return a + b + ser;
}
export function isKind(c) {
  return ledgerCode(c).indexOf('丙申') === 0;
}

// ---------- 维度词表（与 index.html 字面一致） ----------
const CARD_DOMAINS = [
  { key: '情', name: '情劫', words: ['爱','恋','喜欢','在一起','复合','前任','结婚','伴侣','桃花','缘','爱意','心动','嫁','娶','表白','暗恋','热恋','挽回','白月光','脱单'] },
  { key: '财', name: '财渴', words: ['钱','富','赚','财','穷','彩票','发财','黄金','投资','债','金','薪资','工资','买房','存款','暴富','副业','分红','借款','还清','脱贫'] },
  { key: '权', name: '权欲', words: ['权力','地位','老板','领导','掌权','统治','名望','成功','上位','官','称王','掌控','升职','当官','话语权','影响力'] },
  { key: '寿', name: '寿考', words: ['健康','病','活','长寿','治愈','不死','身体','命','癌','病愈','安康','痊愈','祛病','延年','体检','康健'] },
  { key: '名', name: '浮名', words: ['出名','红','知名','粉丝','流量','荣耀','声望','名气','网红','走红','热搜','爆火','口碑','成名','出圈'] },
  { key: '智', name: '慧业', words: ['聪明','学','懂','记忆','才华','能力','天赋','智慧','考试','成绩','知识','开窍','上岸','考研','考公','开窍','灵感'] },
  { key: '仇', name: '宿怨', words: ['报复','仇','恨','敌','复仇','惩罚','讨回','欺负','算账','雪恨','出气','教训','弄死','毁掉','以牙还牙'] },
  { key: '安', name: '安息', words: ['平安','安稳','安全','无忧','平静','安宁','息事','顺遂','无灾','避险','太平'] },
  { key: '由', name: '逍遥', words: ['自由','逃离','离开','远走','无拘','挣脱','放飞','自在','解脱','辞职','躺平','流浪','不卷'] },
  { key: '缘', name: '羁绊', words: ['家人','父母','孩子','家','团聚','重逢','思念','故乡','亲人','儿','娘','爹','兄弟','闺蜜','好友','回家'] },
  { key: '容', name: '容华', words: ['美','漂亮','颜值','变美','瘦','身材','容貌','年轻','冻龄','整形','皮囊','好看','逆袭'] },
  { key: '嗣', name: '子嗣', words: ['孩子','宝宝','生娃','怀孕','后代','传承','香火','抱孙','育儿','当妈','当爸'] }
];
const TARGETS = [
  { key: '己', name: '自己', words: ['我','自己','本人','自身','我自己','属于我','我要','我想'] },
  { key: '人', name: '旁人', words: ['他','她','别人','某人','那个人','ta','对方','她能','他能'] },
  { key: '缘', name: '你们俩', words: ['我们','两人','彼此','伴侣','夫妻','和你','和他','和她','能在一起'] },
  { key: '亲', name: '家里人', words: ['家人','父母','孩子','爹','娘','兄弟','亲人','全家','一家'] },
  { key: '众', name: '一整片人', words: ['大家','世界','所有人','天下','世人','众生','社会','国家','人间'] }
];
const SENTIMENTS = [
  { key: '渴', name: '渴求', words: ['想','要','希望','渴望','求','盼','期待','想要','愿','渴望'] },
  { key: '惧', name: '忧惧', words: ['怕','担心','恐惧','害怕','别','不要','忧','焦虑','不敢'] },
  { key: '怨', name: '怨怼', words: ['恨','怨','气','烦','厌恶','憋屈','不甘','凭什么','讨厌'] },
  { key: '恋', name: '眷恋', words: ['念','舍不得','留恋','怀念','放不下','牵挂','思念','还在乎'] },
  { key: '释', name: '释然', words: ['放下','解脱','释然','平静','安心','歇','不再','结束'] }
];
const ACTIONS = [
  { key: '取', name: '求取', words: ['得到','拥有','获得','成为','赢','赚','中','拿下','实现','得到'] },
  { key: '避', name: '规避', words: ['避免','远离','躲','逃','避开','别','不','躲开','远离'] },
  { key: '变', name: '变革', words: ['改变','变','转','换','重来','革新','扭转','改写','弥补'] },
  { key: '报', name: '报复', words: ['报复','复仇','惩罚','讨','雪','教训','出气','弄死','毁'] },
  { key: '守', name: '守持', words: ['守住','保','留','护','平安','安稳','留住','保住'] }
];
const TENSES = [
  { key: '昔', name: '往昔', words: ['当初','曾经','过去','当年','要是','后悔','本该','早知道','从前','旧日','原本'] },
  { key: '今', name: '当下', words: ['现在','目前','眼前','此刻','当下','已经','正','现阶段','如今','眼下'] },
  { key: '来', name: '来日', words: ['以后','未来','将来','某天','终有','有朝','往后','有一天','日后','往后余生'] }
];
const INTENSITIES = [
  { key: '微', name: '微念', words: ['有点','稍微','一点点','些许','略','或许','试着','随便','随缘','可有可无'] },
  { key: '炽', name: '炽念', words: ['很','非常','特别','一定','必须','拼命','万分','格外','极','死都要'] },
  { key: '焚', name: '焚念', words: ['不惜','豁出去','哪怕','无论如何','倾尽','以命','拼了','在所不惜','哪怕是命'] }
];
const FORBIDDEN_WORDS = ['时间','时光','倒流','重来','逆转','重置','回到过去','回到从前','回到以前','时光机','让光阴','拨动时间','回到那天','回到那年','让时间','时间倒流','让一切重来','昨日重现'];
const FORBIDDEN_POOL = [
  '你求光阴倒流。它应了——把你定格在许愿的这一瞬，让你反复拆开同一封信，永无尽头。',
  '你妄图拨动时间。时间拨动了你——你眼见旁人一一老去，唯独你停在契成的此刻，寸步难行。',
  '你想让一切重来。契约收下了这贪念，却只让你比谁都更清楚，自己曾多么不知足。',
  '你向时间讨一个回头。时间没有回头，只把"再也回不去"这件事，刻进你每一个明天。',
  '你求逆转光阴。它没逆转，只是让你余生每梦见当年，都在梦里亲手再失去一次。',
  '你许愿拨慢命运的钟。钟没停，停的是你——从此你活在所有人都往前、而你原地踏步的裂缝里。',
  '你想抹掉那段日子。契约照办了，顺手也抹掉了那段日子里，仅有对你好过的几个人。',
  '你求时间倒流重来一次。它给了你重来，却把"重来"本身，变成你逃不脱的循环。'
];

// ---------- 分化标签（点燃符数 0/1/2/3 → z/a/b/c，纯代称不改身份维度） ----------
export const VARIANT_LABEL = { z: '燃零符', a: '燃一符', b: '燃二符', c: '燃三符' };
export function variantOf(burnCount) {
  const k = (burnCount === 1 ? 'a' : burnCount === 2 ? 'b' : burnCount === 3 ? 'c' : 'z');
  return { key: k, label: VARIANT_LABEL[k] };
}

// ---------- 解析愿望 → 多维语义向量 ----------
export function parseWish(wish) {
  const w = (wish || '').trim().toLowerCase();
  const hit = (list) => list.reduce((best, item) => {
    const s = item.words.reduce((a, k) => a + (w.includes(k.toLowerCase()) ? 1 : 0), 0);
    return s > best.score ? { item, score: s } : best;
  }, { item: null, score: 0 });
  const dm = hit(CARD_DOMAINS);
  const tg = hit(TARGETS);
  const se = hit(SENTIMENTS);
  const ac = hit(ACTIONS);
  const ts = hit(TENSES);
  const it = hit(INTENSITIES);
  return {
    domain: dm.score > 0 ? dm.item.key : null,
    target: tg.score > 0 ? tg.item.key : null,
    sentiment: se.score > 0 ? se.item.key : null,
    action: ac.score > 0 ? ac.item.key : null,
    tense: ts.score > 0 ? ts.item.key : null,
    intensity: it.score > 0 ? it.item.key : null
  };
}

function isForbidden(wish) {
  const w = (wish || '').toLowerCase();
  return FORBIDDEN_WORDS.some(k => w.includes(k.toLowerCase()));
}

// ---------- 主匹配：愿望 → 卡 ----------
// cards: 由 cards-data.json 提供的数组，每项至少含 { id, domain, target, sentiment, action, tense, intensity, rarity, fallback }
// 返回 { pool, card, code, variant, variantKey, dims, forbiddenIndex? }
export function matchWish(wish, cards, burnCount = 0) {
  const variant = variantOf(burnCount);
  const dims = parseWish(wish);

  // 1) 禁词拦截 → 残酷结局池（不穿帮）
  if (isForbidden(wish)) {
    const idx = hashStr((wish || '') + '|fb') % FORBIDDEN_POOL.length;
    return { pool: 'forbidden', card: null, code: null, variant, variantKey: variant.key, dims: null, forbiddenIndex: idx };
  }

  // 2) 落不进任何执念域 → 看破薄契（取 8 张之一，确定性）
  if (!dims.domain) {
    const fb = cards.filter(c => c.fallback);
    const pickObj = fb.length ? fb[hashStr((wish || '') + '|fb') % fb.length] : null;
    return { pool: 'fallback', card: pickObj, code: pickObj ? ledgerCode(pickObj) : null, variant, variantKey: variant.key, dims };
  }

  // 3) 主池：守护型 + 家人/平安 → 偏丙申温柔批次
  //    注：parseWish 在 "我想保佑父母" 这类句里会把 target 解成「己」（"我"先于"父母"命中），
  //    故此处直接扫原句里的家人/平安词，避免因解析粒度漏掉丙申路由（不改 parseWish，保持与游戏同源）。
  const w = (wish || '').toLowerCase();
  const familyWords = ['父母','家人','孩子','全家','一家','亲人','爹','娘','兄弟','伴侣','夫妻','咱们','咱','你们','大家','闺蜜','好友'];
  const peaceWords = ['平安','安稳','顺遂','无灾','避险','太平','安宁','无忧','安全','护'];
  const familyMention = familyWords.some(k => w.includes(k));
  const peaceMention = peaceWords.some(k => w.includes(k));
  const guardish = dims.sentiment === '守' || dims.action === '守';
  const peace = peaceMention || dims.domain === '安';
  const family = familyMention || dims.target === '亲' || dims.domain === '缘';
  const caring = guardish || dims.sentiment === '恋' || dims.sentiment === '释' || dims.target === '亲';
  const routeKind = peace || (family && caring);
  let pool = 'main';
  let candidates = cards.filter(c => !c.fallback);
  if (routeKind) {
    const kindCands = candidates.filter(c => isKind(c));
    if (kindCands.length) { candidates = kindCands; pool = 'kind'; }
  }

  // 4) 维度评分（与 index.html pickCardForWish 同权重）
  let best = null, bestScore = -1;
  for (const c of candidates) {
    let sc = 0;
    if (dims.domain && c.domain === dims.domain) sc += 4;
    if (dims.target && c.target === dims.target) sc += 2;
    if (dims.sentiment && c.sentiment === dims.sentiment) sc += 2;
    if (dims.action && c.action === dims.action) sc += 2;
    if (dims.tense && c.tense === dims.tense) sc += 2;
    if (dims.intensity && c.intensity === dims.intensity) sc += 2;
    sc += (hashStr((wish || '') + '|' + c.id) % 1000) / 10000; // 同分打散
    if (sc > bestScore) { bestScore = sc; best = c; }
  }
  if (!best) { // 极端兜底（理论不会到）
    return { pool: 'fallback', card: null, code: null, variant, variantKey: variant.key, dims };
  }
  return { pool, card: best, code: ledgerCode(best), variant, variantKey: variant.key, dims };
}

// 注：本模块只负责「愿望→哪张卡」的匹配。7 天命运故事文本的生成与渲染
// 已整体移植进 story-engine.mjs（buildStory / buildFallbackStory / renderStory），
// 后端发信直接 renderStory(card, lib) 即可。
//
// 零分叉约定（PRD v1.1 R9）：匹配与渲染共用同一份卡库。后端应：
//   1) const lib = (await import('./story-engine.mjs')).buildLibrary();  // 208 张全量卡（含 kind/seenThrough/fallback/storyStages）
//   2) const { card } = matchWish(wish, lib, burn);                       // 直接把全量 lib 当作 cards 传入
//   3) const story = renderStory(card, lib);                              // renderStory 需要完整卡对象，勿传 cards-data.json 的瘦身卡
// 务必把 story-engine.buildLibrary() 返回的 lib 同时用于匹配与渲染，避免双份卡源漂移。
// cards-data.json 仅作轻量备选（不含 storyStages），后端首选 lib。
