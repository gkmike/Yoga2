// 數字門大作戰, by gkmike: the number-gate runner from the ads, as a play (show-kit/play.js). Luna leads
// a squad down a track: shoot the red enemies, veer left or right through a gate, and the squad grows
// or shrinks by its number. Enemies get stronger every wave; a yoga lesson first doubles the squad.
// Gate numbers are the net after that wave's fight (the ×2 and ÷2 gates are scaled to the squad she
// plausibly has by then, in two sizes), because a play's numbers are written down, not computed.
import { play, at } from '../show-kit/play.js?v=0.18.7';

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], L = 'Left', R = 'Right';
const arm = (s, up, fwd, bend, twist = 40) => {
  const g = s === L ? 1 : -1, a = Math.min(60, twist);
  return { [s + 'Arm']: [[X, -a], [Z, g * up], [Y, -g * fwd]], [s + 'ForeArm']: [[X, -(twist - a) * .6], [Y, -g * bend]], [s + 'Hand']: [[X, -(twist - a) * .4]] };
};
const leg = (s, fwd, knee, out = 0) => {
  const g = s === L ? 1 : -1;
  return { [s + 'UpLeg']: [[X, -fwd], [Z, g * out]], [s + 'Leg']: [[X, knee]], [s + 'Foot']: [[X, Math.max(-35, Math.min(35, fwd - knee))]] };
};
const face = (pitch, tilt = 0, turn = 0) => ({ Neck: [[X, pitch * .55], [Z, tilt * .5], [Y, turn * .5]], Head: [[X, pitch * .45], [Z, tilt * .5], [Y, turn * .5]] });
const WIDE = { ...leg(L, 4, 6, 14), ...leg(R, 4, 6, 14) };
const poses = {
  aim: { ...WIDE, ...arm(L, -18, 72, 26, 48), ...arm(R, -30, 62, 58, 56), Spine: [[Y, 10], [X, 4]], ...face(2, 0, -8) },
  aimHigh: { ...WIDE, ...arm(L, 8, 66, 20, 44), ...arm(R, -8, 58, 50, 52), Spine: [[Y, 10], [X, -4]], ...face(-8, 0, -8) },
  runLeanL: { ...leg(L, 38, 52, 6), ...leg(R, -22, 30, 6), ...arm(L, -20, 66, 30, 48), ...arm(R, -34, 56, 62, 56), Spine: [[Z, -13], [X, 8]], ...face(0, -8, -14) },
  runLeanR: { ...leg(R, 38, 52, 6), ...leg(L, -22, 30, 6), ...arm(L, -20, 66, 30, 48), ...arm(R, -34, 56, 62, 56), Spine: [[Z, 13], [X, 8]], ...face(0, 8, 14) },
  recoil: { ...WIDE, ...arm(L, -6, 60, 44, 52), ...arm(R, -18, 50, 76, 60), Spine: [[X, -9]], ...face(-12, 0, -8) },
  joy: { ...WIDE, ...arm(L, 78, 14, 24, 40), ...arm(R, 78, 14, 24, 40), Spine: [[X, -5]], ...face(-10, 6) },
  armsUp: { ...WIDE, ...arm(L, 96, 10, 16, 38), ...arm(R, 96, 10, 16, 38), Spine: [[X, -6]], ...face(-14, 5) },
  yogaStretch: { ...WIDE, ...arm(L, 88, 22, 10, 40), ...arm(R, -52, 24, 40, 56), Spine: [[Z, 13]], ...face(-6, -12) },
  fistPump: { ...WIDE, ...arm(L, -58, 28, 88, 64), ...arm(R, 84, 16, 66, 42), Spine: [[X, -4]], ...face(-8, -6) },
  sad: { ...leg(L, 2, 3, 1), ...leg(R, 7, 14, 3), ...arm(L, -54, 20, 66, 62), ...arm(R, -54, 20, 60, 62), Spine: [[X, 13]], Spine1: [[X, 9]], ...face(26, 7) },
  faintFall: { ...leg(L, 52, 88, 8), ...leg(R, 52, 88, 8), ...arm(L, -60, 16, 40, 60), ...arm(R, -60, 16, 40, 60), Spine: [[X, 24]], Spine1: [[X, 14]], ...face(30, 12) },
};
const camera = { at: [0, 1.7, 4.6], tall: [0, 2, 5.6], look: [0, 1.05, -1.8], wide: 50, sway: .6 };
const act = (...keys) => ({ camera: { ...camera, push: .8 }, keys: [at(0, 'stand'), ...keys.map(([t, pose, where]) => at(t, pose, where)), at(keys.at(-1)[0] + .7, 'stand', { face: 0, on: 0 })] });
const BACK = { tells: '一堂瑜伽課做完，Luna 的隊伍精神百倍，人數直接翻倍！', say: '瑜伽的力量！我們的人數翻倍了！', mood: 'joy' };

export default play({
  id: 'gates', venue: 'gates', name: '數字門大作戰', poses,
  meters: {
    people: { name: '人數', start: 10, max: 120, low: { at: 8, text: '⚠️人數危險！再少下去就要全軍覆沒了！' } },
    fire: { name: '火力', start: 1, max: 10 },
  },
  opening: { act: 'ready', mood: 'surprise', tells: '廣告裡的數字門跑道成真了！Luna 帶著十人小隊，前面是數字門和紅色敵人。', say: '就是那個廣告遊戲！選對門，人數翻倍！' },
  rounds: [
    { ask: '出發前，Luna 看著十人小隊。先做瑜伽，人數可以翻倍；直接出發，火力比較強。', choices: [
      { text: '🧘先做瑜伽（人數×2）', mood: 'joy', act: 'yoga-glow', lesson: true, gives: { people: 10 }, sets: ['yogaDouble', 'yoga'],
        tells: 'Luna 鋪開瑜伽墊，決定先把隊伍練強再出發。', say: '先做瑜伽，等等人數翻倍給你們看！', back: BACK },
      { text: '🏃直接出發（火力↑）', mood: 'surprise', act: 'rush', gives: { people: 2, fire: 1 }, sets: 'rush',
        tells: '小隊邊跑邊招募，火力也升級了，氣勢如虹。', say: '沒時間了，全隊跟我衝！' },
    ] },
    { ask: '第1波敵人強度6。左門+15，右門−5但門後有武器。往哪邊跑？', choices: [
      { text: '⬅️左門 +15', mood: 'joy', act: 'run-left', gives: { people: 9 }, sets: 'done2',
        tells: '小隊衝過+15門，人數大增，邊跑邊射倒敵人。', say: '左邊！人數變多了！' },
      { text: '➡️右門 −5（火力↑↑）', mood: 'surprise', act: 'run-right', gives: { people: -7, fire: 2 }, sets: ['minusGate', 'done2'],
        tells: '人數少了，但門後的武器讓火力大升級。', say: '人少沒關係，火力才是王道！' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -2, fire: 2 }, sets: 'done2',
        tells: '小隊停下來集中射擊，敵人倒了一片，火力練起來了。', say: '瞄準！一個都別放過！' },
    ] },
    { ask: '第2波敵人強度10，變強了！左門+20，右門+5但敵人少。', choices: [
      { text: '⬅️左門 +20', mood: 'joy', act: 'run-left', gives: { people: 10 }, sets: 'done3',
        tells: '衝過+20門，新隊員不斷加入，敵人被淹沒在人海裡。', say: '人海戰術，衝啊！' },
      { text: '➡️右門 +5（火力↑）', mood: 'joy', act: 'run-right', gives: { people: -2, fire: 1 }, sets: 'done3',
        tells: '右邊敵人少，穩穩通過，還撿到武器。', say: '穩紮穩打，也是一種帥。' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -4, fire: 2 }, sets: 'done3',
        tells: '槍聲大作，敵人強了，小隊也付出了代價。', say: '火力全開！不要停！' },
    ] },
    { ask: '第3波敵人強度14。左門是夢幻的×2門！右門−10，門後是武器庫。', choices: [
      { text: '⬅️左門 ×2', mood: 'joy', act: 'run-left', when: { people: 25 }, gives: { people: 16 }, sets: ['doubleGate', 'done4'],
        tells: '×2門發威！隊伍瞬間翻倍，敵人看傻了眼。', say: '翻倍了！這就是廣告的感覺！' },
      { text: '⬅️左門 ×2', mood: 'joy', act: 'run-left', unless: { people: 25 }, gives: { people: 6 }, sets: ['doubleGate', 'done4'],
        tells: '×2門讓隊伍翻倍，可惜原本的人就不多。', say: '翻倍了！下次要帶更多人來！' },
      { text: '➡️右門 −10（火力↑↑）', mood: 'surprise', act: 'run-right', gives: { people: -12, fire: 2 }, sets: ['minusGate', 'done4'],
        tells: '人數大減，但武器庫讓全隊換上強力裝備。', say: '犧牲人數換火力，賭一把！' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -5, fire: 2 }, sets: 'done4',
        tells: '小隊邊退邊射，總算打退這一波。', say: '撐住！敵人越來越強了！' },
    ] },
    { ask: '第4波敵人強度18。左門+25，右門是可怕的÷2門，但門後火力大增。', choices: [
      { text: '⬅️左門 +25', mood: 'joy', act: 'run-left', gives: { people: 7 }, sets: 'done5',
        tells: '衝過+25門，人數補回來了，敵人被射得節節敗退。', say: '補員完成，繼續前進！' },
      { text: '➡️右門 ÷2（火力↑↑）', mood: 'surprise', act: 'run-right', when: { people: 30 }, gives: { people: -18, fire: 2 }, sets: ['minusGate', 'done5'],
        tells: '÷2門讓人數砍半，但活下來的人全副武裝。', say: '人數砍半……但火力翻倍！' },
      { text: '➡️右門 ÷2（火力↑↑）', mood: 'surprise', act: 'run-right', unless: { people: 30 }, gives: { people: -8, fire: 2 }, sets: ['minusGate', 'done5'],
        tells: '÷2門讓人數砍半，但活下來的人全副武裝。', say: '人數砍半……但火力翻倍！' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -6, fire: 2 }, sets: 'done5',
        tells: '敵人像潮水一樣湧來，小隊咬牙射擊。', say: '不要退！退了就全完了！' },
    ] },
    { ask: '第5波敵人強度24！左門−15門後是重武器，右門+30但敵人最兇。', choices: [
      { text: '⬅️左門 −15（火力↑↑↑）', mood: 'surprise', act: 'run-left', gives: { people: -13, fire: 3 }, sets: ['minusGate', 'done6'],
        tells: '人數大減，卻拿到重武器，火力直接拉滿一大截。', say: '重武器到手，誰還怕敵人！' },
      { text: '➡️右門 +30', mood: 'joy', act: 'run-right', gives: { people: 6 }, sets: 'done6',
        tells: '衝過+30門，人潮湧入，和強敵打成一團。', say: '人多就是力量，衝！' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -7, fire: 2 }, sets: 'done6',
        tells: '槍管都打紅了，敵人才慢慢退去。', say: '這一波……有夠硬！' },
    ] },
    { ask: '第6波敵人強度30。左門又是×2門！右門+10，敵人較少。', choices: [
      { text: '⬅️左門 ×2', mood: 'joy', act: 'run-left', when: { people: 35 }, gives: { people: 22 }, sets: ['doubleGate', 'done7'],
        tells: '×2門再次發威，大軍成形，敵人被數量碾壓。', say: '大軍壓境，敵人退散！' },
      { text: '⬅️左門 ×2', mood: 'joy', act: 'run-left', unless: { people: 35 }, gives: { people: 10 }, sets: ['doubleGate', 'done7'],
        tells: '×2門讓隊伍翻倍，總算有了大軍的樣子。', say: '翻倍！廣告誠不欺我！' },
      { text: '➡️右門 +10（火力↑）', mood: 'joy', act: 'run-right', gives: { people: -8, fire: 1 }, sets: 'done7',
        tells: '右邊穩穩通過，順手升級了裝備。', say: '不貪心，活著最重要。' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -8, fire: 2 }, sets: 'done7',
        tells: '敵人強度30，小隊用火力硬生生打出缺口。', say: '火力就是正義！' },
    ] },
    { ask: '第7波敵人強度38，紅壓壓一片。左門+40，右門−20門後是武器庫。', choices: [
      { text: '⬅️左門 +40', mood: 'joy', act: 'run-left', gives: { people: 8 }, sets: 'done8',
        tells: '衝過+40門，人潮和敵潮正面相撞，場面壯觀。', say: '四十人加入！跟我衝！' },
      { text: '➡️右門 −20（火力↑↑↑）', mood: 'surprise', act: 'run-right', gives: { people: -16, fire: 3 }, sets: ['minusGate', 'done8'],
        tells: '人數大減，武器庫卻讓火力登峰造極。', say: '精兵路線，火力拉滿！' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -9, fire: 2 }, sets: 'done8',
        tells: '射擊聲震天響，小隊一步步推進。', say: '快到終點了，撐住！' },
    ] },
    { ask: '第8波敵人強度46，最後一組門：左門×2，右門÷2。選錯就完了！', choices: [
      { text: '⬅️左門 ×2', mood: 'joy', act: 'run-left', when: { people: 40 }, gives: { people: 30 }, sets: ['doubleGate', 'done9'],
        tells: '最後的×2門！大軍翻倍，敵人潰不成軍。', say: '翻倍大軍，天下無敵！' },
      { text: '⬅️左門 ×2', mood: 'joy', act: 'run-left', unless: { people: 40 }, gives: { people: 14 }, sets: ['doubleGate', 'done9'],
        tells: '×2門讓隊伍翻倍，勉強站穩腳步。', say: '翻倍了！還能打！' },
      { text: '➡️右門 ÷2（火力↑↑）', mood: 'surprise', act: 'run-right', when: { people: 40 }, gives: { people: -24, fire: 2 }, sets: ['minusGate', 'done9'],
        tells: '÷2門砍掉一半人，剩下的全是菁英射手。', say: '菁英小隊，最後一搏！' },
      { text: '➡️右門 ÷2（火力↑↑）', mood: 'surprise', act: 'run-right', unless: { people: 40 }, gives: { people: -12, fire: 2 }, sets: ['minusGate', 'done9'],
        tells: '÷2門砍掉一半人，剩下的全是菁英射手。', say: '菁英小隊，最後一搏！' },
      { text: '🔫集中火力射擊', mood: 'anger', act: 'shoot', gives: { people: -10, fire: 3 }, sets: 'done9',
        tells: '全隊火力全開，硬是殺出重圍。', say: '最後一波，給我倒下！' },
    ] },
    { ask: '終點前出現巨型敵人，強度60！火力夠強才能射倒，人多可以衝鋒。', choices: [
      { text: '🔫全力射擊巨敵', mood: 'anger', act: 'boss', when: { fire: 6 }, gives: { people: -6 }, sets: 'bossDown',
        tells: '強大的火力把巨型敵人射倒，跑道盡頭出現勝利的光。', say: '倒下了！我們贏了！' },
      { text: '🔫全力射擊巨敵', mood: 'anger', act: 'boss', unless: { fire: 6 }, gives: { people: -18 }, sets: 'bossDown',
        tells: '火力不足，付出慘重代價才射倒巨型敵人。', say: '好險……差一點就全滅了。' },
      { text: '🏃全軍衝鋒', mood: 'surprise', act: 'boss', when: { people: 45 }, gives: { people: -15 }, sets: 'bossDown',
        tells: '大軍衝鋒淹沒巨型敵人，人海戰術大獲全勝。', say: '全軍衝鋒！數量就是力量！' },
      { text: '🏃全軍衝鋒', mood: 'surprise', act: 'boss', unless: { people: 45 }, gives: { people: -25 }, sets: 'bossDown',
        tells: '人數不足還衝鋒，隊伍被打得七零八落，總算過關。', say: '衝過來了……但代價好大。' },
      { text: '🧘戰前瑜伽（人數↑）', mood: 'joy', act: 'yoga-glow', lesson: true, again: true, gives: { people: 12 }, sets: 'yoga',
        tells: 'Luna 在巨敵面前鋪開瑜伽墊，全隊跟著深呼吸，士氣大振。', say: '先呼吸，再戰鬥。這就是瑜伽。', back: { tells: '瑜伽做完，隊伍士氣如虹，巨敵被氣勢嚇退了！', say: '氣勢贏了！全隊前進！', mood: 'joy' } },
    ] },
  ],
  score: { people: 2, fire: 8, yoga: 10 },
  rests: [{ act: 'ready' }],
  acts: {
    ready: act([.6, 'aim'], [2.2, 'aimHigh'], [3.8, 'aim']),
    'yoga-glow': act([.6, 'yogaStretch'], [2.2, 'yogaStretch', { face: -6, on: .02 }], [3.3, 'armsUp', { face: 0, on: 0 }], [4.2, 'joy', { on: .04 }]),
    rush: act([.6, 'runLeanR', { x: .4, face: 18 }], [1.6, 'runLeanL', { x: -.4, face: -18 }], [2.6, 'fistPump', { x: 0, face: 0, on: .05 }], [3.6, 'joy']),
    'run-left': act([.6, 'aim', { face: -10 }], [1.7, 'runLeanL', { x: -.85, face: -22 }], [2.8, 'runLeanL', { x: -.55, face: -10 }], [3.8, 'fistPump', { x: 0, face: 0, on: .05 }]),
    'run-right': act([.6, 'aim', { face: 10 }], [1.7, 'runLeanR', { x: .85, face: 22 }], [2.8, 'runLeanR', { x: .55, face: 10 }], [3.8, 'fistPump', { x: 0, face: 0, on: .05 }]),
    shoot: act([.6, 'aim'], [1.4, 'recoil'], [2.1, 'aimHigh'], [2.8, 'recoil'], [3.6, 'fistPump', { on: .05 }]),
    boss: act([.6, 'aimHigh'], [1.6, 'recoil'], [2.4, 'aim'], [3.2, 'recoil'], [4.2, 'armsUp', { on: .07 }]),
    celebration: act([.6, 'armsUp', { on: .08 }], [2, 'joy', { face: -14, on: .1 }], [3.2, 'fistPump', { face: 14, on: .05 }], [4.6, 'armsUp', { face: 0, on: .07 }]),
    faint: act([.6, 'sad'], [2.2, 'faintFall', { face: 6 }], [3.8, 'faintFall']),
    sad: act([.6, 'sad'], [2.4, 'sad', { face: 6 }], [3.8, 'sad']),
  },
  endings: [
    { title: '💀 全軍覆沒', act: 'faint', now: true, when: { people: { most: 0 } },
      text: '人數歸零。Luna 站在空蕩蕩的跑道上，廣告裡的悲劇結局成真了。再玩一次，先做瑜伽吧。' },
    { title: '👑 數字門女王', act: 'celebration', when: { people: 85 },
      text: '大軍凱旋，人數多到跑道都站不下！Luna 被隊員舉起來，數字門女王誕生。' },
    { title: '🎉 大軍凱旋', act: 'celebration', when: { people: 45 },
      text: '隊伍浩浩蕩蕩衝過終點，敵人全滅。這才是廣告該有的結局！' },
    { title: '🏃 勉強過關', act: 'sad',
      text: '總算衝過終點，但隊伍七零八落。Luna 說，下次先做瑜伽，人數翻倍再來。' },
  ],
  badges: [
    { icon: '🧘', name: '瑜伽翻倍', hint: '觸發：出發前先做瑜伽課', when: 'yogaDouble' },
    { icon: '👥', name: '人多勢眾', hint: '觸發：人數達到 50', when: { people: 50 } },
    { icon: '✖️', name: '翻倍大師', hint: '觸發：通過兩次 ×2 門', when: { doubleGate: 2 } },
    { icon: '➖', name: '逆境求生', hint: '觸發：選減號門並活到第 6 波', when: ['minusGate', { round: 6 }], unless: { people: { most: 0 } } },
    { icon: '🔫', name: '火力全開', hint: '觸發：火力達到 8', when: { fire: 8 } },
    { icon: '👹', name: '巨敵剋星', hint: '觸發：射倒或衝倒巨型敵人', when: 'bossDown' },
    { icon: '💀', name: '全軍覆沒', hint: '觸發：人數歸零（死亡結局）', ending: '💀 全軍覆沒' },
    { icon: '👑', name: '數字門女王', hint: '觸發：達成數字門女王結局（人數85）', ending: '👑 數字門女王' },
  ],
  gaze: 'pose', music: false,
});
