// 數字門大作戰 (gkmike): a real-time runner — drag left/right, shoot non-stop, gates do exact
// maths on the squad, enemies get stronger, a boss ends it, yoga first doubles the squad.
import test from 'node:test';
import assert from 'node:assert/strict';
import gates, { createGatesSim, createGatesGame, gateMath, gateLabel, improveGate, enemyAt, TRACK } from '../src/shows/gates.js';
import { createLiveGame } from '../src/flow/live-game.js';
import { onLiveInput } from '../src/devices/touch/live-input.js';

const run = (game, seconds, steer) => {
  for (let t = 0; t < seconds && game.phase === 'running'; t += 1 / 60) { steer?.(game); game.step(1 / 60); }
  return game;
};

test('gates: gate maths is exact, including ×2 and ÷2 rounding up', () => {
  assert.equal(gateMath({ op: 'add', value: 15 }, 10), 25);
  assert.equal(gateMath({ op: 'add', value: -8 }, 10), 2);
  assert.equal(gateMath({ op: 'mul', value: 2 }, 13), 26);
  assert.equal(gateMath({ op: 'div', value: 2 }, 13), 7);
  assert.equal(gateLabel({ op: 'add', value: -8 }), '−8');
  assert.equal(gateLabel({ op: 'mul', value: 2, bonus: 4 }), '×2+4');
});

test('gates: shooting a gate improves it a little at a time', () => {
  const minus = { op: 'add', value: -8, hits: 0 };
  for (let i = 0; i < 14; i++) improveGate(minus);
  assert.equal(minus.value, -7);
  const div = { op: 'div', value: 2, hits: 0 };
  for (let i = 0; i < 18; i++) improveGate(div);
  assert.deepEqual([div.op, div.value], ['add', -5]);
  const mul = { op: 'mul', value: 2, bonus: 0, hits: 0 };
  for (let i = 0; i < 16; i++) improveGate(mul);
  assert.equal(gateMath(mul, 10), 22);
});

test('gates: yoga first doubles the squad through the real lesson round-trip', () => {
  let lessons = 0;
  const game = createGatesGame({ seed: 5, lesson: () => lessons++ });
  assert.equal(game.view().options[0].lesson, true);
  assert.ok(game.choose(0));
  assert.equal(lessons, 1); assert.equal(game.phase, 'lesson');
  game.backFromLesson();
  assert.equal(game.phase, 'running'); assert.equal(game.sim.people, 20); assert.ok(game.taught);
  const direct = createGatesGame({ seed: 5 });
  direct.choose(1);
  assert.equal(direct.sim.people, 10);
});

test('gates: dragging steers and clamps to the track; keys nudge', () => {
  const game = createGatesGame({ seed: 5 }); game.choose(1);
  game.drag(10000, 400); assert.equal(game.sim.targetX, TRACK.half);
  game.drag(-10000, 400); assert.equal(game.sim.targetX, -TRACK.half);
  game.key(1); assert.ok(game.sim.targetX > -TRACK.half);
  run(game, 2);
  assert.ok(Math.abs(game.sim.x) <= TRACK.half);
});

test('gates: the squad shoots non-stop and bullets kill enemies', () => {
  const sim = createGatesSim({ seed: 9, people: 30 });
  sim.enemies.push({ dist: 12, x: 0, hp: 3, maxHp: 3, speed: 0, scale: 1, r: .5, flash: 0, wob: 0 });
  for (let t = 0; t < 4 && sim.kills === 0; t += 1 / 60) sim.step(1 / 60);
  assert.ok(sim.shots > 5, `shots ${sim.shots}`);
  assert.equal(sim.kills, 1);
});

test('gates: enemies get stronger with distance, and contact costs people', () => {
  const early = enemyAt(10), late = enemyAt(320);
  assert.ok(late.count > early.count && late.hp > early.hp && late.speed > early.speed && late.scale > early.scale);
  const sim = createGatesSim({ seed: 9, people: 20 });
  sim.enemies.push({ dist: .4, x: 0, hp: 24, maxHp: 24, speed: 0, scale: 1.4, r: .6, flash: 0, wob: 0 });
  sim.step(1 / 60);
  assert.ok(sim.people < 20, `people ${sim.people}`);
  assert.ok(sim.events.some(e => e.type === 'hurt'));
});

test('gates: passing a gate applies it exactly; running out of people loses', () => {
  const sim = createGatesSim({ seed: 9, people: 10 });
  const gate = sim.gates[0];
  sim.dist = gate.dist - .01; sim.x = gate.side * TRACK.gateX; sim.targetX = sim.x;
  const want = gateMath(gate, 10);
  sim.step(1 / 30);
  assert.equal(sim.people, want);
  assert.ok(sim.events.some(e => e.type === 'gate'));
  const dead = createGatesSim({ seed: 9, people: 3 });
  dead.enemies.push({ dist: .4, x: 0, hp: 40, maxHp: 40, speed: 0, scale: 1.6, r: .7, flash: 0, wob: 0 });
  dead.step(1 / 60);
  assert.equal(dead.state, 'lost'); assert.equal(dead.people, 0);
});

test('gates: a steered run reaches the boss and wins; standing still loses', () => {
  for (const seed of [1, 2, 3, 4]) {
    const game = createGatesGame({ seed }); game.choose(1);
    run(game, 180, g => g.sim.auto());
    assert.equal(game.phase, 'won', `seed ${seed}: ${game.phase} at ${Math.round(game.sim.dist)}m with ${game.sim.people}`);
    assert.ok(game.view().ended);
  }
  const idle = createGatesGame({ seed: 1 }); idle.choose(1);
  run(idle, 180);
  assert.equal(idle.phase, 'lost');
});

test('gates: the show is a live show, and the Tour plays and ends by itself', () => {
  assert.equal(gates.interactive, true);
  assert.ok(gates.live?.create);
  let ended = 0;
  const live = createLiveGame({ document: null, ended: () => ended++, seed: () => 2 });
  live.start(gates, 'gates', { tour: true });
  assert.ok(live.on);
  assert.equal(live.view.options.length, 0, 'the Tour does not wait for a choice');
  const game = gates.live.current;
  run(game, 180);
  assert.ok(game.ended);
  game.step(2); // endedFor only counts while running steps happen after the end
  live.step();
  assert.equal(ended, 1);
  live.stop(); assert.equal(live.on, false);
});

test('gates: live input drags and keys, ignores buttons, and removes itself', () => {
  const listeners = new Map();
  const doc = {
    documentElement: { clientWidth: 400 },
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: type => listeners.delete(type),
  };
  const seen = [];
  const off = onLiveInput(doc, { drag: dx => seen.push(['drag', dx]), key: d => seen.push(['key', d]) });
  listeners.get('pointerdown')({ pointerId: 1, clientX: 100, target: {} });
  listeners.get('pointermove')({ pointerId: 1, clientX: 140 });
  listeners.get('pointerup')({ pointerId: 1 });
  listeners.get('pointerdown')({ pointerId: 2, clientX: 0, target: { closest: () => ({}) } });
  listeners.get('pointermove')({ pointerId: 2, clientX: 90 });
  listeners.get('keydown')({ key: 'ArrowRight' });
  assert.deepEqual(seen, [['drag', 40], ['key', 1]]);
  off();
  assert.equal(listeners.size, 0);
});
