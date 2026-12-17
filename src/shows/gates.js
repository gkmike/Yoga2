// 數字門大作戰, by gkmike: the number-gate runner from the ads, played for real. Luna leads a squad
// that auto-runs down a track and shoots non-stop; the person drags left and right (or uses the
// arrow keys) to steer through gate pairs (+n, −n, ×2, ÷2 — exact maths on the squad count) and
// dodge or gun down red enemies that get stronger the further she gets, ending with a boss.
// Shooting a gate improves it a little at a time, like the ads. A yoga lesson first doubles the squad.
// This is a live show (flow/live-game.js), not a play(): the simulation below is pure and seeded,
// the venue (venues/gates.js) draws it, and the flow owns the fingers and the lesson round-trip.
import { POSES } from '../show-kit/poses.js?v=0.18.7';

export const TRACK = Object.freeze({ half: 1.9, gateX: 1.1, length: 400, start: 10 });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// A small seeded chance, so a run can be replayed in a test exactly.
export const rngOf = seed => { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

/** What a gate does to a squad of n, and how it is written. */
export const gateMath = (gate, n) => gate.op === 'mul' ? n * gate.value + (gate.bonus || 0)
  : gate.op === 'div' ? Math.ceil(n / gate.value) : n + gate.value;
export const gateLabel = gate => gate.op === 'mul' ? `×${gate.value}${gate.bonus ? `+${gate.bonus}` : ''}`
  : gate.op === 'div' ? `÷${gate.value}` : gate.value >= 0 ? `+${gate.value}` : `−${-gate.value}`;
export const gateGood = gate => gate.op === 'mul' || (gate.op === 'add' && gate.value > 0);
/** A bullet into a gate: every few hits it gets a little kinder. Returns true when it changed. */
export function improveGate(gate) {
  gate.hits = (gate.hits || 0) + 1;
  if (gate.op === 'div') { if (gate.hits < 18) return false; gate.op = 'add'; gate.value = -5; gate.hits = 0; return true; }
  if (gate.hits < (gate.op === 'mul' ? 16 : 14)) return false;
  gate.hits = 0;
  if (gate.op === 'mul') { if ((gate.bonus || 0) >= 10) return false; gate.bonus = (gate.bonus || 0) + 2; } else { if (gate.value >= 40) return false; gate.value += 1; }
  return true;
}

// Gate pairs down the track: one kind, one cruel, sides shuffled. Later pairs are bigger.
const PAIRS = [
  [{ op: 'add', value: 10 }, { op: 'add', value: -8 }],
  [{ op: 'add', value: 12 }, { op: 'div', value: 2 }],
  [{ op: 'mul', value: 2 }, { op: 'add', value: -10 }],
  [{ op: 'add', value: 15 }, { op: 'add', value: -12 }],
  [{ op: 'mul', value: 2 }, { op: 'add', value: 5 }],
  [{ op: 'add', value: 20 }, { op: 'add', value: -15 }],
];
/** How strong the enemies are at a distance: more of them, tougher, faster, bigger. */
export const enemyAt = dist => {
  const wave = Math.floor(dist / 55);
  return { wave, count: 3 + wave, hp: 3 + wave * 2, speed: .8 + wave * .24, scale: 1 + wave * .09 };
};

/**
 * The run itself. step(dt) moves everything; steering is targetX (where the squad is steered to).
 * Events (gate passed, enemy down, a hit taken…) are left in sim.events for the drawing to use.
 */
export function createGatesSim({ seed = 1, people = TRACK.start } = {}) {
  const rand = rngOf(seed);
  const sim = {
    people, x: 0, targetX: 0, vx: 0, dist: 0, time: 0, state: 'running', // running | won | lost
    bullets: [], enemies: [], gates: [], boss: null, events: [], kills: 0, shots: 0,
    fireAcc: 0, spawnAt: 26, shake: 0, flash: 0, lastGainAt: -9, message: '', messageAt: -9,
  };
  PAIRS.forEach((pair, i) => {
    const flip = rand() < .5, dist = 48 + i * 56;
    pair.forEach((g, j) => { const gate = { ...g, bonus: 0, hits: 0, dist, side: (j === 0) === flip ? -1 : 1, passed: false }; gate.text = gateLabel(gate); gate.kind = gateGood(gate); sim.gates.push(gate); });
  });
  sim.boss = { dist: TRACK.length, x: 0, hp: 260, maxHp: 260, r: 1.7, scale: 2.7, flash: 0, chargeAt: 0, engaged: false };
  const say = text => { sim.message = text; sim.messageAt = sim.time; };
  const hurt = (loss, x) => {
    if (loss <= 0) return;
    sim.people -= loss; sim.shake = Math.min(1, .35 + loss * .05); sim.flash = 1;
    sim.events.push({ type: 'hurt', loss, x });
    say(`💥 損失 ${loss} 人！剩 ${Math.max(0, sim.people)} 人`);
    if (sim.people <= 0) { sim.people = 0; sim.state = 'lost'; sim.events.push({ type: 'lost' }); }
  };
  function spawnGroup() {
    const e = enemyAt(sim.dist), n = e.count + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const hp = e.hp + Math.floor(rand() * 3);
      sim.enemies.push({
        dist: sim.dist + 34 + rand() * 7, x: (rand() * 2 - 1) * 1.7, hp, maxHp: hp,
        speed: e.speed * (.85 + rand() * .4), scale: e.scale * (.92 + rand() * .2),
        r: .42 * e.scale, flash: 0, wob: rand() * 6.28,
      });
    }
  }
  sim.step = dt => {
    if (sim.state !== 'running' || !(dt > 0)) return sim;
    dt = Math.min(dt, .05); sim.time += dt;
    sim.shake = Math.max(0, sim.shake - dt * 2.2); sim.flash = Math.max(0, sim.flash - dt * 2.6);
    // Steering: smooth, clamped to the track.
    sim.targetX = clamp(sim.targetX, -TRACK.half, TRACK.half);
    const want = clamp((sim.targetX - sim.x) * 7, -7.5, 7.5);
    sim.vx += (want - sim.vx) * Math.min(1, dt * 11); sim.x = clamp(sim.x + sim.vx * dt, -TRACK.half, TRACK.half);
    // Running forward; the boss holds her at a distance once she reaches it.
    const bossGap = sim.boss.dist - sim.dist;
    sim.boss.engaged = bossGap < 15;
    const speed = sim.boss.engaged ? Math.max(0, bossGap - 13.5) * 1.4 : 7 + Math.min(3, sim.dist / 130);
    sim.dist += speed * dt;
    if (sim.dist >= sim.spawnAt && sim.dist < TRACK.length - 46) { spawnGroup(); sim.spawnAt = sim.dist + 36 + rand() * 12; }
    // Continuous fire: more people, more bullets (capped so a phone can draw them).
    sim.fireAcc += dt * Math.min(24, 5 + sim.people * .25);
    while (sim.fireAcc >= 1) {
      sim.fireAcc -= 1; sim.shots++;
      const off = (rand() * 2 - 1) * Math.min(1.15, .18 + Math.sqrt(sim.people) * .14);
      sim.bullets.push({ dist: sim.dist + .6, x: clamp(sim.x + off, -2.3, 2.3) });
      sim.events.push({ type: 'muzzle', x: sim.x + off });
    }
    // Bullets fly, and hit the first thing in their way: an enemy, a gate, the boss.
    for (const b of sim.bullets) {
      const was = b.dist; b.dist += 40 * dt; b.dead = b.dist > sim.dist + 42;
      if (b.dead) continue;
      const foe = sim.enemies.find(e => e.hp > 0 && Math.abs(e.dist - b.dist) < .65 && Math.abs(e.x - b.x) < e.r + .12);
      if (foe) {
        b.dead = true; foe.hp -= 1; foe.flash = 1;
        sim.events.push({ type: foe.hp <= 0 ? 'boom' : 'spark', x: foe.x, dist: foe.dist, big: foe.hp <= 0 });
        if (foe.hp <= 0) sim.kills++;
        continue;
      }
      const gate = sim.gates.find(g => !g.passed && was < g.dist && b.dist >= g.dist && Math.abs(b.x - g.side * TRACK.gateX) < 1.05);
      if (gate) {
        b.dead = true;
        if (improveGate(gate)) { gate.text = gateLabel(gate); gate.kind = gateGood(gate); sim.events.push({ type: 'gateUp', x: gate.side * TRACK.gateX, dist: gate.dist, label: gateLabel(gate) }); }
        else sim.events.push({ type: 'spark', x: b.x, dist: gate.dist });
        continue;
      }
      const boss = sim.boss;
      if (boss.hp > 0 && Math.abs(boss.dist - b.dist) < 1 && Math.abs(boss.x - b.x) < boss.r) {
        b.dead = true; boss.hp -= 1; boss.flash = 1;
        sim.events.push({ type: boss.hp <= 0 ? 'boom' : 'spark', x: b.x, dist: boss.dist, big: boss.hp <= 0 || sim.shots % 9 === 0 });
        if (boss.hp <= 0) { sim.state = 'won'; sim.shake = .7; sim.events.push({ type: 'won' }); say('🎉 巨型敵人倒下了！'); }
      }
    }
    sim.bullets = sim.bullets.filter(b => !b.dead);
    // Gates: the side she is on when she crosses is the gate she takes.
    for (const gate of sim.gates) {
      if (gate.passed || sim.dist < gate.dist) continue;
      gate.passed = true;
      if ((sim.x < 0 ? -1 : 1) !== gate.side) continue;
      const before = sim.people;
      sim.people = clamp(gateMath(gate, before), 0, 999);
      const delta = sim.people - before;
      if (delta > 0) sim.lastGainAt = sim.time;
      sim.events.push({ type: 'gate', x: gate.side * TRACK.gateX, dist: gate.dist, label: gateLabel(gate), delta, good: delta >= 0 });
      say(delta >= 0 ? `✨ ${gateLabel(gate)}！人數 ${before} → ${sim.people}` : `💔 ${gateLabel(gate)}！人數 ${before} → ${sim.people}`);
      if (sim.people <= 0) { sim.state = 'lost'; sim.events.push({ type: 'lost' }); }
    }
    // Enemies run at her; contact costs people, dodging past them costs nothing.
    for (const e of sim.enemies) {
      if (e.hp <= 0) continue;
      e.dist -= e.speed * dt; e.flash = Math.max(0, e.flash - dt * 7);
      if (e.dist <= sim.dist + .45 && Math.abs(e.x - sim.x) < 1.05) {
        const loss = clamp(Math.round(e.maxHp / 2.4), 1, 10);
        e.hp = 0; sim.events.push({ type: 'boom', x: e.x, dist: e.dist, big: true });
        hurt(loss, e.x);
      }
    }
    sim.enemies = sim.enemies.filter(e => e.hp > 0 && e.dist > sim.dist - 3);
    // The boss strafes, and now and then charges: be somewhere else, or pay.
    const boss = sim.boss;
    if (boss.hp > 0 && boss.engaged) {
      boss.flash = Math.max(0, boss.flash - dt * 7);
      boss.x = Math.sin(sim.time * .55) * 1.25;
      if (sim.time > boss.chargeAt + 5) {
        boss.chargeAt = sim.time;
        sim.events.push({ type: 'charge', x: boss.x, dist: boss.dist });
        if (Math.abs(boss.x - sim.x) < 1.5) hurt(14, boss.x); else say('💨 躲開了巨敵的衝撞！');
      }
    }
    return sim;
  };
  /** The Tour (and a test) plays by itself: steer for the kinder gate, then at the boss. */
  sim.auto = () => {
    const next = sim.gates.filter(g => !g.passed && g.dist > sim.dist).sort((a, b) => a.dist - b.dist);
    if (next.length && next[0].dist - sim.dist < 34) {
      const pair = next.filter(g => g.dist === next[0].dist);
      const best = pair.sort((a, b) => gateMath(b, sim.people) - gateMath(a, sim.people))[0];
      sim.targetX = best.side * TRACK.gateX;
    } else if (sim.boss.engaged) sim.targetX = clamp(sim.boss.x, -TRACK.half, TRACK.half);
    else {
      const foe = sim.enemies.filter(e => e.dist - sim.dist > 0 && e.dist - sim.dist < 7 && Math.abs(e.x - sim.x) < .9)[0];
      if (foe) sim.targetX = clamp(sim.x + (sim.x < foe.x ? -1.3 : 1.3), -TRACK.half, TRACK.half);
    }
    return sim;
  };
  return sim;
}

/**
 * One play of it, as flow/live-game.js drives it: ready (choose yoga or go) → running → won/lost.
 * lesson(): go to the mat now; backFromLesson() follows, and the squad is doubled.
 */
export function createGatesGame({ lesson = () => {}, seed = 1, tour = false } = {}) {
  let sim = createGatesSim({ seed }), phase = 'ready', taught = false, speed = tour ? 2.2 : 1, endedAt = null, clock = 0;
  const start = people => { sim = createGatesSim({ seed, people }); phase = 'running'; endedAt = null; };
  if (tour) start(TRACK.start);
  const game = {
    get sim() { return sim; }, get phase() { return phase; }, get taught() { return taught; },
    get ended() { return phase === 'won' || phase === 'lost'; },
    /** Seconds since it ended (the Tour walks on by itself after a moment). */
    get endedFor() { return endedAt == null ? null : clock - endedAt; },
    choose(i) {
      if (phase !== 'ready') return false;
      if (i === 0 && !taught) { phase = 'lesson'; lesson(); return true; }
      start(TRACK.start); return true;
    },
    backFromLesson() { taught = true; start(TRACK.start * 2); sim.message = '🧘 瑜伽做完，人數翻倍！20 人出發！'; sim.messageAt = 0; },
    drag(dx, width) { if (phase === 'running' && width > 0) sim.targetX = clamp(sim.targetX + dx / width * 6.4, -TRACK.half, TRACK.half); },
    key(dir) { if (phase === 'running') sim.targetX = clamp(sim.targetX + dir * .55, -TRACK.half, TRACK.half); },
    hurry() { speed = speed > 1 ? 1 : 2; return speed; },
    step(dt) {
      clock += dt;
      if (phase !== 'running') return;
      if (tour) sim.auto();
      // In small steps, so a sped-up run still hits what it shoots at.
      let left = dt * speed;
      while (left > 0 && sim.state === 'running') { const h = Math.min(left, 1 / 60); sim.step(h); left -= h; }
      if (sim.state !== 'running' && endedAt == null) { phase = sim.state; endedAt = clock; }
    },
    view() {
      const meters = [
        { id: 'people', name: '人數', value: sim.people, max: 300 },
        { id: 'progress', name: '進度', value: Math.min(TRACK.length, Math.round(sim.dist)), max: TRACK.length },
        { id: 'boss', name: '巨敵', value: Math.max(0, sim.boss.hp), max: sim.boss.maxHp },
      ];
      if (phase === 'ready') return { acting: false, ended: false, step: 0, steps: 1, meters, badges: [],
        ask: '廣告裡的數字門跑道！左右滑動移動，自動射擊，穿門增減人數。先做瑜伽，人數翻倍！',
        options: [
          { index: 0, text: '🧘 先做瑜伽（人數×2）', lesson: true },
          { index: 1, text: '🏃 直接開始（10 人）' },
        ] };
      if (phase === 'lesson') return { acting: true, meters, badges: [] };
      if (game.ended) {
        const won = phase === 'won';
        return { acting: false, ended: true, meters, badges: [], seen: won ? 1 : 0, of: 2,
          title: won ? (sim.people >= 60 ? '👑 數字門女王' : '🎉 大軍凱旋') : '💀 全軍覆沒',
          ask: won ? `巨型敵人倒下，${sim.people} 人衝過終點，擊倒 ${sim.kills} 個敵人！`
            : `人數歸零，在 ${Math.round(sim.dist)} 公尺處全軍覆沒。再玩一次，先做瑜伽吧。`,
          points: sim.people * 2 + sim.kills * 5 + Math.round(sim.dist / 4), options: [] };
      }
      return { acting: false, ended: false, step: Math.min(7, 1 + Math.floor(sim.dist / 56)), steps: 7, meters, badges: [],
        ask: `👥 ${sim.people} 人 · 🏃 ${Math.round(sim.dist)}m${sim.boss.engaged ? ` · 👹 巨敵 HP ${Math.max(0, sim.boss.hp)}` : ''} · 左右滑動移動`,
        options: [] };
    },
  };
  return game;
}

// Her poses for the run: legs cycling, both arms aiming down the track.
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], L = 'Left', R = 'Right';
const arm = (s, up, fwd, bend, twist = 46) => {
  const g = s === L ? 1 : -1, a = Math.min(60, twist);
  return { [s + 'Arm']: [[X, -a], [Z, g * up], [Y, -g * fwd]], [s + 'ForeArm']: [[X, -(twist - a) * .6], [Y, -g * bend]], [s + 'Hand']: [[X, -(twist - a) * .4]] };
};
const leg = (s, fwd, knee, out = 5) => {
  const g = s === L ? 1 : -1;
  return { [s + 'UpLeg']: [[X, -fwd], [Z, g * out]], [s + 'Leg']: [[X, knee]], [s + 'Foot']: [[X, Math.max(-35, Math.min(35, fwd - knee))]] };
};
const AIM = { ...arm(L, -14, 74, 22), ...arm(R, -26, 64, 54), Spine: [[Y, 9], [X, 6]] };
const poses = {
  runA: { ...AIM, ...leg(L, 46, 62), ...leg(R, -26, 34) },
  runB: { ...AIM, ...leg(R, 46, 62), ...leg(L, -26, 34) },
  aim: { ...AIM, ...leg(L, 6, 8), ...leg(R, -8, 14) },
  cheer: { ...leg(L, 4, 6, 14), ...leg(R, 4, 6, 14), ...arm(L, 86, 12, 18), ...arm(R, 86, 12, 18), Spine: [[X, -6]] },
  sad: { ...leg(L, 2, 4), ...leg(R, 7, 14), ...arm(L, -54, 20, 66, 62), ...arm(R, -54, 20, 60, 62), Spine: [[X, 14]], Spine1: [[X, 9]] },
};

// The controller the flow made for this play (live-game.js); the show draws the same one.
let current = null;
export const gatesLive = {
  create(options) { current = createGatesGame(options); return current; },
  get current() { return current; },
};

export default {
  id: 'gates', venue: 'gates', name: '數字門大作戰', interactive: true, live: gatesLive,
  seconds: 30, assets: Object.freeze({}), music: null, says: Object.freeze([]),
  async build({ rig }) {
    const Q = rig.compile({ ...POSES, ...poses });
    let last = null, camX = 0;
    return {
      live: true,
      frame(second, aspect) {
        const game = current || gatesLive.create({});
        const dt = last == null ? 0 : clamp(second - last, 0, .05); last = second;
        game.step(dt);
        const sim = game.sim, running = game.phase === 'running', t = sim.time;
        // Her body: running at the squad's head, cheering or slumped at the ends, aiming while ready.
        let a = 'aim', b = 'aim', u = 0, yaw = 0, bob = 0;
        if (running) {
          const cyc = t * 2.6, k = Math.floor(cyc) % 2;
          a = k ? 'runA' : 'runB'; b = k ? 'runB' : 'runA'; u = cyc % 1; yaw = 180 - sim.vx * 4;
          bob = Math.abs(Math.sin(cyc * Math.PI)) * .07;
        }
        if (game.phase === 'won') { a = b = 'cheer'; yaw = 0; bob = Math.abs(Math.sin(second * 5)) * .12; }
        if (game.phase === 'lost') { a = b = 'sad'; yaw = 12; }
        if (game.phase === 'ready') { a = b = 'aim'; yaw = Math.sin(second * .8) * 10; }
        rig.stand(Q, a, b, u, sim.x, .55, yaw); rig.lift(bob);
        // The camera: behind and above the squad, following her sideways, shaking on big hits.
        camX += (sim.x - camX) * Math.min(1, dt * 5 + .02);
        const sh = sim.shake * .09, sx = Math.sin(second * 61) * sh, sy = Math.cos(second * 53) * sh;
        const camera = running
          ? { pos: [camX * .55 + sx, 4.5 + sy, 7.8], look: [camX * .85, 1.05, -7], fov: aspect < 1 ? 58 : 46 }
          : { pos: [sim.x * .4, 2.1, 5.6], look: [sim.x * .7, 1.05, -1.6], fov: aspect < 1 ? 54 : 44 };
        const fresh = t - sim.messageAt < 2.6 ? sim.message : '';
        const banner = running ? `👥 ${sim.people} 人` : game.phase === 'won' ? '🎉 勝利！' : game.phase === 'lost' ? '💀 全軍覆沒' : '數字門大作戰';
        const caption = fresh || (running ? (sim.boss.engaged ? `👹 巨敵 HP ${Math.max(0, sim.boss.hp)}，躲開衝撞！` : '左右滑動，選好門！射門可以把門打好一點') : '先做瑜伽人數翻倍，或直接開始');
        return { camera, caption, banner, venue: { t: second, has: () => false, meter: () => 0, sim, phase: game.phase } };
      },
      dispose() {},
    };
  },
};
