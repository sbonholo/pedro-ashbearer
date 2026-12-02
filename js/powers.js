'use strict';
/* ASHBEARER v6 :: powers.js
   SUPERPOWERS: every hero has one big power, charged by fighting (dealing and taking hits, plus a trickle while a
   battle is on). The controlled hero fires it with R / the glowing touch button / gamepad right-stick click;
   companions fire theirs on their own when a fight calls for it. The meter of each hero lives in the run
   (AB.state.run.powers), so it survives level changes and saves.
   Runs as a STEP system right after combat; every effect goes through AB.combat (damage, heal, statuses, knockback),
   so all the usual rules (god mode, phases, deaths, loot) still apply. Visuals: AB.vfx.spawn + camera + post. */
{
  const U = AB.util;
  const TAU = Math.PI * 2;
  const MAX = 100;
  const bus = () => AB.bus;
  // what one power hit is worth: most of a normal foe, a good chunk of an elite, a real dent in a boss
  const TIER_K = { normal: 0.62, elite: 0.28, boss: 0.085 };
  const superDmg = (f, k) => Math.max(4, Math.round(k * f.maxHp * (TIER_K[f.tier] || TIER_K.normal)));

  // ---------------------------------------------------------------------------------- the seven powers
  // run(u, P) is called every step while the power is active; P.t = seconds since it started. dur = total length.
  const DEF = {
    wren: { name: 'Emberheart Nova', short: 'Nova', color: 0xff7b2e, dur: 0.9,
      text: 'The Emberheart bursts: fire hits every foe within 10 m, throws them back and staggers them.',
      run(u, P) { if (P.once('blast', 0.35)) { area(u, u.pos.x, u.pos.z, 10, 1.0, { knock: 11, stagger: 1.4 }); AB.vfx && AB.vfx.spawn('wave', { unit: u, x: u.pos.x, y: u.pos.y + 1, z: u.pos.z, radius: 10 }); boom(u, 0.75, 0xff7b2e); } } },
    ysolde: { name: 'Shadow Dance', short: 'Dance', color: 0x8ad0a0, dur: 1.9,
      text: 'Ysolde vanishes and strikes up to seven foes in a blur, untouchable while she dances.',
      run(u, P) {
        const k = Math.floor(P.t / 0.24);
        if (k < 7 && P.once('cut' + k, k * 0.24 + 0.05)) {
          const f = nextFoe(u, 15, P);
          if (f) {
            const dx = f.pos.x - u.pos.x, dz = f.pos.z - u.pos.z, l = Math.hypot(dx, dz) || 1;
            fx('puff', u.pos, { n: 10, color: 0x1a221c, spread: 0.4, size: 0.5, alpha: 0.6 });
            u.pos.set(f.pos.x - dx / l * (f.radius + 0.7), 0, f.pos.z - dz / l * (f.radius + 0.7));
            if (AB.world.constrain) AB.world.constrain(u.pos, u.radius);
            u.pos.y = AB.world.heightAt(u.pos.x, u.pos.z); u.facing = Math.atan2(dx, dz); u.vel.set(0, 0, 0);
            hit(u, f, 0.55, { knock: 3, stagger: 0.4 });
            fx('burst', f.pos, { n: 14, color: 0xb8f0c8, speed: 6, life: 0.4, y: 1.1 });
          }
        }
      } },
    brakka: { name: 'Earthshaker', short: 'Quake', color: 0xd6b25e, dur: 1.1,
      text: 'Brakka slams the ground: foes within 8 m are hurt and stunned, and every friend nearby gains Guard.',
      run(u, P) {
        if (P.once('lift', 0.0)) fx('puff', u.pos, { n: 12, color: 0x6a5a48, spread: 0.6, size: 0.6 });
        if (P.once('slam', 0.5)) {
          area(u, u.pos.x, u.pos.z, 8.5, 0.75, { knock: 7, stun: true });
          for (const h of heroes()) if (U.dist2(h.pos.x, h.pos.z, u.pos.x, u.pos.z) < 16) AB.combat.addStatus(h, 'guard', 2, 0, u);
          for (let i = 0; i < 3; i++) AB.vfx && AB.vfx.spawn('ring', { x: u.pos.x, z: u.pos.z, r0: 0.5, r1: 4 + i * 2.6, dur: 0.5 + i * 0.15, color: 0xd6b25e, intensity: 1.6, width: 0.35 });
          fx('puff', u.pos, { n: 40, color: 0x7a6a58, spread: 3.5, speed: 3, size: 0.9, life: 1.3, alpha: 0.55 });
          boom(u, 0.9, 0xd6b25e);
        }
      } },
    neve: { name: 'Arrow Storm', short: 'Storm', color: 0x9ec2e6, dur: 2.0,
      text: 'Neve looses a storm of arrows on the biggest group of foes: a rain of hits over two seconds that marks them all.',
      run(u, P) {
        if (P.once('aim', 0)) { const c = cluster(u, 24); P.x = c.x; P.z = c.z; AB.vfx && AB.vfx.spawn('ring', { x: P.x, z: P.z, r0: 6.5, r1: 6.4, dur: 2.0, color: 0x9ec2e6, intensity: 1.2, width: 0.2 }); }
        const k = Math.floor((P.t - 0.3) / 0.16);
        if (k >= 0 && k < 11 && P.once('rain' + k, 0.3 + k * 0.16)) {
          for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 6; fx('burst', { x: P.x + Math.cos(a) * r, y: AB.world.heightAt(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r), z: P.z + Math.sin(a) * r }, { n: 6, color: 0xd8e8ff, speed: 3, life: 0.35, y: 0.1 }); }
          area(u, P.x, P.z, 6.5, 0.11, { mark: k === 0, quiet: true });
        }
      } },
    maddoc: { name: 'Dawnlight', short: 'Dawn', color: 0xffe2a0, dur: 1.0,
      text: 'A blaze of morning light: every fallen friend gets back up, the whole party heals and is cleansed, and nearby foes are burned.',
      run(u, P) {
        if (P.once('light', 0.4)) {
          for (const h of heroes(true)) {
            if (h.downed) AB.combat.revive(h);
            if (h.alive) { AB.combat.heal(h, Math.round(h.maxHp * 0.6), { src: u, kind: 'super' }); AB.combat.cleanse(h); AB.combat.addStatus(h, 'regen', 2, 2, u); }
            fx('motes', h.pos, { n: 22, color: 0xffe2a0, spread: 0.6, rise: 2.2, life: 1.4, size: 0.12, y: 0.4 });
          }
          area(u, u.pos.x, u.pos.z, 8, 0.45, { knock: 5 });
          AB.vfx && AB.vfx.spawn('ring', { x: u.pos.x, z: u.pos.z, r0: 0.5, r1: 12, dur: 0.9, color: 0xffe2a0, intensity: 2, width: 0.5 });
          AB.vfx && AB.vfx.spawn('flash', { x: u.pos.x, y: u.pos.y + 3, z: u.pos.z, color: 0xffe8c0, intensity: 18, dur: 0.6 });
          boom(u, 0.4, 0xffe2a0);
        }
      } },
    rook: { name: 'Blade Tempest', short: 'Tempest', color: 0xd4574f, dur: 2.6,
      text: 'Rook becomes a whirlwind of steel for nearly three seconds, cutting everything within 4 m. You can still steer him.',
      run(u, P) {
        u.facing += 16 * AB.loop.STEP;   // the spin (actors pose from facing)
        const k = Math.floor(P.t / 0.2);
        if (P.once('spin' + k, k * 0.2)) {
          area(u, u.pos.x, u.pos.z, 4, 0.17, { knock: 2.5, quiet: true });
          AB.vfx && AB.vfx.spawn('ring', { x: u.pos.x, z: u.pos.z, r0: 1.2, r1: 3.8, dur: 0.3, color: 0xe07060, intensity: 1.5, width: 0.3 });
          fx('burst', u.pos, { n: 6, color: 0xffd0c0, speed: 7, life: 0.3, y: 1.1 });
        }
      } },
    tamsin: { name: 'War Anthem', short: 'Anthem', color: 0xb03024, dur: 1.0,
      text: 'A battle song that shakes the ground: foes within 9 m are thrown back and staggered, and the whole party hits 25% harder and heals over time.',
      run(u, P) {
        if (P.once('song', 0.3)) {
          area(u, u.pos.x, u.pos.z, 9, 0.4, { knock: 12, stagger: 1.0 });
          for (const h of heroes()) { AB.combat.addStatus(h, 'empower', 3, 0, u); AB.combat.addStatus(h, 'regen', 3, 2, u); fx('motes', h.pos, { n: 14, color: 0xffb070, rise: 1.6, y: 0.6 }); }
          for (let i = 0; i < 2; i++) AB.vfx && AB.vfx.spawn('ring', { x: u.pos.x, z: u.pos.z, r0: 0.5, r1: 9 + i * 2, dur: 0.6 + i * 0.2, color: 0xffa060, intensity: 1.7, width: 0.4 });
          boom(u, 0.55, 0xffa060);
        }
      } }
  };

  // ---------------------------------------------------------------------------------- helpers
  function heroes(all) { return AB.combat.units().filter((h) => h.kind === 'hero' && h.spawned !== false && (all ? (h.alive || h.downed) : h.alive && !h.downed)); }
  const isFoe = (f) => f && f.side === 'foe' && f.alive && !f.sub;
  function fx(name, p, o = {}) { if (!AB.vfx || !p) return; AB.vfx.spawn(name, Object.assign({}, o, { x: p.x, y: (p.y || 0) + (o.y || 0), z: p.z })); }
  function boom(u, shake, color) {
    if (AB.loop.fastForwarding) return;
    if (u === AB.combat.controlled() || shake > 0.6) { AB.cam.shake(shake, 0.45); AB.cam.fovKick(7, 0.5); }
    if (AB.post && AB.post.flash) AB.post.flash(0.22);
    AB.vfx && AB.vfx.spawn('flash', { x: u.pos.x, y: u.pos.y + 1.5, z: u.pos.z, color, intensity: 14, dur: 0.4 });
    fx('burst', u.pos, { n: 40, color, speed: 9, life: 0.8, y: 1 });
  }
  function hit(u, f, k, o = {}) {
    if (!isFoe(f)) return;
    AB.combat.damage(f, superDmg(f, k), { src: u, heavy: !o.quiet, kind: 'hit', ability: 'super_' + u.id, poise: 3 });
    if (!f.alive) return;
    if (o.knock) AB.combat.knock(f, u.pos.x, u.pos.z, o.knock);
    if (o.stagger) AB.combat.stagger(f, o.stagger);
    if (o.stun) AB.combat.addStatus(f, 'stun', 1, 0, u);
    if (o.mark) AB.combat.addStatus(f, 'mark', 2, 0, u);
    if (!o.quiet && !AB.loop.fastForwarding) bus().emit('sfx', { name: 'superhit', pos: f.pos });
  }
  function area(u, x, z, r, k, o) { for (const f of AB.combat.foesNear(x, z, r)) hit(u, f, k, o); }
  function nextFoe(u, r, P) {
    P.used = P.used || new Set();
    let best = null, bd = 1e9;
    for (const f of AB.combat.units()) {
      if (!isFoe(f)) continue;
      const d = U.dist2(u.pos.x, u.pos.z, f.pos.x, f.pos.z); if (d > r) continue;
      const score = d + (P.used.has(f.uid) ? 40 : 0);
      if (score < bd) { bd = score; best = f; }
    }
    if (best) P.used.add(best.uid);
    return best;
  }
  function cluster(u, r) {
    let best = null, bn = -1;
    const fs = AB.combat.units().filter((f) => isFoe(f) && U.dist2(u.pos.x, u.pos.z, f.pos.x, f.pos.z) < r);
    for (const f of fs) { let n = 0; for (const g of fs) if (U.dist2(f.pos.x, f.pos.z, g.pos.x, g.pos.z) < 6) n++; if (n > bn) { bn = n; best = f; } }
    if (!best) return { x: u.pos.x + Math.sin(u.facing) * 8, z: u.pos.z + Math.cos(u.facing) * 8 };
    let x = 0, z = 0, n = 0; for (const g of fs) if (U.dist2(best.pos.x, best.pos.z, g.pos.x, g.pos.z) < 6) { x += g.pos.x; z += g.pos.z; n++; }
    return { x: x / n, z: z / n };
  }

  // ---------------------------------------------------------------------------------- charge
  const store = () => { const r = AB.state && AB.state.run; if (!r) return null; if (!r.powers) r.powers = {}; return r.powers; };
  const charge = (u) => { const s = store(); return s && u ? Math.min(MAX, s[u.id] || 0) : 0; };
  const wasReady = {};
  function add(u, amt) {
    const s = store(); if (!s || !u || !DEF[u.id] || active.has(u.uid)) return;
    const before = s[u.id] || 0, now = Math.min(MAX, before + amt);
    s[u.id] = now;
    if (before < MAX && now >= MAX && !wasReady[u.id]) {
      wasReady[u.id] = true;
      bus().emit('super:ready', { unit: u, power: DEF[u.id] });
      if (u === AB.combat.controlled() && !AB.loop.fastForwarding) bus().emit('sfx', { name: 'superready' });
    }
  }
  function onHit({ unit, src, amount }) {
    if (!unit || !amount) return;
    if (src && src.kind === 'hero' && unit.side === 'foe' && !(active.has(src.uid))) add(src, 0.6 + 100 * amount / Math.max(1, unit.maxHp) * (unit.tier === 'boss' ? 1.4 : unit.tier === 'elite' ? 0.5 : 0.24));
    if (unit.kind === 'hero') add(unit, 30 * amount / Math.max(1, unit.maxHp));
  }

  // ---------------------------------------------------------------------------------- activation
  const active = new Map();   // uid -> state
  function ready(u) { return !!(u && DEF[u.id] && u.alive && !u.downed && charge(u) >= MAX && !active.has(u.uid)); }
  function use(u) {
    if (!ready(u) || !AB.combat.inCombat) return false;
    const d = DEF[u.id];
    store()[u.id] = 0; wasReady[u.id] = false;
    u.action = null; u.dodgeT = 0; u.staggerT = 0;
    u.iframes = Math.max(u.iframes || 0, d.dur + 0.3);
    const P = { t: 0, fired: new Set(), once(key, at) { if (this.t < at || this.fired.has(key)) return false; this.fired.add(key); return true; } };
    active.set(u.uid, { u, d, P });
    bus().emit('super', { unit: u, power: d, id: u.id });
    if (!AB.loop.fastForwarding) bus().emit('sfx', { name: 'super', pos: u.pos });
    AB.vfx && AB.vfx.spawn('ring', { x: u.pos.x, z: u.pos.z, r0: 3, r1: 0.3, dur: 0.35, color: d.color, intensity: 2, width: 0.3 });
    return true;
  }
  // companions (and the bot pilot) decide for themselves
  function wants(u) {
    if (!ready(u)) return false;
    const near = AB.combat.foesNear(u.pos.x, u.pos.z, u.id === 'neve' ? 22 : u.id === 'ysolde' ? 14 : 8);
    if (!near.length) return false;
    if (u.id === 'maddoc') return heroes(true).some((h) => h.downed || h.hp < h.maxHp * 0.45);
    return near.length >= 2 || near.some((f) => f.tier !== 'normal');
  }
  function step(dt) {
    const c = AB.combat.controlled();
    if (AB.combat.inCombat) {
      for (const h of heroes()) add(h, 1.1 * dt);   // a trickle while a battle is on
      if (c && AB.input.pressed('super')) use(c);
      for (const h of heroes()) if ((h !== c || (AB.state && AB.state.bot)) && wants(h)) use(h);
    }
    for (const [uid, s] of active) {
      const { u, d, P } = s;
      if (!u.alive || u.downed) { active.delete(uid); continue; }
      P.t += dt;
      try { d.run(u, P); } catch (e) { console.error('[AB.powers] ' + u.id, e); active.delete(uid); continue; }
      if (P.t >= d.dur) active.delete(uid);
    }
  }

  AB.powers = {
    DEF, MAX,
    init() {
      AB.bus.on('unit:hit', onHit);
      AB.bus.on('run:new', () => { active.clear(); for (const k in wasReady) delete wasReady[k]; });
      AB.bus.on('level:disposed', () => active.clear());
      AB.loop.add('powers', step, { phase: 'step', order: AB.loop.ORDER.combat + 1 });
    },
    charge: (u) => charge(u) / MAX,
    ready, use, active: (u) => !!(u && active.has(u.uid)),
    def: (u) => (u && DEF[u.id]) || null,
    // tools: fill a hero's meter
    fill(u) { const s = store(); if (s && u) { s[u.id] = MAX; } }
  };
}
