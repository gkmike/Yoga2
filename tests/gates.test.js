// 數字門大作戰 (gkmike): the number-gate runner — yoga first doubles the squad, gates grow or shrink
// it, enemies get stronger, and running out of people ends it at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import gates from '../src/shows/gates.js';
import { begin, choose, choicesOf, badgesOf } from '../src/show-kit/play-rules.js';

const game = gates.play;
const pick = (state, text) => {
  const found = choicesOf(game, state).find(c => c.choice.text.includes(text) && !c.lacks);
  assert.ok(found, `no choice 「${text}」 in round ${state.round + 1}`);
  return choose(game, state, found.index).state;
};
const playOut = (state, texts) => texts.reduce(pick, state);

test('gates: yoga first doubles the squad, rushing off raises firepower instead', () => {
  const yoga = pick(begin(game), '先做瑜伽');
  assert.equal(yoga.meters.people, 20);
  assert.ok(badgesOf(game, yoga).includes('瑜伽翻倍'));
  const rush = pick(begin(game), '直接出發');
  assert.equal(rush.meters.people, 12); assert.equal(rush.meters.fire, 2);
});

test('gates: the best gates grow a huge squad and the queen ending', () => {
  const end = playOut(begin(game), ['先做瑜伽', '左門 +15', '左門 +20', '左門 ×2', '左門 +25', '右門 +30', '左門 ×2', '左門 +40', '左門 ×2', '全軍衝鋒']);
  assert.ok(end.meters.people >= 85, `people ${end.meters.people}`);
  assert.equal(game.endings[end.ending].title, '👑 數字門女王');
  for (const badge of ['人多勢眾', '翻倍大師', '巨敵剋星', '數字門女王']) assert.ok(badgesOf(game, end).includes(badge), badge);
});

test('gates: minus gates trade people for firepower, and can wipe the squad out', () => {
  const dead = playOut(begin(game), ['直接出發', '右門 −5', '集中火力', '右門 −10']);
  assert.equal(dead.meters.people, 0);
  assert.equal(game.endings[dead.ending].title, '💀 全軍覆沒');
  assert.ok(badgesOf(game, dead).includes('全軍覆沒'));
  const elite = playOut(begin(game), ['先做瑜伽', '左門 +15', '集中火力', '集中火力', '集中火力', '左門 −15']);
  assert.ok(elite.meters.fire >= 8, `fire ${elite.meters.fire}`);
  assert.ok(badgesOf(game, elite).includes('火力全開'));
  assert.ok(badgesOf(game, elite).includes('逆境求生'));
});

test('gates: every ending is reachable and no play soft-locks', () => {
  let seed = 13; const chance = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const met = new Set(), won = new Set();
  for (let i = 0; i < 3000; i++) {
    let s = begin(game), guard = 0;
    while (s.ending == null) {
      assert.ok(++guard <= game.rounds.length, 'a play went past the last round');
      const open = choicesOf(game, s).filter(c => !c.lacks);
      assert.ok(open.length >= 2, `round ${s.round + 1} offers ${open.length} choices`);
      s = choose(game, s, open[chance(open.length)].index).state;
      for (const b of badgesOf(game, s)) won.add(b);
    }
    met.add(game.endings[s.ending].title);
  }
  assert.deepEqual([...met].sort(), game.endings.map(e => e.title).sort());
  assert.ok(won.size >= 6, [...won].join());
});
