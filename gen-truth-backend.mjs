// gen-truth-backend.mjs —— 真相池后台同源生成器
// 从 truth-cards.mjs（引擎 + 故事唯一真相源）导出数据，
// 重写 truth-cards-data.json，并替换 真相卡后台.html 内联的 const DATA 行。
// 用法：node gen-truth-backend.mjs
import {
  TRUTH_CARDS, POISON_GANZHI, STUDY_GANZHI, PAIR_GANZHI, T5_GANZHI, LAYER_DIGIT
} from './truth-cards.mjs';
import { writeFileSync } from 'node:fs';

const data = {
  meta: {
    title: 'PLESHOSE 真相池（后台隐藏人物卡）',
    product: 'PLESHOSE',
    internalCodename: 'HOPELESS',
    count: TRUTH_CARDS.length,
    tiers: '1-3-3-3-1',
    visibility: '仅后台，用户不可见',
    unlockModel: 'T1 反写自身名姓入门；T2-T4 顺序解锁（读完本层七日故事即进入下一层，无需手拼代号）；T5 由前四层十张卡第七日末字连成的那句话「你翻过的每一页都是你」开启，本身为全部信息汇总，不再设任何门槛。',
    codeRule: '代号全程小写中文数字（一二三四五六七八九〇），绝不出现阿拉伯数字。',
    note: '本文件为真相池后台数据，与 truth-cards.mjs 同源生成，供人物卡后台管理与预览。'
  },
  ganzhi: { byPoison: POISON_GANZHI, byStudy: STUDY_GANZHI, byPair: PAIR_GANZHI, t5: T5_GANZHI },
  layerDigit: LAYER_DIGIT,
  cards: TRUTH_CARDS.map(c => ({
    id: c.id, tier: c.tier, name: c.name, motif: c.motif,
    poison: c.poison, nextId: c.nextId, rarity: c.rarity,
    truth: c.truth, unlock: c.unlock, story: c.story
  }))
};

const jsonPath = 'truth-cards-data.json';
const htmlPath = '真相卡后台.html';

writeFileSync(jsonPath, JSON.stringify(data, null, 2), 'utf8');

let html = (await import('node:fs')).readFileSync(htmlPath, 'utf8');
html = html.replace(/  const DATA = [\s\S]*?;\n/, '  const DATA = ' + JSON.stringify(data, null, 2) + ';\n');
writeFileSync(htmlPath, html, 'utf8');

console.log('OK: 生成', jsonPath, '| 同步', htmlPath, '| 卡数', data.cards.length);
