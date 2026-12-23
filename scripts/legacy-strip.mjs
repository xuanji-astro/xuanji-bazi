// SPDX-License-Identifier: AGPL-3.0-only · 玄玑 xuanji-paipan
// 「老档案逐字复现」比之前先摘掉的几样：后来有意改过的，别的一个字都不许变。
// scripts/v1-legacy-fixture.mjs（拿老代码做指纹）和 test/calendar_rule.test.js（拿新代码比）共用这一份。
//   version.calendarRule、input.calendarRule：11-03 才加的回显
//   version.config：版本号本来就会变
//   元辰：v1.9.2.1 引擎男女写对调、改了回来（src/shenshaFix.js 上游修正四）。四柱、运上每一列、神煞面板的全部名单和「考验」那组里摘掉，那组的分照剩下的重加
//   九丑、飞刃、金神：v1.9.2.1 照书改了查法（上游修正五到七）。三颗都不打分、不进稀有前三，只在四柱、运上和全部名单里摘掉
const CHANGED = new Set(['元辰', '九丑', '飞刃', '金神']);
export function legacyStrip(result) {
  const x = JSON.parse(JSON.stringify(result));
  if (x.version) { delete x.version.calendarRule; x.version.config = ''; }
  if (x.input) delete x.input.calendarRule;
  const drop = (o) => { if (o?.shensha) o.shensha = o.shensha.filter((n) => !CHANGED.has(n)); };
  Object.values(x.bazi.pillars).forEach(drop);
  Object.values(x.bazi.liupan?.cols ?? {}).forEach(drop);
  const panel = x.components.shenshaPanel;
  panel.all = panel.all.filter((s) => !CHANGED.has(s.name));
  panel.dimensions = panel.dimensions.flatMap((d) => {
    const i = d.shensha.indexOf('元辰');
    if (i === -1) return [d];
    const shensha = d.shensha.filter((_, k) => k !== i), weights = d.weights.filter((_, k) => k !== i);
    if (!shensha.length) return [];
    const score = weights.reduce((a, b) => a + b, 0);   // 考验那组全加起来 92，碰不到封顶 99
    return [{ ...d, score, tier: [90, 70, 50].filter((m) => score < m).length, shensha, weights }];
  });
  return x;
}
