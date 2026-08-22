// truth-hint.mjs — TRUTH_HINT 变体池单源（C1 全量 12 执念域 + E3 引擎级注入）
// 头句随域变（句式如闲笔），尾句固定，核心仍指「名姓即钥匙」。
// 与 v3/plethose-v3.html、plethose-arg-demo-v2.html 内联副本同文；本文件为邮件链路（worker）唯一来源，
// 勿在 story-engine.mjs 手改（该文件由 _extract_engine.mjs 从 index.html 生成，会被覆盖）。

export const TRUTH_HINT_BY_DOMAIN = {
  '财': '钱要认主，字要认人。',
  '权': '位子是名册上的一格，坐进去的名字才作数。',
  '名': '名字被念多了，就会被册子记下。',
  '寿': '借来的日子，账上都记着主家。',
  '嗣': '名字要传下去，先得写下来。',
  '仇': '气头上写下的字最重，最容易被记住。',
  '由': '要走的人，先得在册上除名。',
  '情': '心里有人，落笔就有落款。',
  '智': '想明白的人，先得认下自己的名字。',
  '容': '镜子认人，比你自己认得准。',
  '缘': '牵挂是有名字的，名字都记着。',
  '安': '求安稳的愿，落笔也落在纸上。'
};

// 固定尾句：与 demo「另：」段同文
export const TRUTH_HINT_TAIL = '你落笔时得的那个名姓，从来不止是个记号。有些门，只朝报上名姓的人开。回信的人，先报名姓；得的顺序，便是报的倒序。读着读着，自会认出这一门。';

// 兜底头句（域未知时）
const HEAD_FALLBACK = '字要认人。';

/* Day1 信尾暗线：头句按卡域取，接固定尾句（R9 零分叉：worker/前端同一段话） */
export function truthHintOf(card){
  const head = (card && TRUTH_HINT_BY_DOMAIN[card.domain]) || HEAD_FALLBACK;
  return head + TRUTH_HINT_TAIL;
}
