// SPDX-License-Identifier: AGPL-3.0-only · 玄玑 xuanji-paipan
// 元辰（大耗）：阳男阴女取冲前一位、阴男阳女取冲后一位。引擎 mingyu-core 0.3.0 把两边写对调了（12-22 查出）。
// 出处：《三命通会》卷三「论元辰」：「阳男阴女，在冲前一位支辰；阴男阳女，在冲后一位支辰。
//   假如甲子生男，与甲午对冲，即乙未为正；乙丑生男，与乙未对冲，即甲午为正」。
// 生辰、四柱全是编的。对照表手写，不从被测的代码里推。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShenShaCalculator, SIXTY_CYCLE } from 'mingyu-core/bazi';
import { chartFromGanZhi } from '../src/chart.js';
import { fixShenshaTables } from '../src/shenshaFix.js';
import { liupan } from '../src/liupan.js';
import { paipan } from '../src/paipan.js';

const QIAN = { 子: '未', 丑: '申', 寅: '酉', 卯: '戌', 辰: '亥', 巳: '子', 午: '丑', 未: '寅', 申: '卯', 酉: '辰', 戌: '巳', 亥: '午' };   // 冲前一位：阳男、阴女
const HOU = { 子: '巳', 丑: '午', 寅: '未', 卯: '申', 辰: '酉', 巳: '戌', 午: '亥', 未: '子', 申: '丑', 酉: '寅', 戌: '卯', 亥: '辰' };    // 冲后一位：阴男、阳女
const YANG = '甲丙戊庚壬';
const want = (yearGz, gender) => ((YANG.includes(yearGz[0]) === (gender === 'male')) ? QIAN : HOU)[yearGz[1]];
const KEYS = ['year', 'month', 'day', 'hour'];
const at = (chart) => KEYS.filter((k) => (chart.pillars[k]?.shensha ?? []).includes('元辰'));

// 四柱干支 → 引擎的常用神煞 → 过一遍本服务的修正（本命那条路）
function natal(gz, gender) {
  const arr = gz.map((s) => [s[0], s[1]]);
  const raw = new ShenShaCalculator().calculateAllShenSha(arr, gender);
  const chart = chartFromGanZhi({ year: gz[0], month: gz[1], day: gz[2], hour: gz[3] });
  KEYS.forEach((k) => { chart.pillars[k].shensha = [...raw[k]]; });
  return fixShenshaTables(chart, null, gender);
}

test('书上的例子：甲子男看未、甲子女看巳；乙丑男看午、乙丑女看申', () => {
  const a = ['甲子', '辛未', '甲辰', '己巳'];
  assert.deepEqual(at(natal(a, 'male')), ['month']);
  assert.deepEqual(at(natal(a, 'female')), ['hour']);
  const b = ['乙丑', '壬午', '甲辰', '壬申'];
  assert.deepEqual(at(natal(b, 'male')), ['month']);
  assert.deepEqual(at(natal(b, 'female')), ['hour']);
});

test('六十个年柱、男女各一遍，十二支里只有该标的那一支标元辰', () => {
  const monthOf = (zhi) => SIXTY_CYCLE.find((g) => g[1] === zhi);
  for (const y of SIXTY_CYCLE) {
    for (const gender of ['male', 'female']) {
      for (const zhi of '子丑寅卯辰巳午未申酉戌亥') {
        const chart = natal([y, monthOf(zhi), '甲子', '甲子'], gender);
        assert.equal(chart.pillars.month.shensha.includes('元辰'), zhi === want(y, gender), `${y} ${gender} 月支${zhi}`);
        assert.equal(chart.pillars.month.shensha.filter((n) => n === '元辰').length <= 1, true);
      }
    }
  }
});

test('大运、流年、小运、流月那张六十甲子表也照同一条', () => {
  for (const y of ['甲子', '乙丑', '丙寅', '丁卯', '壬戌', '癸亥']) {
    for (const gender of ['male', 'female']) {
      const { cols } = liupan({ natal: { year: y, month: '丙寅', day: '戊午', hour: '甲寅' }, birthYear: 1984, gender, years: 3 });
      const hit = Object.keys(cols).filter((gz) => cols[gz].shensha.includes('元辰'));
      assert.ok(hit.length > 0, `${y} ${gender} 一列都没标`);
      for (const gz of Object.keys(cols)) assert.equal(cols[gz].shensha.includes('元辰'), gz[1] === want(y, gender), `${y} ${gender} 运上${gz}`);
    }
  }
});

test('整条路走一遍：同一个生辰换男女，四柱、考验那组、全部名单说的是同一处', () => {
  for (const [date, times] of [['1984-06-20', ['09:30', '13:30']], ['1985-06-20', ['11:30', null]], ['1996-08-15', ['05:30', '19:30']], ['1997-11-03', ['15:30', '21:30']]]) {
    for (const time of times) {
      for (const gender of ['male', 'female']) {
        const r = paipan({ date, time, city: '北京市', gender });
        const p = r.bazi.pillars, tag = `${date} ${time} ${gender}`;
        const zhi = want(p.year.gan + p.year.zhi, gender);
        const should = KEYS.filter((k) => p[k] && p[k].zhi === zhi);
        assert.deepEqual(at(r.bazi), should, tag);
        const all = r.components.shenshaPanel.all.find((x) => x.name === '元辰');
        assert.deepEqual(all ? all.pillars : [], should, tag + ' 全部名单');
        const dim = r.components.shenshaPanel.dimensions.find((d) => d.key === 'kaoyan');
        assert.equal(!!dim && dim.shensha.includes('元辰'), should.length > 0, tag + ' 考验');
      }
    }
  }
});

test('只动元辰：别的神煞跟引擎加旧修正出来的一样', () => {
  const calc = new ShenShaCalculator();
  let seed = 20261222; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let i = 0; i < 400; i++) {
    const gz = [0, 0, 0, 0].map(() => SIXTY_CYCLE[rnd(60)]), gender = i % 2 ? 'male' : 'female';
    const raw = calc.calculateAllShenSha(gz.map((s) => [s[0], s[1]]), gender);
    const old = chartFromGanZhi({ year: gz[0], month: gz[1], day: gz[2], hour: gz[3] });
    KEYS.forEach((k) => { old.pillars[k].shensha = [...raw[k]]; });
    fixShenshaTables(old);   // 不给性别＝只做原来那几条修正，元辰照引擎
    const now = natal(gz, gender);
    KEYS.forEach((k) => assert.deepEqual(now.pillars[k].shensha.filter((n) => n !== '元辰'), old.pillars[k].shensha.filter((n) => n !== '元辰'), `${gz.join(' ')} ${gender} ${k}`));
  }
});
