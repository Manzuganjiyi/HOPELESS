// gen-engine-bundle.mjs
// 从 cards-engine.mjs + story-engine.mjs 重新生成 engine-bundle.js（浏览器 file:// 双击用经典脚本）。
// 原 _extract_engine.mjs 已从 index.html 抽取出两份独立 .mjs，本脚本负责把它们剥 export 后拼进同一 IIFE。
//
// 用法：node gen-engine-bundle.mjs
//
// 变换规则：
//   1) 剥掉行首的 `export function` / `export const` 前缀（令其成为 IIFE 内局部声明）。
//   2) 删除 story-engine.mjs 末尾的 `export { ... };` 块（由 IIFE 的 return 替代暴露）。
//   3) cards 段包裹为 const __cards=(function(){ ... ;return {matchWish,parseWish,variantOf,hashStr,ledgerCode,isKind,VARIANT_LABEL};})();
//      story 段包裹为 const __story=(function(){ ... ;return {buildLibrary,renderStory,getPrevNext};})();
//   两个 IIFE 各自自包含（story-engine 内部自带 hashStr/ledgerCode/parseWish/GAN/ZHI，无需跨 IIFE 引用）。

import { readFileSync, writeFileSync } from 'node:fs';

const SRC_DIR = new URL('.', import.meta.url);
const read = (f) => readFileSync(new URL(f, SRC_DIR), 'utf8');

// ---------- cards-engine.mjs ----------
let cards = read('cards-engine.mjs');
cards = cards.replace(/^export (function|const) /gm, '$1 ');

// ---------- story-engine.mjs ----------
let story = read('story-engine.mjs');
story = story.replace(/^export (function|const) /gm, '$1 ');
// 删除末尾 export { ... }; 块
const lines = story.split('\n');
const ei = lines.findIndex((l) => l.trimStart().startsWith('export {'));
if (ei >= 0) lines.splice(ei);
story = lines.join('\n').replace(/\s+$/, '');

const out =
  'const __cards=(function(){' + cards + '\n' +
  ';return {matchWish,parseWish,variantOf,hashStr,ledgerCode,isKind,VARIANT_LABEL};})();\n' +
  'const __story=(function(){// story-engine.mjs ， HOPELESS 7 天命运故事渲染引擎（自动抽取自 index.html，与前端游戏逐字同源）\n' +
  '// 由 gen-engine-bundle.mjs 从 cards-engine.mjs + story-engine.mjs 重新拼包生成；不依赖 DOM/localStorage。\n' +
  '// 后端 Worker 与浏览器共用同一份，杜绝 PRD v1.1 R9「内容投递不一致」。\n' +
  '// 改 .mjs 源后重跑 node gen-engine-bundle.mjs 即可重新同步，勿手改本文件。\n' +
  '\n' + story + '\n' +
  ';return {buildLibrary,renderStory,getPrevNext,poisonOfCard,pawnDigits};})();\n';

writeFileSync(new URL('engine-bundle.js', SRC_DIR), out, 'utf8');
console.log('engine-bundle.js regenerated: bytes =', out.length);
