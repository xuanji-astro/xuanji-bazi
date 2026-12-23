// SPDX-License-Identifier: AGPL-3.0-only · 玄玑 xuanji-paipan
// 上游修正一：mingyu-core 0.3.0 的劫煞、亡神查法表在「亥卯未」「巳酉丑」两组互换了。
// 古法按三合局推：劫煞在局之绝地，亡神在局之临官。
//   申子辰（水）劫煞巳、亡神亥；亥卯未（木）劫煞申、亡神寅
//   寅午戌（火）劫煞亥、亡神巳；巳酉丑（金）劫煞寅、亡神申
// 查法沿用引擎的口径：年支或日支任一查到即算。

import { PILLAR_KEYS } from './chart.js';

const SAN_HE = { 申: '水', 子: '水', 辰: '水', 亥: '木', 卯: '木', 未: '木', 寅: '火', 午: '火', 戌: '火', 巳: '金', 酉: '金', 丑: '金' };
const JIE_SHA = { 水: '巳', 木: '申', 火: '亥', 金: '寅' };
const WANG_SHEN = { 水: '亥', 木: '寅', 火: '巳', 金: '申' };

const TABLES = { 劫煞: JIE_SHA, 亡神: WANG_SHEN };

// 上游修正二：mingyu-core 0.3.0 整理常用神煞名单时，把岁神「福星」（年支往后第 9 位）改名成了「福星贵人」，
// 两个不相干的神煞混在一起，会多出假的福星贵人。这里按福星贵人原诀重算（年干或日干查）：
// 「甲丙相邀入虎乡，更游鼠穴最高强；戊猴己未丁宜亥，乙癸逢牛卯禄昌；庚赶马头辛到巳，壬骑龙背喜非常」
// 口径选择（查法有两个版本、都有出处的，选跟主流排盘软件一致的那版）：
// ① 天乙贵人：古诀两版——「甲戊庚牛羊……六辛逢马虎」（庚看丑未）与「甲戊兼牛羊……庚辛逢马虎」（庚看午寅）。
//    引擎用前一版，这里用后一版，只影响年干或日干是庚的盘
const TIAN_YI = { 甲: ['丑', '未'], 戊: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 壬: ['卯', '巳'], 癸: ['卯', '巳'], 庚: ['午', '寅'], 辛: ['午', '寅'] };
// ② 德秀贵人：引擎默认口径的德秀是简化版，会多排；改用引擎古法口径的结果（按《三命通会·论德秀》）
// ③ 学堂：纳音长生位，引擎只按年柱纳音查；再按日柱纳音查一次（年、日两查）
const NAYIN_CHANGSHENG = { 金: '巳', 木: '亥', 水: '申', 土: '申', 火: '寅' };

const FU_XING = { 甲: ['寅', '子'], 丙: ['寅', '子'], 乙: ['丑', '卯'], 癸: ['丑', '卯'], 戊: ['申'], 己: ['未'], 丁: ['亥'], 庚: ['午'], 辛: ['巳'], 壬: ['辰'] };

// 上游修正三（10-06）：羊刃只认阳干——甲刃卯、丙戊刃午、庚刃酉、壬刃子（日干的帝旺位）。
// 引擎对阴干也按帝旺位标羊刃（乙寅、丁己巳、辛申、癸亥）；阴干那一位只是帝旺（长生十二位里本来就标着），不出「羊刃」。
// mingyu 自己的月刃格注释也写「阴干无真正羊刃」。只按日干查，跟引擎一致；运上（liupan）同一口径。
const YIN_GAN = new Set(['乙', '丁', '己', '辛', '癸']);

// 上游修正四（12-22）：元辰（大耗）的阳男阴女、阴男阳女，引擎写对调了（disasterRules.js 的 yuanChenOffset，两套口径都用那一行）。
// 《三命通会》卷三「论元辰」：「阳男阴女，在冲前一位支辰；阴男阳女，在冲后一位支辰。
//   假如甲子生男，与甲午对冲，即乙未为正；乙丑生男，与乙未对冲，即甲午为正」。
// 敦煌 P.3081v《推人元辰法》（论文转引）、《珞琭子赋注》《三命指迷赋》《五行精紀》《星学大成》方向都一样。
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export function yuanChenZhi(yearGan, yearZhi, gender) {
  const yang = !YIN_GAN.has(yearGan), man = gender === 'male';
  return ZHI[(ZHI.indexOf(yearZhi) + (yang === man ? 7 : 5)) % 12];   // 对冲是 6，前一位 7，后一位 5
}

// 上游修正五（12-22）：九丑是十个日柱。《三命通会》卷三：「九丑乃壬子、壬午、戊子、戊午、己酉、己卯、乙酉、乙卯、辛酉、辛卯是也」，卷一六十甲子逐柱的注也是这十柱；
// 《协纪辨方书》卷七：「又以五干四辰，其共数九，故以名之」——乙戊己辛壬五个天干配子午卯酉四个地支，五加四得九，日子是十天。
// 引擎的问真口径是九天：多了丁酉，少了乙卯、乙酉。
const JIU_CHOU = new Set(['乙卯', '乙酉', '戊子', '戊午', '己卯', '己酉', '辛卯', '辛酉', '壬子', '壬午']);

// 上游修正六（12-22）：飞刃是羊刃的对冲。羊刃只认阳干（上面修正三；《三命通会》：「五阳干有刃……五阴干无刃」），阴干日主没有羊刃，也就没有飞刃。运上同一口径。

// 上游修正七（12-22）：金神只看时柱。《渊海子平》：「金神者，止有三时：癸酉、己巳、乙丑」，《三命通会》卷六同。引擎连日柱也标。
// 时柱排得出这三柱的只有甲日、己日（五鼠遁），所以不用另查日干。

const setHit = (pillar, name, hit) => {
  const has = pillar.shensha.includes(name);
  if (hit && !has) pillar.shensha.push(name);
  if (!hit && has) pillar.shensha = pillar.shensha.filter((n) => n !== name);
};

// classicalRaw：同一张盘用引擎古法口径排的结果（只取德秀贵人），没有就不动德秀
// gender：'male' | 'female'，元辰要分男女，没给就不动元辰（本命、运上两处调用都给）
export function fixShenshaTables(chart, classicalRaw = null, gender = null) {
  const yearZhi = chart.pillars.year.zhi;
  const dayZhi = chart.pillars.day.zhi;
  for (const key of PILLAR_KEYS) {
    const pillar = chart.pillars[key];
    if (!pillar?.shensha) continue;
    const yg = chart.pillars.year.gan, dg = chart.pillars.day.gan;
    setHit(pillar, '福星贵人', FU_XING[yg].includes(pillar.zhi) || FU_XING[dg].includes(pillar.zhi));
    setHit(pillar, '天乙贵人', TIAN_YI[yg].includes(pillar.zhi) || TIAN_YI[dg].includes(pillar.zhi));
    if (YIN_GAN.has(dg)) { setHit(pillar, '羊刃', false); setHit(pillar, '飞刃', false); }
    if (key !== 'hour') setHit(pillar, '金神', false);
    if (classicalRaw) setHit(pillar, '德秀贵人', (classicalRaw.shensha?.[key] ?? []).includes('德秀贵人'));
    const dayNayinEl = String(chart.pillars.day.nayin ?? '').slice(-1);
    if (key !== 'day' && NAYIN_CHANGSHENG[dayNayinEl] === pillar.zhi) setHit(pillar, '学堂', true);
    for (const [name, table] of Object.entries(TABLES)) {
      const hit = table[SAN_HE[yearZhi]] === pillar.zhi || table[SAN_HE[dayZhi]] === pillar.zhi;
      const has = pillar.shensha.includes(name);
      if (hit && !has) pillar.shensha.push(name);
      if (!hit && has) pillar.shensha = pillar.shensha.filter((n) => n !== name);
    }
    if (gender) setHit(pillar, '元辰', pillar.zhi === yuanChenZhi(yg, yearZhi, gender));
    if (key === 'day') setHit(pillar, '九丑', JIU_CHOU.has(pillar.gan + pillar.zhi));
  }
  return chart;
}
