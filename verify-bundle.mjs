// verify-bundle.mjs — 加载 engine-bundle.js，抽测若干人物卡的 7 天故事，
// 断言用户约束：① 同一天干支代号（干支+4位小写中文数字）最多 1 个；② 任意出现的代号均为小写（零大写数字）。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync('engine-bundle.js', 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(code + '\nglobalThis.__cards=__cards; globalThis.__story=__story;', ctx);
const { __story } = ctx;

const cards = JSON.parse(readFileSync('cards-data.json', 'utf8'));
const lib = __story.buildLibrary();

const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥', CNL = '〇一二三四五六七八九';
const codeRe = new RegExp('[' + GAN + '][' + ZHI + '][' + CNL + ']{4}', 'g');
const upperCodeRe = new RegExp('[' + GAN + '][' + ZHI + '][零壹贰叁肆伍陆柒捌玖]{4}', 'g'); // 仅检测「干支+4位大写数字」才算违规

// 全量：208 张 × 7 天 = 1456 天
const sample = cards;

let daysChecked = 0, violCode = 0, violUpper = 0;
for (const c of sample) {
  const days = __story.renderStory(c, lib);
  for (const d of days) {
    daysChecked++;
    const m = d.text.match(codeRe) || [];
    if (m.length > 1) { violCode++; console.log('  [density]', c.id, d.label, 'codes=', m.join(',')); }
    // 仅「干支+4位大写数字」组成的代号才算违规（排除「三日后」这类自然用词）
    const um = d.text.match(upperCodeRe) || [];
    if (um.length > 0) { violUpper++; console.log('  [uppercase-code]', c.id, d.label, um.join(',')); }
  }
}
console.log(`样本卡: ${sample.length} | 校验天数: ${daysChecked} | 干支代号>1 违规: ${violCode} | 大写数字残留违规: ${violUpper}`);
