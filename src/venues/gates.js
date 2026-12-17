// 數字門大作戰's venue, by gkmike: a runner track. Luna leads a blue squad (as many figures as the
// people meter, capped) towards a pair of number gates; red enemies wait beyond, bigger every wave.
// The show (shows/gates.js) says what has happened: doneN flags move the gates to the next wave's
// numbers, the act says which way she runs and whether the squad is shooting.
import { place } from '../show-kit/place.js?v=0.18.7';

// The gate numbers of each wave, left and right (the same numbers the choices name).
const GATES = [['+15', '−5'], ['+20', '+5'], ['×2', '−10'], ['+25', '÷2'], ['−15', '+30'], ['×2', '+10'], ['+40', '−20'], ['×2', '÷2']];

export default {
  id: 'gates', name: '數字門大作戰',
  async build({ THREE, quality }) {
    const p = place({ THREE, quality, name: 'gates' });
    p.air(0xcfe6ff, 0x7d9b6a, .95); p.sun(0xfff1dc, 1.9, [4, 8, 5], 9);
    // The track: grass, a blue runway with lane lines running away from the camera.
    p.floor(0x7fb069, [16, 22]);
    p.box(0x4a6fa5, [4.4, .04, 18], [0, .02, -4], { shadow: false });
    for (const x of [-1.45, 0, 1.45]) for (let i = 0; i < 9; i++) p.box(0xffffff, [.09, .05, .8], [x, .045, 3.4 - i * 1.7], { shadow: false });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { // trees and cones along the sides
      p.post(0x6e5236, .09, .7, [s * 3.4, .35, 2.6 - i * 3.2]); p.cone(0x3e7d4e, .55, 1.5, [s * 3.4, 1.4, 2.6 - i * 3.2]);
      p.cone(0xe87a3e, .16, .42, [s * 2.35, .21, 1.8 - i * 3.2]);
    }
    // The two gates: posts, a translucent panel, and a big number board for every wave (one pair shown).
    const boards = [];
    for (const [side, x, c, ink] of [['L', -1.1, 0x2e7fe8, '#2e7fe8'], ['R', 1.1, 0xe84a4a, '#e84a4a']]) {
      for (const s of [-1, 1]) p.post(c, .07, 2.7, [x + s * .95, 1.35, -3.4]);
      p.box(c, [2.05, .16, .16], [x, 2.75, -3.4]);
      const panel = p.box(c, [1.85, 2.55, .03], [x, 1.32, -3.42], { transparent: true, opacity: .3, emissive: c, emissiveIntensity: .25, shadow: false });
      GATES.forEach((pair, i) => {
        const board = p.sign(pair[side === 'L' ? 0 : 1], [1.5, .85], [x, 2.05, -3.36], { color: '#ffffff', ink, glow: true });
        boards.push({ board, wave: i, side }); board.visible = i === 0;
      });
      boards.push({ board: panel, wave: -1, side });
    }
    // A figure: capsule body, head, a little gun pointing down the track.
    const figure = (c, s = 1) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.17 * s, .5 * s, 3, 10), p.paint(c)); body.position.y = .58 * s; body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(.15 * s, 12, 9), p.paint(0xf2c9a0)); head.position.y = 1.14 * s; head.castShadow = true;
      const gun = new THREE.Mesh(new THREE.BoxGeometry(.07, .07, .5 * s), p.paint(0x333a42)); gun.position.set(.2 * s, .78 * s, -.3 * s);
      g.add(body, head, gun); p.group.add(g); return g;
    };
    const squad = Array.from({ length: 24 }, (_, i) => {
      const g = figure(i % 5 ? 0x2e7fe8 : 0x5aa2f0);
      g.userData.home = [(i % 6 - 2.5) * .52, .75 + Math.floor(i / 6) * .62]; return g;
    });
    const enemies = Array.from({ length: 12 }, (_, i) => {
      const g = figure(0xe84a4a, 1.15); g.rotation.y = Math.PI;
      g.userData.home = [(i % 4 - 1.5) * .85, -5.1 - Math.floor(i / 4) * .8]; return g;
    });
    const boss = figure(0xb52e3e, 2.6); boss.rotation.y = Math.PI; boss.position.set(0, 0, -6.4); boss.visible = false;
    // Tracers: little glowing streaks flying down the track while the squad shoots.
    const bullets = Array.from({ length: p.low ? 10 : 22 }, (_, i) =>
      p.box(0xffe27a, [.035, .035, .55], [0, -5, 0], { emissive: 0xffc93e, emissiveIntensity: 1.6, shadow: false }));
    const waveOf = has => { let w = 0; for (let i = 2; i <= 9; i++) if (has(`done${i}`)) w = i - 1; return Math.min(w, 8); };
    return p.done({
      sky: 0x9fd0f5, fog: [14, 30],
      update(second, now) {
        const wave = waveOf(now.has), people = now.meter('people'), fire = now.meter('fire');
        const act = now.act || '', part = now.part || 0, run = act.startsWith('run') ? (act === 'run-left' ? -1 : 1) : 0;
        const shooting = run !== 0 || act === 'shoot' || act === 'boss';
        const sway = run * Math.sin(Math.min(1, part * 1.15) * Math.PI) * 1.05; // the squad veers to its gate
        for (const b of boards) {
          if (b.wave >= 0) b.board.visible = b.wave === wave;
          else { const chosen = (run < 0 && b.side === 'L') || (run > 0 && b.side === 'R'); b.board.material.opacity = chosen ? .3 + Math.sin(part * Math.PI) * .45 : .3; }
        }
        squad.forEach((g, i) => {
          g.visible = i < Math.min(people, 24);
          const [hx, hz] = g.userData.home;
          g.position.set(hx + sway, Math.abs(Math.sin(second * 7 + i * 1.3)) * .07, hz);
          g.rotation.z = run * -.12 * Math.sin(part * Math.PI);
        });
        const shown = wave >= 8 ? 0 : Math.min(4 + wave, 12), grow = 1 + wave * .09;
        enemies.forEach((g, i) => {
          g.visible = i < shown;
          const [hx, hz] = g.userData.home, fall = shooting ? Math.max(0, Math.min(1, part * 1.6 - i * .07)) : 0;
          g.position.set(hx, 0, hz); g.scale.setScalar(grow);
          g.rotation.x = fall * -Math.PI / 2 * .92; g.position.y = fall * .12;
        });
        boss.visible = wave >= 8;
        if (boss.visible) { const fall = act === 'boss' ? Math.max(0, Math.min(1, part * 1.3 - .25)) : 0; boss.rotation.x = fall * -Math.PI / 2 * .92; boss.position.y = Math.sin(second * 2.2) * .05 + fall * .3; }
        bullets.forEach((b, i) => {
          b.visible = shooting && people > 0;
          if (!b.visible) return;
          const k = (second * 2.6 + i / bullets.length) % 1, from = squad[i % Math.max(1, Math.min(people, 24))];
          b.position.set(from.position.x + .2, .8, from.position.z - .4 - k * (4.6 + fire * .12));
        });
      },
    });
  },
};
