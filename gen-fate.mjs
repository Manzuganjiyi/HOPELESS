// 由 fate-cards.mjs 生成 fate-cards-data.json（供 reader.html 消费）
import { FATE_CARDS } from './fate-cards.mjs';
import { writeFileSync } from 'node:fs';

const out = {
  generated: new Date().toISOString().slice(0, 10),
  cards: FATE_CARDS.map(c => ({
    id: c.id,
    theme: c.theme,
    sampleWish: c.sampleWish,
    emails: c.emails,
    hidden: c.hidden
  }))
};

writeFileSync(
  new URL('./fate-cards-data.json', import.meta.url),
  JSON.stringify(out, null, 2),
  'utf8'
);
console.log('fate-cards-data.json written, cards:', out.cards.length);
