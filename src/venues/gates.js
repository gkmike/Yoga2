// 數字門大作戰's venue, by gkmike: the runner track the live game (shows/gates.js) is played on.
// It only draws what the simulation says: the squad, the gate pairs, the enemies, the boss, and
// every effect (tracers, muzzle flashes, sparks, explosions, floating numbers, confetti).
// Everything is pooled and procedural — no pictures to fetch, and a phone can draw it.
import { place } from '../show-kit/place.js?v=0.18.7';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default {
  id: 'gates', name: '數字門大作戰',
  async build({ THREE, quality }) {
    const p = place({ THREE, quality, name: 'gates' });
    const low = p.low;
    p.air(0xbfe3ff, 0x6f9a5e, 1.05); p.sun(0xfff1dc, 2, [5, 9, 6], 11);
    const muzzleLight = p.lamp(0xffc93e, 0, [0, 1, 0], 6);

    // Sky: a gradient backdrop with a sun glow, mountains and drifting clouds.
    const skyCanvas = document.createElement('canvas'); skyCanvas.width = 64; skyCanvas.height = 256;
    const sg = skyCanvas.getContext('2d'), grad = sg.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#3d8fd1'); grad.addColorStop(.55, '#8ec9ee'); grad.addColorStop(1, '#dff3ff');
    sg.fillStyle = grad; sg.fillRect(0, 0, 64, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas); skyTex.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 34), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }));
    sky.position.set(0, 11, -46); p.group.add(sky);
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,230,160,.75)'); r.addColorStop(1, 'rgba(255,220,120,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, fog: false, depthWrite: false }));
    sunSprite.scale.setScalar(13); sunSprite.position.set(-13, 12.5, -44); p.group.add(sunSprite);
    for (let i = 0; i < 7; i++) p.cone(i % 2 ? 0x5b8a72 : 0x4a7a63, 4.5 + (i % 3) * 1.6, 6 + (i % 3) * 2.2, [-24 + i * 8, 2.6, -40], { shadow: false });
    const clouds = [];
    for (let i = 0; i < (low ? 5 : 9); i++) {
      const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: .55, fog: false, depthWrite: false }));
      c.scale.set(7 + i % 4 * 2, 2.2, 1); c.position.set(-22 + i * 5.5, 9 + (i % 3) * 2.4, -42);
      p.group.add(c); clouds.push(c);
    }

    // Ground and track: grass, a blue runway, scrolling lane dashes and glowing edge lights.
    p.floor(0x74b45e, [70, 90]);
    const track = p.box(0x3f66a8, [4.7, .05, 70], [0, .025, -24], { shadow: false });
    track.material = new THREE.MeshStandardMaterial({ color: 0x3f66a8, roughness: .55 });
    for (const s of [-1, 1]) p.box(0xffd34d, [.12, .07, 70], [s * 2.32, .04, -24], { emissive: 0xffb52e, emissiveIntensity: .8, shadow: false });
    const dashCount = low ? 26 : 40;
    const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .02, .85),
      new THREE.MeshBasicMaterial({ color: 0xeaf4ff }), dashCount * 3);
    dashes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); p.group.add(dashes);
    const lightCount = low ? 18 : 28;
    const edgeLights = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe27a }), lightCount * 2);
    edgeLights.instanceMatrix.setUsage(THREE.DynamicDrawUsage); p.group.add(edgeLights);
    const treeCount = low ? 14 : 22;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .12, .8, 7), p.paint(0x6e5236), treeCount * 2);
    const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(.62, 1.7, 9), p.paint(0x2f7d4e), treeCount * 2);
    trunks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); crowns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    p.group.add(trunks, crowns);
    const dummy = new THREE.Object3D();

    // A figure: capsule body, head, swinging legs, a gun. Squad blue, enemies red.
    const figure = (body, skin = 0xf2c9a0) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: body, roughness: .6, emissive: body, emissiveIntensity: .08 });
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .46, 3, 10), mat);
      torso.position.y = .62; torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 12, 9), p.paint(skin));
      head.position.y = 1.16; head.castShadow = true;
      const gun = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, .52), p.paint(0x2c333c));
      gun.position.set(.2, .82, -.32);
      const legs = [-1, 1].map(s => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(.11, .46, .11), p.paint(0x2c3e63));
        leg.geometry.translate(0, -.2, 0); leg.position.set(s * .1, .42, 0); g.add(leg); return leg;
      });
      g.add(torso, head, gun); g.userData = { mat, legs, gun };
      p.group.add(g); return g;
    };
    const squad = Array.from({ length: 30 }, (_, i) => {
      const g = figure(i % 5 ? 0x2e7fe8 : 0x63b3ff);
      const row = Math.floor(i / 6), col = i % 6;
      g.userData.home = [(col - 2.5) * .5 + (row % 2) * .18, 1.05 + row * .58];
      return g;
    });
    const enemies = Array.from({ length: low ? 22 : 34 }, () => {
      const g = figure(0xe84a4a);
      g.rotation.y = Math.PI;
      const barBg = new THREE.Mesh(new THREE.PlaneGeometry(.62, .09), new THREE.MeshBasicMaterial({ color: 0x40131a, transparent: true, opacity: .8 }));
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(.58, .06), new THREE.MeshBasicMaterial({ color: 0xff5a5a }));
      barBg.position.y = 1.52; bar.position.set(0, 1.52, .012); g.add(barBg, bar);
      g.userData.bar = bar; g.visible = false; return g;
    });
    const boss = figure(0xb52e3e);
    boss.rotation.y = Math.PI;
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(.09, .4, 6), p.paint(0xffd34d, { emissive: 0xffb52e, emissiveIntensity: .5 }));
      spike.position.set((i - 2) * .14, 1.42, 0); boss.add(spike);
    }
    const bossBarBg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .2), new THREE.MeshBasicMaterial({ color: 0x40131a, transparent: true, opacity: .85 }));
    const bossBar = new THREE.Mesh(new THREE.PlaneGeometry(2.5, .14), new THREE.MeshBasicMaterial({ color: 0xff3b57 }));
    bossBarBg.position.y = 1.78; bossBar.position.set(0, 1.78, .012); boss.add(bossBarBg, bossBar);
    boss.visible = false;

    // Gate pairs (three on screen at once): glowing frame, translucent panel, big number board.
    const gatePool = Array.from({ length: 6 }, () => {
      const g = new THREE.Group();
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x2e7fe8, emissive: 0x2e7fe8, emissiveIntensity: 1.1, roughness: .4 });
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x2e7fe8, transparent: true, opacity: .26, emissive: 0x2e7fe8, emissiveIntensity: .55, side: THREE.DoubleSide, depthWrite: false });
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.9, 10), frameMat);
        post.position.set(s * 1.02, 1.45, 0); g.add(post);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, .17, .17), frameMat); top.position.y = 2.92; g.add(top);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.8), panelMat); panel.position.y = 1.42; g.add(panel);
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.72, .86),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      board.position.set(0, 2.1, .06); g.add(board);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x66bbff, transparent: true, opacity: .5, depthWrite: false }));
      halo.scale.set(3.4, 3.4, 1); halo.position.y = 1.5; g.add(halo);
      g.visible = false; p.group.add(g);
      return { g, frameMat, panelMat, halo, canvas: c, tex, text: '', good: null };
    });
    const drawGate = (slot, gate) => {
      if (slot.text === gate.text && slot.good === gate.kind) return;
      slot.text = gate.text; slot.good = gate.kind;
      const col = gate.kind ? '#1f9dff' : '#ff4757';
      slot.frameMat.color.set(col); slot.frameMat.emissive.set(col);
      slot.panelMat.color.set(col); slot.panelMat.emissive.set(col);
      slot.halo.material.color.set(col);
      const g = slot.canvas.getContext('2d');
      g.clearRect(0, 0, 512, 256);
      g.fillStyle = gate.kind ? 'rgba(10,70,160,.88)' : 'rgba(150,18,36,.88)';
      g.beginPath(); if (g.roundRect) g.roundRect(26, 36, 460, 184, 42); else g.rect(26, 36, 460, 184); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.stroke();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 118px "PingFang TC","Noto Sans TC",sans-serif';
      g.fillText(gate.text, 256, 132);
      slot.tex.needsUpdate = true;
    };

    // Bullets: glowing tracers, one instanced draw.
    const bulletCount = low ? 70 : 120;
    const bullets = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .035, .62),
      new THREE.MeshBasicMaterial({ color: 0xffe98a }), bulletCount);
    bullets.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bullets.frustumCulled = false; p.group.add(bullets);
    // Muzzle flashes: additive sprites at the squad's guns.
    const flashes = Array.from({ length: low ? 10 : 18 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd34d, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.setScalar(.55); p.group.add(s); return { s, life: 0 };
    });
    let flashAt = 0;
    // Particles: one Points pool for sparks, explosions, gate bursts and confetti.
    const pCount = low ? 380 : 700;
    const pPos = new Float32Array(pCount * 3), pCol = new Float32Array(pCount * 3);
    const parts = Array.from({ length: pCount }, () => ({ life: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, grav: 0 }));
    let pAt = 0;
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
    const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .14, vertexColors: true, transparent: true, opacity: .95, depthWrite: false, blending: THREE.AdditiveBlending }));
    points.frustumCulled = false; p.group.add(points);
    const tmpColor = new THREE.Color();
    const burst = (x, y, z, n, color, speed, up = 2.4, grav = 5.5, life = .75) => {
      tmpColor.set(color);
      for (let i = 0; i < n; i++) {
        const at = pAt, q = parts[at]; pAt = (pAt + 1) % pCount;
        const a = Math.random() * 6.283, r = (0.25 + Math.random() * .75) * speed;
        q.life = life * (.55 + Math.random() * .7); q.max = q.life;
        q.x = x; q.y = y; q.z = z;
        q.vx = Math.cos(a) * r; q.vz = Math.sin(a) * r; q.vy = Math.random() * up;
        q.grav = grav;
        const j = at * 3;
        pCol[j] = tmpColor.r; pCol[j + 1] = tmpColor.g; pCol[j + 2] = tmpColor.b;
      }
      pGeo.attributes.color.needsUpdate = true;
    };
    // Floating numbers: a small pool of text sprites that rise and fade.
    const floaters = Array.from({ length: 8 }, () => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 192;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
      s.scale.set(2.5, .94, 1); p.group.add(s);
      return { s, canvas: c, tex, life: 0 };
    });
    let floatAt = 0;
    const floatText = (text, x, y, z, color) => {
      const f = floaters[floatAt]; floatAt = (floatAt + 1) % floaters.length;
      const g = f.canvas.getContext('2d');
      g.clearRect(0, 0, 512, 192);
      g.font = '900 104px "PingFang TC","Noto Sans TC",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 16; g.strokeStyle = 'rgba(10,25,50,.9)'; g.strokeText(text, 256, 98);
      g.fillStyle = color; g.fillText(text, 256, 98);
      f.tex.needsUpdate = true;
      f.s.position.set(x, y, z); f.life = 1.25; f.s.material.opacity = 1;
    };

    let lastT = 0, confettiAt = 0;
    return p.done({
      sky: 0x8ec9ee, fog: [18, 44],
      update(second, now) {
        const sim = now.sim, phase = now.phase || 'ready';
        const dt = clamp(second - lastT, 0, .05); lastT = second;
        const dist = sim ? sim.dist : 0, sx = sim ? sim.x : 0, people = sim ? sim.people : 10;
        const t = sim ? sim.time : second;
        // Scrolling track furniture, wrapped around the squad.
        let di = 0;
        for (const lx of [-1.45, 0, 1.45]) for (let i = 0; i < dashCount; i++) {
          const z = 6 - ((i * 1.8 + dist) % (dashCount * 1.8));
          dummy.position.set(lx, .06, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
          dummy.updateMatrix(); dashes.setMatrixAt(di++, dummy.matrix);
        }
        dashes.instanceMatrix.needsUpdate = true;
        let li = 0;
        for (const s of [-1, 1]) for (let i = 0; i < lightCount; i++) {
          const z = 6 - ((i * 2.6 + dist) % (lightCount * 2.6));
          dummy.position.set(s * 2.32, .22 + Math.sin(second * 6 + i) * .015, z);
          dummy.scale.setScalar(1 + Math.sin(second * 7 + i * 1.7) * .22); dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix(); edgeLights.setMatrixAt(li++, dummy.matrix);
        }
        edgeLights.instanceMatrix.needsUpdate = true;
        let ti = 0;
        for (const s of [-1, 1]) for (let i = 0; i < treeCount; i++) {
          const z = 8 - ((i * 3.4 + dist) % (treeCount * 3.4)), x = s * (3.6 + (i % 3) * .8);
          dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(.85 + (i % 4) * .16);
          dummy.position.set(x, .4, z); dummy.updateMatrix(); trunks.setMatrixAt(ti, dummy.matrix);
          dummy.position.set(x, 1.55, z); dummy.updateMatrix(); crowns.setMatrixAt(ti, dummy.matrix);
          ti++;
        }
        trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true;
        clouds.forEach((c, i) => { c.position.x = -24 + ((i * 5.5 + second * .35) % 50); });

        // Events from the simulation become effects.
        if (sim) for (const e of sim.events.splice(0)) {
          const z = e.dist == null ? .4 : -(e.dist - dist);
          if (e.type === 'muzzle') {
            const f = flashes[flashAt]; flashAt = (flashAt + 1) % flashes.length;
            f.s.position.set(e.x, .86, .35); f.life = .07; f.s.material.opacity = .95;
            muzzleLight.position.set(sx, 1.1, -.4); muzzleLight.intensity = 7;
          } else if (e.type === 'spark') burst(e.x, .9, z, 5, 0xffd34d, 1.6, 1.6, 6, .4);
          else if (e.type === 'boom') { burst(e.x, .8, z, e.big ? 30 : 14, 0xff7a3c, 3.2, 3.4); burst(e.x, .8, z, 12, 0xff4757, 2.2, 2.6); }
          else if (e.type === 'gate') {
            burst(e.x, 1.5, 0, 42, e.good ? 0x3ec6ff : 0xff4757, 3.4, 3.8, 4.5, .95);
            floatText(`${e.label}  ${e.delta >= 0 ? '+' : ''}${e.delta}`, e.x, 2.9, -.6, e.good ? '#7ce7ff' : '#ff8a94');
          } else if (e.type === 'gateUp') { burst(e.x, 1.8, z, 10, 0x7ce7ff, 1.8, 2); floatText(e.label, e.x, 3.1, z, '#aef3ff'); }
          else if (e.type === 'hurt') { burst(e.x, .9, .3, 22, 0xff4757, 2.6, 3); floatText(`−${e.loss}`, sx, 2.5, .2, '#ff8a94'); }
          else if (e.type === 'charge') burst(e.x, 1.2, z, 18, 0xffb52e, 2.4, 2.4);
          else if (e.type === 'won') for (const c of [0xffd34d, 0x3ec6ff, 0xff6b9d, 0x7be495]) burst(sx, 2.2, -2, 36, c, 4.2, 5.2, 4.2, 1.5);
        }
        if (phase === 'won' && second > confettiAt) {
          confettiAt = second + .55;
          burst(sx + (Math.random() * 4 - 2), 3.4, -1.5, 26, [0xffd34d, 0x3ec6ff, 0xff6b9d, 0x7be495][Math.floor(Math.random() * 4)], 2.6, 1.2, 3.4, 1.6);
        }
        // Particles and floaters age.
        parts.forEach((q, i) => {
          if (q.life > 0) {
            q.life -= dt; q.vy -= q.grav * dt;
            q.x += q.vx * dt; q.y = Math.max(.04, q.y + q.vy * dt); q.z += q.vz * dt;
          }
          pPos[i * 3] = q.x; pPos[i * 3 + 1] = q.life > 0 ? q.y : -9; pPos[i * 3 + 2] = q.z;
        });
        pGeo.attributes.position.needsUpdate = true;
        for (const f of flashes) { f.life -= dt; f.s.material.opacity = Math.max(0, f.life / .07) * .95; }
        muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 90);
        for (const f of floaters) if (f.life > 0) {
          f.life -= dt; f.s.position.y += dt * 1.15;
          f.s.material.opacity = clamp(f.life / .45, 0, 1);
        }

        // The squad: as many figures as the count (capped), bobbing, legs swinging, popping in on a gain.
        const shown = clamp(people, 0, 30), gainAge = sim ? t - sim.lastGainAt : 9;
        squad.forEach((g, i) => {
          g.visible = i < shown;
          if (!g.visible) return;
          const [hx, hz] = g.userData.home;
          const run = phase === 'running' ? 1 : .25;
          g.position.set(sx + hx, Math.abs(Math.sin(t * 9 * run + i * 1.31)) * .075 * run, hz);
          g.rotation.z = sim ? clamp(-sim.vx * .028, -.22, .22) : 0;
          const pop = gainAge < .5 ? 1 + Math.sin(clamp(gainAge * 2 - i * .012, 0, 1) * Math.PI) * .3 : 1;
          g.scale.setScalar(pop);
          const swing = Math.sin(t * 9 * run + i * 1.31) * .75 * run;
          g.userData.legs[0].rotation.x = swing; g.userData.legs[1].rotation.x = -swing;
          g.userData.mat.emissiveIntensity = sim && sim.flash > 0 ? .08 + sim.flash * .5 : .08;
        });
        // Enemies and the boss, with hit flash and HP bars.
        const foes = sim ? sim.enemies : [];
        enemies.forEach((g, i) => {
          const e = foes[i];
          g.visible = Boolean(e);
          if (!e) return;
          const z = -(e.dist - dist);
          g.position.set(e.x, Math.abs(Math.sin(t * 8 + e.wob)) * .06, z);
          g.scale.setScalar(e.scale);
          g.rotation.z = Math.sin(t * 6 + e.wob) * .09;
          const swing = Math.sin(t * 8 + e.wob) * .7;
          g.userData.legs[0].rotation.x = swing; g.userData.legs[1].rotation.x = -swing;
          g.userData.mat.emissive.setHex(e.flash > .4 ? 0xffffff : 0xe84a4a);
          g.userData.mat.emissiveIntensity = e.flash > .4 ? .95 : .1;
          const k = clamp(e.hp / e.maxHp, 0, 1);
          g.userData.bar.scale.x = Math.max(.01, k);
          g.userData.bar.position.x = -(1 - k) * .29;
          g.userData.bar.visible = k < 1;
        });
        const b = sim?.boss;
        boss.visible = Boolean(b && b.hp > 0 && b.dist - dist < 42);
        if (boss.visible) {
          boss.position.set(b.x, Math.abs(Math.sin(t * 5.2)) * .09, -(b.dist - dist));
          boss.scale.setScalar(b.scale * (1 + (b.flash > .4 ? .05 : 0)));
          boss.rotation.z = Math.sin(t * 3.4) * .06;
          const swing = Math.sin(t * 5.2) * .55;
          boss.userData.legs[0].rotation.x = swing; boss.userData.legs[1].rotation.x = -swing;
          boss.userData.mat.emissive.setHex(b.flash > .4 ? 0xffffff : 0xb52e3e);
          boss.userData.mat.emissiveIntensity = b.flash > .4 ? .9 : .14;
          const k = clamp(b.hp / b.maxHp, 0, 1);
          bossBar.scale.x = Math.max(.01, k); bossBar.position.x = -(1 - k) * 1.25;
        }
        // Gates ahead, nearest first; the chosen side glows as she nears it.
        const ahead = sim ? sim.gates.filter(g => !g.passed && g.dist - dist > -2 && g.dist - dist < 44) : [];
        gatePool.forEach((slot, i) => {
          const gate = ahead[i];
          slot.g.visible = Boolean(gate);
          if (!gate) return;
          drawGate(slot, gate);
          const z = -(gate.dist - dist);
          slot.g.position.set(gate.side * 1.1, 0, z);
          const near = clamp(1 - Math.abs(z) / 16, 0, 1);
          const chosen = (sx < 0 ? -1 : 1) === gate.side;
          slot.panelMat.opacity = .2 + near * .16 + (chosen ? near * .22 : 0) + Math.sin(second * 5 + i) * .035;
          slot.halo.material.opacity = .28 + near * .4;
          slot.g.scale.setScalar(1 + near * .04);
        });
        // Bullets.
        const shots = sim ? sim.bullets : [];
        for (let i = 0; i < bulletCount; i++) {
          const b2 = shots[i];
          if (b2) dummy.position.set(b2.x, .86, -(b2.dist - dist));
          else dummy.position.set(0, -9, 0);
          dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
          dummy.updateMatrix(); bullets.setMatrixAt(i, dummy.matrix);
        }
        bullets.instanceMatrix.needsUpdate = true;
      },
    });
  },
};
