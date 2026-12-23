// SPDX-License-Identifier: AGPL-3.0-only · 玄玑 xuanji-paipan
// 54 颗神煞照书逐颗核。对照表全是照书手写的，不从被测的代码里推；四柱全是编的。
// 来由：0.3.0 和以前的版本，元辰（男女写对调）、九丑、飞刃、金神四颗跟书对不上，0.3.1 改对，顺手把 54 颗全部照书核了一遍。
// 往后换引擎版本、动任何一颗的查法，都先过这一份。新加一颗神煞，这里也要加一条，不然头一条测试就不过。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShenShaCalculator, SIXTY_CYCLE, NAYIN_MAP } from 'mingyu-core/bazi';
import { chartFromGanZhi } from '../src/chart.js';
import { fixShenshaTables } from '../src/shenshaFix.js';
import { extraScoredShensha, paipan } from '../src/paipan.js';
import { liupan } from '../src/liupan.js';
import { SHENSHA_RARITY } from '../src/rarity.js';

const G = '甲乙丙丁戊己庚辛壬癸', Z = '子丑寅卯辰巳午未申酉戌亥', KEYS = ['year', 'month', 'day', 'hour'];
const m = (n) => ((n % 12) + 12) % 12, zi = (s) => Z.indexOf(s);
const LU = [...'寅卯巳午巳午申酉亥子'].map(zi);                       // 十干禄（甲到癸）
const season = (mo) => Math.floor(m(mo - 2) / 3);                      // 寅卯辰 0 春、巳午未 1 夏、申酉戌 2 秋、亥子丑 3 冬
const sound = (a, b) => { let s = Math.floor(a / 2) + 1 + [1, 1, 2, 2, 3, 3][b % 6]; if (s > 5) s -= 5; return ' 木金水火土'[s]; };   // 纳音五行：干数加支数，过五减五
const order = (a, b) => { for (let i = 0; i < 60; i++) if (i % 10 === a && i % 12 === b) return i; return -1; };
const empty = (a, b) => { const i = order(a, b), h = i - (i % 10); return [m(h + 10), m(h + 11)]; };   // 旬空
const sanhe = (y, base, r) => m(y + 3 * base) === r;                   // 三合局起的几颗：（要看的支＋3×起算的支）除以 12 的余数

// 一颗一条：o ＝ { i 第几柱, a 天干, b 地支, ya yb 年柱, mb 月支, da db 日柱, gans 四个天干, male }
const dayIs = (list) => (o) => o.i === 2 && list.split(' ').includes(G[o.a] + Z[o.b]);
const byGan = (rows) => (o) => [o.ya, o.da].some((k) => rows[k].includes(Z[o.b]));   // 年干、日干都查
const byDayGan = (row) => (o) => row[o.da] === Z[o.b];
const byYearOrDay = (r) => (o) => sanhe(o.b, o.yb, r) || sanhe(o.b, o.db, r);
const notSelf = (r) => (o) => (o.i !== 0 && sanhe(o.b, o.yb, r)) || (o.i !== 2 && sanhe(o.b, o.db, r));
const BOOK = {
  // 《三命通会》卷三：天乙（甲戊牛羊、乙己鼠猴、丙丁猪鸡、壬癸兔蛇、庚辛逢马虎那一版）
  天乙贵人: byGan(['丑未', '子申', '亥酉', '亥酉', '丑未', '子申', '午寅', '午寅', '卯巳', '卯巳']),
  太极贵人: byGan(['子午', '子午', '卯酉', '卯酉', '辰戌丑未', '辰戌丑未', '寅亥', '寅亥', '巳申', '巳申']),
  福星贵人: byGan(['寅子', '丑卯', '寅子', '亥', '申', '未', '午', '巳', '辰', '丑卯']),
  // 《五行精紀》天厨格：食神的禄。金舆：禄前二辰（《三命通会》卷三）。国印、文昌：通行诀
  天厨贵人: byGan([...'巳午巳午申酉亥子寅卯']),
  金舆: (o) => [o.ya, o.da].some((k) => o.b === m(LU[k] + 2)),
  国印贵人: (o) => [o.ya, o.da].some((k) => o.b === m(LU[k] + 8)),
  文昌贵人: byGan([...'巳午申酉申酉亥子寅卯']),
  // 天德：正丁二坤三壬四辛五乾六甲七癸八艮九丙十乙十一巽十二庚；天德合、月德合＝跟它相合的那个字
  天德贵人: (o) => { const t = '丁申壬辛亥甲癸寅丙乙巳庚'[m(o.mb - 2)]; return t === G[o.a] || t === Z[o.b]; },
  天德合: (o) => { const t = '壬巳丁丙寅己戊亥辛庚申乙'[m(o.mb - 2)]; return t === G[o.a] || t === Z[o.b]; },
  月德贵人: (o) => G[o.a] === '壬庚丙甲'[o.mb % 4],
  月德合: (o) => G[o.a] === '丁乙辛己'[o.mb % 4],
  // 学堂＝纳音长生（年柱、日柱各查一次），词馆＝年柱纳音临官
  学堂: (o) => { const at = { 金: '巳', 木: '亥', 水: '申', 土: '申', 火: '寅' }; return (o.i !== 0 && at[sound(o.ya, o.yb)] === Z[o.b]) || (o.i !== 2 && at[sound(o.da, o.db)] === Z[o.b]); },
  词馆: (o) => o.i !== 0 && { 金: '申', 木: '寅', 水: '亥', 土: '亥', 火: '巳' }[sound(o.ya, o.yb)] === Z[o.b],
  禄神: (o) => o.b === LU[o.da],
  // 三合局起的：将星、华盖、驿马、桃花、劫煞、亡神、六厄、灾煞
  将星: notSelf(0), 华盖: notSelf(4), 驿马: byYearOrDay(2), 桃花: byYearOrDay(9), 劫煞: byYearOrDay(5), 亡神: byYearOrDay(11), 六厄: byYearOrDay(3),
  灾煞: (o) => sanhe(o.b, o.yb, 6),
  // 年支数过去第几格
  丧门: (o) => m(o.b - o.yb) === 2, 披麻: (o) => m(o.b - o.yb) === 9, 吊客: (o) => m(o.b - o.yb) === 10, 勾绞煞: (o) => [3, 9].includes(m(o.b - o.yb)),
  红鸾: (o) => m(o.b + o.yb) === 3, 天喜: (o) => m(o.b + o.yb) === 9,
  孤辰: (o) => o.b === m(3 * Math.floor((o.yb + 1) / 3) + 2), 寡宿: (o) => o.b === m(3 * Math.floor((o.yb + 1) / 3) + 10),
  天医: (o) => m(o.b - o.mb) === 11,
  // 《三命通会》卷三「论元辰」：阳男阴女在冲前一位，阴男阳女在冲后一位
  元辰: (o) => m(o.b - o.yb) === ((o.ya % 2 === 0) === o.male ? 7 : 5),
  // 羊刃只认五个阳干，禄前一位；飞刃是它的对冲
  羊刃: (o) => o.da % 2 === 0 && o.b === m(LU[o.da] + 1), 飞刃: (o) => o.da % 2 === 0 && o.b === m(LU[o.da] + 7),
  红艳煞: byDayGan('午午寅未辰辰戌酉子申'), 流霞: byDayGan('酉戌未申巳午辰卯亥寅'),   // 通行诀
  // 《协纪辨方书》卷六「续世（血忌）」：正月丑二月未三月寅四月申五月卯六月酉七月辰八月戌九月巳十月亥十一月午十二月子
  血刃: (o) => Z[o.b] === '丑未寅申卯酉辰戌巳亥午子'[m(o.mb - 2)],
  空亡: (o) => [...empty(o.ya, o.yb), ...empty(o.da, o.db)].includes(o.b),
  // 《五行精紀》：戌亥为天罗，辰巳为地网
  天罗地网: (o) => { const pair = (s, t) => ['戌亥', '亥戌', '辰巳', '巳辰'].includes(Z[s] + Z[t]); return (o.i !== 0 && pair(o.yb, o.b)) || (o.i !== 2 && pair(o.db, o.b)); },
  // 日柱那一批（《三命通会》卷三；魁罡见《渊海子平》）
  九丑: dayIs('乙卯 乙酉 戊子 戊午 己卯 己酉 辛卯 辛酉 壬子 壬午'),
  八专: dayIs('甲寅 乙卯 丁未 己未 戊戌 庚申 辛酉 癸丑'),
  孤鸾煞: dayIs('乙巳 丁巳 辛亥 戊申 甲寅 丙午 戊午 壬子'),
  阴差阳错: dayIs('丙子 丁丑 戊寅 辛卯 壬辰 癸巳 丙午 丁未 戊申 辛酉 壬戌 癸亥'),
  魁罡: dayIs('壬辰 庚戌 戊戌 庚辰'),
  十恶大败: (o) => o.i === 2 && empty(o.a, o.b).includes(LU[o.a]),    // 自己的禄落在自己这一旬的空亡
  四废日: (o) => dayIs(['庚申 辛酉', '壬子 癸亥', '甲寅 乙卯', '丙午 丁巳'][season(o.mb)])(o),
  天赦日: (o) => dayIs(['戊寅', '甲午', '戊申', '甲子'][season(o.mb)])(o),
  天转: (o) => dayIs(['乙卯', '丙午', '辛酉', '壬子'][season(o.mb)])(o), 地转: (o) => dayIs(['辛卯', '戊午', '癸酉', '丙子'][season(o.mb)])(o),
  十灵日: dayIs('甲辰 乙亥 丙辰 丁酉 戊午 庚戌 庚寅 辛亥 壬寅 癸未'), 六秀日: dayIs('丙午 丁未 戊子 戊午 己丑 己未'),   // 通行
  // 《渊海子平》：「金神者，止有三时：癸酉、己巳、乙丑」
  金神: (o) => o.i === 3 && ['乙丑', '己巳', '癸酉'].includes(G[o.a] + Z[o.b]),
  // 通行诀「春秋寅子贵，冬夏卯未辰；金木马卯合，水火鸡犬多；土命逢辰巳」，日柱、时柱
  童子煞: (o) => o.i >= 2 && ((season(o.mb) % 2 === 0 ? '寅子' : '卯未辰').includes(Z[o.b]) || { 金: '午卯', 木: '午卯', 水: '酉戌', 火: '酉戌', 土: '辰巳' }[sound(o.ya, o.yb)].includes(Z[o.b])),
  // 《三命通会》卷三「论德秀」：「寅午戌月，丙丁为德，戊癸为秀；申子辰月，壬癸戊己为德，丙辛甲己为秀；巳酉丑月，庚辛为德，乙庚为秀；亥卯未月，甲乙为德，丁壬为秀」。
  // 四个天干里德、秀都见到才算（见到跟它相合的那个字也算见到），标在见到的那几柱上
  德秀贵人: (o) => {
    const [de, xiu] = [['壬癸戊己', '丙辛甲己'], ['庚辛', '乙庚'], ['丙丁', '戊癸'], ['甲乙', '丁壬']][o.mb % 4], is = (set, g) => set.includes(G[g]) || set.includes(G[(g + 5) % 10]);
    return o.gans.some((g) => is(de, g)) && o.gans.some((g) => is(xiu, g)) && (is(de, o.a) || is(xiu, o.a));
  },
};

test('服务里有的每一颗，这里都有一条；没有多出来的', () => {
  assert.deepEqual(Object.keys(BOOK).sort(), Object.keys(SHENSHA_RARITY).sort());
});

// 四柱 → 引擎常用名单＋图谱要补的几颗 → 本服务的修正（跟 paipan() 本命那条路一样）
const common = new ShenShaCalculator(), whole = new ShenShaCalculator({ scope: 'all' }), classical = new ShenShaCalculator({ variants: { referenceProfile: 'classical' } });
function natal(gz, gender) {
  const arr = gz.map((s) => [s[0], s[1]]), raw = common.calculateAllShenSha(arr, gender), extra = extraScoredShensha({ shensha: whole.calculateAllShenSha(arr, gender) });
  const chart = chartFromGanZhi({ year: gz[0], month: gz[1], day: gz[2], hour: gz[3] });
  KEYS.forEach((k, i) => { chart.pillars[k].shensha = [...raw[k], ...extra[k].filter((n) => !raw[k].includes(n))]; chart.pillars[k].nayin = NAYIN_MAP[gz[i]]; });
  return fixShenshaTables(chart, { shensha: classical.calculateAllShenSha(arr, gender) }, gender);
}
const about = (gz, i, male) => ({ i, a: G.indexOf(gz[i][0]), b: zi(gz[i][1]), ya: G.indexOf(gz[0][0]), yb: zi(gz[0][1]), mb: zi(gz[1][1]), da: G.indexOf(gz[2][0]), db: zi(gz[2][1]), gans: gz.filter(Boolean).map((s) => G.indexOf(s[0])), male });
let seed = 20261222; const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };
// 月柱照五虎遁、时柱照五鼠遁配，不造排不出来的四柱
function make() {
  const y = rnd(60), d = rnd(60), mo = rnd(12), h = rnd(12);
  return [SIXTY_CYCLE[y], G[((y % 5) * 2 + 2 + m(mo - 2)) % 10] + Z[mo], SIXTY_CYCLE[d], G[((d % 5) * 2 + h) % 10] + Z[h]];
}

test('本命四柱：两万副编的四柱，54 颗逐柱照书核，一格不差', () => {
  const seen = {}, names = Object.keys(BOOK);
  for (let t = 0; t < 20000; t++) {
    const gz = make(), male = t % 2 === 0, chart = natal(gz, male ? 'male' : 'female');
    for (let i = 0; i < 4; i++) {
      const o = about(gz, i, male), has = chart.pillars[KEYS[i]].shensha;
      for (const n of names) { const w = !!BOOK[n](o); if (w) seen[n] = (seen[n] || 0) + 1; if (w !== has.includes(n)) assert.fail(`${n}：${gz.join(' ')} ${male ? '男' : '女'} ${KEYS[i]}，书上${w ? '有' : '没有'}，排出来${w ? '没有' : '有'}`); }
      assert.equal(new Set(has).size, has.length, gz.join(' ') + ' 同一柱标了两遍');
    }
  }
  assert.deepEqual(names.filter((n) => !seen[n]), [], '有的神煞一次都没碰到，等于没核');
});

test('大运、流年、小运、流月那张六十甲子表：该查的照同一本书，只看日柱时柱的不出现', () => {
  const NATAL = ['十灵日', '六秀日', '十恶大败', '孤鸾煞', '九丑', '天转', '地转', '阴差阳错', '魁罡', '金神', '童子煞'], ONLY_DAY = ['八专', '四废日', '天赦日'];
  for (let t = 0; t < 12; t++) {
    const gz = make(), gender = t % 2 ? 'male' : 'female', { cols } = liupan({ natal: { year: gz[0], month: gz[1], day: gz[2], hour: gz[3] }, birthYear: 1984, gender, years: 1 });
    for (const [c, col] of Object.entries(cols)) {
      const o = about([gz[0], gz[1], gz[2], c], 3, gender === 'male');
      for (const n of Object.keys(BOOK)) {
        if (n === '六厄' || n === '德秀贵人') continue;                  // 六厄只补进图谱打分，德秀要看整张盘：运上那几列本来就不照这两条算
        assert.equal(col.shensha.includes(n), NATAL.includes(n) || ONLY_DAY.includes(n) ? false : !!BOOK[n](o), `${n}：本命 ${gz.join(' ')}，运上 ${c}`);
      }
    }
  }
});

test('整条路走一遍：真日期排出来的四柱、全部名单，跟书上说的是同一处', () => {
  for (const [date, time, gender] of [['1984-06-20', '13:30', 'male'], ['1975-03-08', '09:30', 'female'], ['1999-12-05', '17:30', 'male'], ['2003-10-11', '01:30', 'female'], ['1968-08-19', null, 'female'], ['1992-01-27', '21:30', 'male']]) {
    const r = paipan({ date, time, city: '北京市', gender }), p = r.bazi.pillars, live = KEYS.filter((k) => p[k]);
    const gz = KEYS.map((k) => (p[k] ? p[k].gan + p[k].zhi : null));
    for (const n of Object.keys(BOOK)) {
      const want = live.filter((k) => BOOK[n](about(gz, KEYS.indexOf(k), gender === 'male'))), all = r.components.shenshaPanel.all.find((x) => x.name === n);
      assert.deepEqual(all ? all.pillars : [], want, `${date} ${time} ${gender} ${n} 全部名单`);
      if (n !== '六厄') assert.deepEqual(live.filter((k) => p[k].shensha.includes(n)), want, `${date} ${time} ${gender} ${n} 四柱`);
    }
  }
});

// ↓ 12-22 改的三颗（元辰另见 yuanchen.test.js），把错在哪写成看得懂的例子
const TIMES = Array.from({ length: 12 }, (_, h) => `${String(h * 2).padStart(2, '0')}:30`);
const row = (n, r) => r.components.shenshaPanel.all.find((x) => x.name === n);

test('九丑：书上十个日柱，一天不多一天不少；只标在日柱', () => {
  const got = new Set();
  for (let i = 0; i < 60; i++) {
    const c = natal(['甲子', '丙寅', SIXTY_CYCLE[i], G[((i % 5) * 2) % 10] + '子'], 'male');
    if (c.pillars.day.shensha.includes('九丑')) got.add(SIXTY_CYCLE[i]);
    for (const k of ['year', 'month', 'hour']) assert.ok(!c.pillars[k].shensha.includes('九丑'));
  }
  assert.deepEqual([...got].sort(), '乙卯 乙酉 戊子 戊午 己卯 己酉 辛卯 辛酉 壬子 壬午'.split(' ').sort());
  assert.equal(new Set([...got].map((s) => s[0])).size + new Set([...got].map((s) => s[1])).size, 9, '五个天干配四个地支，五加四得九');
});

test('飞刃：阳干日主才有，本命和运上一样；阴干日主没有羊刃，也就没有飞刃', () => {
  const seen = { 阳: 0, 阴: 0 };
  for (let i = 0; i < 60; i++) for (const h of [0, 5, 9]) {
    const gz = ['甲子', '丙寅', SIXTY_CYCLE[i], G[((i % 5) * 2 + h) % 10] + Z[h]], c = natal(gz, 'female'), yang = i % 2 === 0, n = KEYS.filter((k) => c.pillars[k].shensha.includes('飞刃')).length;
    if (!yang) assert.equal(n, 0, gz.join(' ')); seen[yang ? '阳' : '阴'] += n;
  }
  assert.ok(seen.阳 > 0);
  for (const [day, hit] of [['甲子', '乙酉'], ['丙寅', '戊子'], ['庚午', '丁卯'], ['壬申', '甲午']]) {
    const cols = (d) => liupan({ natal: { year: '甲子', month: '丙寅', day: d, hour: null }, birthYear: 1984, gender: 'male', years: 1 }).cols;
    assert.ok(cols(day)[hit].shensha.includes('飞刃'), `${day} 日主走到 ${hit}`);
  }
  const yin = liupan({ natal: { year: '甲子', month: '丙寅', day: '乙丑', hour: null }, birthYear: 1984, gender: 'male', years: 1 }).cols;
  assert.ok(Object.values(yin).every((c) => !c.shensha.includes('飞刃') && !c.shensha.includes('羊刃')), '乙木日主，运上六十柱都不标');
});

test('金神：只看时柱，日柱是乙丑、己巳、癸酉的不标；时柱是这三个的只有甲日、己日', () => {
  const day = new Set();
  for (let i = 0; i < 60; i++) for (let h = 0; h < 12; h++) {
    const gz = ['甲子', '丙寅', SIXTY_CYCLE[i], G[((i % 5) * 2 + h) % 10] + Z[h]], c = natal(gz, 'male'), want = ['乙丑', '己巳', '癸酉'].includes(gz[3]);
    assert.deepEqual(KEYS.filter((k) => c.pillars[k].shensha.includes('金神')), want ? ['hour'] : [], gz.join(' '));
    if (want) day.add(gz[2][0]);
  }
  assert.deepEqual([...day].sort(), ['己', '甲'].sort());
});

test('这三颗不打分、不进稀有前三：改它们只动四柱、运上和全部名单', () => {
  let met = 0;
  for (const time of TIMES) {
    const p = paipan({ date: '1984-07-13', time, city: '北京市', gender: 'male', timeMode: 'clock' }).components.shenshaPanel;
    for (const n of ['九丑', '飞刃', '金神']) {
      if (p.all.some((x) => x.name === n)) { met++; assert.equal(p.all.find((x) => x.name === n).type, '中性'); }
      assert.ok(!p.featured.some((x) => x.name === n) && !p.dimensions.some((d) => d.shensha.includes(n)));
    }
  }
  assert.ok(met > 0);
});
