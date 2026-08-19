// gen-truth-backend.mjs —— 真相池后台同源生成器
// 从 truth-cards.mjs（引擎 + 故事唯一真相源）导出数据，
// 重写 truth-cards-data.json，并替换 真相卡后台.html 内联的 const DATA 行。
// 用法：node gen-truth-backend.mjs
import {
  TRUTH_CARDS, POISON_GANZHI, STUDY_GANZHI, PAIR_GANZHI, T5_GANZHI, LAYER_DIGIT, GATE2_MIRROR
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
    unlockModel: '五道门全真谜（可玩级）：Gate0 反写自身名姓→T1；Gate1 拆字认毒（缺一笔字→毒干支）→T2；Gate2 镜面落款倒读（学干支+四数）→T3；Gate3 交换同伴 P04 密码（互补才开）→T4；Gate4 十七字谜面「你来时落笔写下的那一句，这一门只认它。」，谜底＝自己最初落笔的愿文→T5。',
    codeRule: '代号全程小写中文数字（一二三四五六七八九〇），绝不出现阿拉伯数字。',
    note: '本文件为真相池后台数据，与 truth-cards.mjs 同源生成，供人物卡后台管理与预览。'
  },
  ganzhi: { byPoison: POISON_GANZHI, byStudy: STUDY_GANZHI, byPair: PAIR_GANZHI, t5: T5_GANZHI, gate2Mirror: GATE2_MIRROR },
  layerDigit: LAYER_DIGIT,
  cards: TRUTH_CARDS.map(c => ({
    id: c.id, tier: c.tier, name: c.name, motif: c.motif,
    poison: c.poison, nextId: c.nextId, rarity: c.rarity,
    truth: c.truth, unlock: c.unlock, backstory: c.backstory, story: c.story
  }))
};

const jsonPath = 'truth-cards-data.json';
const htmlPath = '真相卡后台.html';

writeFileSync(jsonPath, JSON.stringify(data, null, 2), 'utf8');

let html = (await import('node:fs')).readFileSync(htmlPath, 'utf8');
html = html.replace(/  const DATA = [\s\S]*?;\n/, '  const DATA = ' + JSON.stringify(data, null, 2) + ';\n');
writeFileSync(htmlPath, html, 'utf8');

console.log('OK: 生成', jsonPath, '| 同步', htmlPath, '| 卡数', data.cards.length);
