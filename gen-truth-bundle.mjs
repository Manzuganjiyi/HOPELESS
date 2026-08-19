// gen-truth-bundle.mjs — 把 truth-cards.mjs（ESM，带 export）拼成浏览器可双击打开的 classic 脚本。
// 用法：node gen-truth-bundle.mjs  →  产出 truth-cards-bundle.js
// 输出同时满足两类消费者（单一真相源，零分叉）：
//   ① 卡库后台.html 只读查看器：依赖顶层 const TRUTH_CARDS（经典脚本顶层 const 跨 <script> 可见）。
//   ② truth-pool-demo.html 解谜原型：依赖 window.__truth（含数据 + 解锁逻辑 matchTruthEntry/checkLayerPassword/routeTier*/TIER5_KEY…）。
// 与 gen-engine-bundle.mjs 同套路：剥 export，避免 file:// 下 module CORS 问题。
import { readFileSync, writeFileSync } from 'node:fs';

const src = readFileSync(new URL('./truth-cards.mjs', import.meta.url), 'utf8');

// 1) 抽取所有 export 名字（export const X / export function X / export let X）
const names = [];
const re = /^export\s+(?:const|function|let|class)\s+([A-Za-z_$][\w$]*)/gm;
let m;
while ((m = re.exec(src)) !== null) names.push(m[1]);

// 2) 剥掉行首 export 关键字（顶层 const/function 在经典脚本里即全局可见）
const body = src.replace(/^export\s+(?=(?:const|function|let|class)\s)/gm, '');

// 3) 经典脚本：body 顶层 const/function（含 TRUTH_CARDS）+ 末尾挂 window.__truth
const out =
  '/* truth-cards-bundle.js — 由 gen-truth-bundle.mjs 从 truth-cards.mjs 自动拼装，请勿手改。\n' +
  '   真相池 11 卡数据 + 解锁逻辑。顶层 const TRUTH_CARDS 供卡库后台.html；window.__truth 供 truth-pool-demo.html。 */\n' +
  body + '\n' +
  'window.__truth = {\n' +
  names.map((n) => '  ' + n + ': ' + n).join(',\n') +
  '\n};\n';

writeFileSync(new URL('./truth-cards-bundle.js', import.meta.url), out, 'utf8');
console.log('truth-cards-bundle.js written, exports =', names.length, '→', names.join(', '));
