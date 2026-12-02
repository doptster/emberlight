// Canvas battlefield: region sky, drifting fog, the hero (seen from behind,
// animated) with orbiting Kindred, the fog creature, and hit / death effects.
// Purely visual: game damage is applied instantly; visuals land on the
// animation's impact frame.
import { regionFor } from './game.js';
import { KINDRED } from './data.js';
import { fmt } from './format.js';
import { drawHeroBack, lookFromState } from './hero-art.js';
import { Animator } from './anim.js';
import { STYLES, layer } from './art-styles.js';
import { KindredScene } from './kindred-art.js';

export class Renderer {
  constructor(canvas, game) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.mainCtx = this.ctx;
    this.game = game;
    this.w = 0; this.h = 0; this.dpr = 1;
    this.parts = [];     // sparks / fog puffs
    this.texts = [];     // floating numbers
    this.bolts = [];     // flare bolts from lantern
    this.fog = Array.from({ length: 18 }, () => ({ x: Math.random(), y: Math.random(), r: 40 + Math.random() * 90, v: 0.004 + Math.random() * 0.01 }));
    this.shake = 0;
    this.flash = 0;
    this.enemyScale = 1;
    this.t = 0;
    this.slashes = [];
    this.anim = new Animator();
    this.kin = new KindredScene();
    this.atkN = 0;
    this.trail = [];
    this.ghosts = [];
    this.ghostT = 0;
    this.orbs = [];
    this.enemyHit = 0;
    this.heroOut = null;
    this.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);

    game.on('hit', d => this.onHit(d));
    game.on('kill', d => this.onKill(d));
    game.on('spawn', () => { this.enemyScale = 0.2; });
    game.on('bossFail', () => { this.shake = 14; });
  }

  // The chosen art style (☰ More → Art style). Storybook (F) by default.
  get style() { return STYLES.find(s => s.id === this.game.st.artStyle) || STYLES.find(s => s.id === 'F'); }

  // Offscreen layers the art style composes: bg (sky + enemy), chars (hero +
  // Kindred), fx (hits and spells), glow (bright details for Shadow & Ember).
  layers() {
    const style = this.style;
    const k = style.pixel ? 1 / style.pixel : 1;
    const lw = Math.max(1, Math.round(this.c.width * k)), lh = Math.max(1, Math.round(this.c.height * k));
    const L = this.L;
    if (!L || L.w !== lw || L.h !== lh || L.style !== style.id) {
      this.L = { w: lw, h: lh, style: style.id, k };
      for (const n of ['bg', 'chars', 'fx', 'glow']) this.L[n] = layer(lw, lh);
      this.V = { canvas: this.c, ctx: this.mainCtx, tmp1: layer(lw, lh), tmp2: layer(lw, lh), small: layer(lw, lh) };
    }
    return this.L;
  }

  resize() {
    const r = this.c.parentElement.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.c.width = Math.round(this.w * this.dpr);
    this.c.height = Math.round(this.h * this.dpr);
  }

  // The hero stands centre stage; fog creatures float above.
  get enemyPos() { return { x: this.w * 0.5, y: this.h * 0.36 }; }
  get heroH() { return Math.min(this.h * 0.46, 210); }
  get heroPos() { return { x: this.w * 0.5, y: this.h * 0.97 }; }
  get lanternPos() { const p = this.heroPos; return { x: p.x, y: p.y - this.heroH * 0.5 }; }
  get weaponTip() {
    const o = this.heroOut, d = this.dpr * (this.L ? this.L.k : 1);
    const q = o && (o.orb || o.tip);
    if (q) return { x: q.x / d, y: q.y / d };
    const p = this.heroPos, H = this.heroH; return { x: p.x + H * 0.2, y: p.y - H * 0.95 };
  }

  // Pick the hero's move for this hit, then land the visuals on its impact frame.
  onHit(d) {
    const { special, burst } = d;
    const st = this.game.st, cls = st.hero.cls, adv = st.hero.adv;
    const n = this.atkN++;
    const fx = () => this.impact(d);
    if (special === 'holy' || special === 'throw') { this.impact(d); return; } // rides along with the main swing
    if (cls === 'mage') {
      const big = special === 'bolt' || special === 'meteor' || special === 'echo' || special === 'overload' || burst;
      if (special === 'echo') { setTimeout(() => this.launchOrb(d, true), 120); return; }
      if (special === 'split') { this.launchOrb(d, false, true); return; }       // forks fly without a new cast
      if (special === 'bolt' || special === 'meteor') { this.anim.play('bolt', null, () => this.launchOrb(d, true)); return; }
      this.anim.play(big ? 'bolt' : 'cast', null, () => this.launchOrb(d, big, special === 'spark'));
      return;
    }
    let move;
    if (cls === 'thief') move = special === 'ambush' ? 'ambush' : n % 2 ? 'stabB' : 'stabA';
    else if (special === 'iaido') move = 'iaido';
    else if (special === 'whirl') move = 'chop';
    else if (adv === 'crusader' && n % 4 === 3) { this.anim.play('bash', () => { fx(); if (this.audio) this.audio.bash(); }); return; }
    else move = burst || n % 3 === 2 ? 'chop' : n % 2 ? 'slashB' : 'slashA';
    this.anim.play(move, fx);
  }

  launchOrb(d, big, small = false) {
    if (this.audio && !small) this.audio.cast(big);
    const tip = this.weaponTip, ep = this.enemyPos;
    const meteor = d.special === 'meteor';
    this.orbs.push({
      x: tip.x, y: tip.y, sx: tip.x, sy: tip.y, tx: ep.x + (Math.random() - .5) * 24, ty: ep.y + (Math.random() - .5) * 20,
      t: 0, dur: big ? 0.2 : 0.16, r: meteor ? 14 : big ? 9 : small ? 3 : 5, tail: [],
      col: meteor ? '#ff8a3d' : this.game.st.hero.adv === 'witch' ? '#8fe388' : big ? '#c9a6ff' : '#9fd3ff',
      bend: (Math.random() - 0.5) * 120, d,
    });
    if (big) this.bolts.push({ x0: tip.x, y0: tip.y, x1: ep.x, y1: ep.y, life: 0.3, max: 0.3, crit: true, col: meteor ? '255,140,60' : '190,150,255', w: meteor ? 16 : 9 });
  }

  impact({ dmg, crit, x, y, auto, burst, special }) {
    if (this.audio) this.audio.impact(this.game.st.hero.cls, { special, crit, auto, burst });
    const ep = this.enemyPos;
    const tx = x ?? ep.x + (Math.random() - 0.5) * 60;
    const ty = y ?? ep.y + (Math.random() - 0.5) * 40;
    const cls = this.game.st.hero.cls;
    this.enemyHit = 1;
    if (cls !== 'mage') {
      // blades: a slash arc across the enemy (thief: quick thin cuts)
      const big = special === 'iaido' || special === 'ambush' || special === 'whirl' || burst;
      const a = (this.atkN % 2 ? 0.7 : -0.7) + (Math.random() - 0.5) * 0.6;
      this.slashes.push({ x: ep.x + (Math.random() - .5) * 16, y: ep.y + (Math.random() - .5) * 16, a, life: big ? 0.4 : 0.24, max: big ? 0.4 : 0.24,
        r: (cls === 'thief' ? 34 : 48) * (big ? 1.6 : 1), col: special === 'ambush' ? '#ff4d6d' : big ? '#ffffff' : crit ? '#fff3a6' : '#ffd9a0', w: cls === 'thief' ? 3 : 6 });
      if (special === 'ambush') this.slashes.push({ x: ep.x, y: ep.y, a: a + 1.6, life: 0.4, max: 0.4, r: 54, col: '#ff4d6d', w: 6 });
      if (special === 'whirl') for (let i = 0; i < 3; i++) this.slashes.push({ x: ep.x, y: ep.y, a: i * 2.1, life: 0.45, max: 0.45, r: 60, col: '#ffe6a6', w: 5 });
    }
    const n = burst ? 40 : crit ? 14 : auto ? 3 : 6;
    const spark = special === 'meteor' ? '#ffb070' : cls === 'mage' ? '#d9c2ff' : crit ? '#fff3a6' : '#ffb35c';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * (burst ? 380 : 180);
      this.parts.push({ x: ep.x, y: ep.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: .5, max: .5, r: 2 + Math.random() * 3, col: spark });
    }
    if (this.game.st.hero.adv === 'trickster' && crit) for (let i = 0; i < 4; i++) this.parts.push({ x: ep.x, y: ep.y, vx: (Math.random() - .5) * 160, vy: -80 - Math.random() * 120, life: .8, max: .8, r: 3.5, col: '#ffd166' });
    if (!auto || crit || special || Math.random() < 0.3) {
      const label = { iaido: ' Iaido!', ambush: ' Ambush!', bolt: ' ✦', echo: ' ✦✦', meteor: ' ☄️ Meteor!', whirl: ' Whirlwind!', perfect: ' Perfect!', riposte: ' Riposte!',
        holy: ' ✨ Holy', throw: ' 🛡️ Throw', backstab: '!', overload: ' 💥 Overload', split: '', spark: '' }[special] ?? (crit ? '!' : '');
      if (arguments[0].blocked) { this.texts.push({ x: tx, y: ty, txt: '🔰 Warded!', life: 0.7, max: 0.7, crit: false }); return; }
      this.texts.push({ x: tx, y: ty, txt: fmt(dmg) + label, life: 0.9, max: 0.9, crit: crit || burst, big: burst || !!special });
    }
    this.flash = Math.min(1, this.flash + (crit ? .5 : .2));
    if (!this.reduced && (crit || burst || special)) this.shake = Math.max(this.shake, burst || special ? 9 : 4);
  }

  onKill({ gold, boss }) {
    const ep = this.enemyPos;
    const reg = regionFor(this.game.st.stage);
    for (let i = 0; i < (boss ? 60 : 24); i++) {
      const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 140;
      this.parts.push({ x: ep.x, y: ep.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, max: 1, r: 6 + Math.random() * 14, col: reg.fog, fog: true });
    }
    this.texts.push({ x: ep.x, y: ep.y - 50, txt: '+' + fmt(gold) + ' 🪙', life: 1.1, max: 1.1, gold: true });
  }

  draw(dt) {
    this.t += dt;
    const { w, h } = this;
    const st = this.game.st;
    const reg = regionFor(st.stage);
    const style = this.style;
    const L = this.layers();
    const scale = this.dpr * L.k;
    const sx = this.shake ? (Math.random() - .5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - .5) * this.shake : 0;
    this.shake = Math.max(0, this.shake - dt * 40);
    const use = c => { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(scale, 0, 0, scale, 0, 0); this.ctx = x; return x; };

    // --- background layer: sky, stars, ground, lantern light, back fog, enemy ---
    let ctx = use(L.bg);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, reg.sky[0]); g.addColorStop(1, reg.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(-20, -20, w + 40, h + 40);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(this.t * 1.5 + i);
      ctx.fillRect((i * 137) % w, (i * 71) % (h * 0.45), 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0006';
    ctx.beginPath(); ctx.ellipse(w / 2, h * 0.98, w * 0.8, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    const lp = this.lanternPos;
    const flick = 1 + Math.sin(this.t * 9) * 0.04 + Math.sin(this.t * 23) * 0.02;
    const lg = ctx.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, 190 * flick);
    lg.addColorStop(0, '#ffcf7a88'); lg.addColorStop(1, '#ffcf7a00');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);
    this.drawFog(dt, reg, 0.5);
    this.drawEnemy(dt, reg);

    // --- character layer: Kindred and the hero ---
    ctx = use(L.chars);
    const kin = this.kindredInfo(st);
    if (style.chibi) kin.heroH *= 1.15;
    this.kin.update(dt, kin);
    this.kin.draw(ctx, kin, 0);
    this.kin.draw(ctx, kin, 1);
    this.kin.draw(ctx, kin, 2);
    let look = null;
    if (st.hero.cls) look = this.drawHeroAnimated(dt, st);
    this.kin.draw(ctx, kin, 3);

    // --- effects layer ---
    ctx = use(L.fx);
    if (look) this.drawTrail(dt, look);
    this.drawOrbs(dt);
    this.drawSlashes(dt);
    this.drawBolts(dt);
    this.drawParts(dt);
    this.drawTexts(dt);

    // --- bright details for Shadow & Ember ---
    if (style.shadow) { ctx = use(L.glow); this.drawGlowDetails(); }

    // --- compose with the art style, then front fog and hit flash on top ---
    const main = this.mainCtx;
    this.ctx = main;
    main.setTransform(1, 0, 0, 1, sx * this.dpr, sy * this.dpr);
    main.clearRect(-40, -40, this.c.width + 80, this.c.height + 80);
    style.compose(this.V, L, scale);
    main.setTransform(this.dpr, 0, 0, this.dpr, sx, sy);
    this.drawFog(dt, reg, 0.25, true);
    if (this.flash > 0) {
      main.fillStyle = `rgba(255,190,110,${this.flash * 0.12})`;
      main.fillRect(-20, -20, w + 40, h + 40);
      this.flash = Math.max(0, this.flash - dt * 4);
    }
    main.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Shadow & Ember keeps the weapon edge and belt lantern bright.
  drawGlowDetails() {
    const { ctx } = this, o = this.heroOut, d = this.dpr * (this.L ? this.L.k : 1);
    if (o && o.grip && o.tip) {
      ctx.save(); ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2.5; ctx.shadowColor = '#ffb35c'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(o.grip.x / d, o.grip.y / d); ctx.lineTo(o.tip.x / d, o.tip.y / d); ctx.stroke(); ctx.restore();
    }
    const p = this.heroPos, H = this.heroH, lx = p.x - H * 0.06, ly = p.y - H * 0.42;
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, H * 0.1);
    g.addColorStop(0, 'rgba(255,214,140,0.95)'); g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, H * 0.1, 0, Math.PI * 2); ctx.fill();
  }

  heroXform(pose) {
    const k = this.reduced ? 0.3 : 1;
    const H = this.heroH, p = this.heroPos;
    const lunge = (pose.lunge || 0) * k;
    // lunging toward the enemy: move up the screen and shrink with depth
    return { x: p.x, y: p.y - lunge * H * 0.3, H: H * (1 - lunge * 0.18) };
  }

  drawHeroAnimated(dt, st) {
    const { ctx } = this;
    const look = lookFromState(st);
    if (this.style.chibi) look.prop = { head: 1.6, leg: 0.62, arm: 0.85 };
    this.anim.setFamily(look.family);
    const s = this.game.stats;
    this.anim.speed = s.mage ? 1 : Math.max(0.65, Math.min(2.2, s.rate / 3));
    const pose = this.anim.update(dt);
    // afterimages for dashes
    if (this.anim.ghosts) {
      this.ghostT -= dt;
      if (this.ghostT <= 0) { this.ghostT = 0.03; this.ghosts.push({ pose: { ...pose }, age: 0 }); }
    }
    for (const g of this.ghosts) g.age += dt;
    this.ghosts = this.ghosts.filter(g => g.age < 0.2);
    for (const g of this.ghosts) {
      const x = this.heroXform(g.pose);
      ctx.save();
      ctx.globalAlpha = (1 - g.age / 0.2) * 0.28;
      ctx.filter = 'none';
      drawHeroBack(ctx, x.x, x.y, x.H, look, g.pose, this.t);
      ctx.restore();
    }
    // Mage rune circle while channelling a bolt
    const rt = this.anim.rune;
    if (rt != null) {
      const p = this.heroPos, R = this.heroH * 0.42;
      ctx.save();
      ctx.globalAlpha = Math.sin(rt * Math.PI) * 0.9;
      ctx.strokeStyle = st.hero.adv === 'witch' ? '#8fe388' : '#c9a6ff'; ctx.lineWidth = 2;
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, R, R * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, R * 0.7, R * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = this.t * 2 + i * Math.PI / 4;
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fillRect(p.x + Math.cos(a) * R * 0.85 - 2, p.y - 2 + Math.sin(a) * R * 0.24 - 2, 4, 4);
      }
      ctx.restore();
    }
    const x = this.heroXform(pose);
    const out = drawHeroBack(ctx, x.x, x.y, x.H, look, pose, this.t);
    this.heroOut = out;
    // blade trail ribbon: last tip/grip positions while swinging
    const tip = this.anim.offHand ? out.tip2 : out.tip;
    if (this.anim.inTrail() && tip && out.grip) {
      const d = this.dpr * (this.L ? this.L.k : 1);
      this.trail.push({ tx: tip.x / d, ty: tip.y / d, gx: (this.anim.offHand ? tip.x : out.grip.x) / d, gy: (this.anim.offHand ? tip.y : out.grip.y) / d, age: 0 });
    }
    return look;
  }

  // Blade trail: a thin crescent hugging the outer part of the blade, smoothed
  // with Catmull-Rom so fast swings (few frames) still read as a clean arc.
  drawTrail(dt, look) {
    const { ctx } = this;
    const LIFE = 0.12;
    for (const p of this.trail) p.age += dt;
    this.trail = this.trail.filter(p => p.age < LIFE);
    if (this.trail.length < 2) return;
    const col = { common: '255,255,255', rare: '160,210,255', epic: '215,175,255', mythic: '255,210,140' }[look.gear.weapon && look.gear.weapon.r] || '255,240,215';
    const inner = p => ({ x: p.gx + (p.tx - p.gx) * 0.45, y: p.gy + (p.ty - p.gy) * 0.45, age: p.age });
    const outer = p => ({ x: p.tx, y: p.ty, age: p.age });
    const cr = (pts, steps) => {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        for (let k = 0; k < steps; k++) {
          const t = k / steps, t2 = t * t, t3 = t2 * t;
          const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
          out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), age: p1.age + (p2.age - p1.age) * t });
        }
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    const O = cr(this.trail.map(outer), 5), I = cr(this.trail.map(inner), 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < O.length; i++) {
      // older segments fade and thin toward the tail
      const k = Math.max(0, 1 - O[i].age / LIFE);
      const ti = { x: I[i].x + (O[i].x - I[i].x) * (1 - k), y: I[i].y + (O[i].y - I[i].y) * (1 - k) };
      const tp = { x: I[i - 1].x + (O[i - 1].x - I[i - 1].x) * (1 - k), y: I[i - 1].y + (O[i - 1].y - I[i - 1].y) * (1 - k) };
      ctx.fillStyle = `rgba(${col},${0.5 * k})`;
      ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.lineTo(O[i - 1].x, O[i - 1].y); ctx.lineTo(O[i].x, O[i].y); ctx.lineTo(ti.x, ti.y); ctx.closePath(); ctx.fill();
    }
    // bright edge along the tip path, fading with age
    ctx.lineWidth = 2;
    for (let i = 1; i < O.length; i++) {
      ctx.strokeStyle = `rgba(${col},${0.9 * Math.max(0, 1 - O[i].age / LIFE)})`;
      ctx.beginPath(); ctx.moveTo(O[i - 1].x, O[i - 1].y); ctx.lineTo(O[i].x, O[i].y); ctx.stroke();
    }
    ctx.restore();
  }

  drawOrbs(dt) {
    const { ctx } = this;
    for (const o of this.orbs) {
      o.t += dt / o.dur;
      const k = Math.min(1, o.t), e = 1 - Math.pow(1 - k, 2);
      // curved path: a gentle bend toward the target
      const mx = (o.sx + o.tx) / 2 + o.bend, my = (o.sy + o.ty) / 2;
      const x = (1 - e) * (1 - e) * o.sx + 2 * (1 - e) * e * mx + e * e * o.tx;
      const y = (1 - e) * (1 - e) * o.sy + 2 * (1 - e) * e * my + e * e * o.ty;
      o.tail.push({ x, y }); if (o.tail.length > 10) o.tail.shift();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      o.tail.forEach((p, i) => {
        ctx.globalAlpha = (i / o.tail.length) * 0.6;
        ctx.fillStyle = o.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, o.r * (0.3 + 0.7 * i / o.tail.length), 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(x, y, 0, x, y, o.r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, o.col); g.addColorStop(1, o.col + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, o.r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (k >= 1 && !o.done) {
        o.done = true;
        this.impact(o.d);
        if (this.game.st.hero.adv === 'witch') for (let i = 0; i < 5; i++) this.parts.push({ x, y, vx: (Math.random() - .5) * 60, vy: 40 + Math.random() * 60, life: .7, max: .7, r: 2.5, col: '#8fe388' });
      }
    }
    this.orbs = this.orbs.filter(o => !o.done);
  }

  drawFog(dt, reg, alpha, front = false) {
    const { ctx, w, h } = this;
    for (let i = front ? 0 : 9; i < (front ? 9 : 18); i++) {
      const f = this.fog[i];
      f.x += f.v * dt * (front ? 1.6 : 1);
      if (f.x > 1.3) f.x = -0.3;
      const x = f.x * w, y = (front ? 0.72 + f.y * 0.3 : f.y * 0.8) * h, r = f.r * (front ? 1.3 : 1.6);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, reg.fog);
      g.addColorStop(1, reg.fog + '00');
      ctx.globalAlpha = alpha * 0.22;
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  drawEnemy(dt, reg) {
    const { ctx } = this;
    const e = this.game.st.enemy;
    if (!e || e.hp <= 0 || e.spawnIn > 0) return;
    this.enemyScale += (1 - this.enemyScale) * Math.min(1, dt * 10);
    const ep = this.enemyPos;
    const base = Math.min(this.w, this.h) * (e.boss ? 0.2 : e.giant ? 0.19 : e.trait === 'swarm' ? 0.09 : e.treasure ? 0.1 : 0.13) * this.enemyScale;
    const t = this.t;
    const hurt = this.flash;
    // body: overlapping wobbling blobs
    ctx.save();
    ctx.translate(ep.x, ep.y + Math.sin(t * 2) * 6);
    // hit squash: a quick jelly wobble on impact
    if (this.enemyHit > 0) {
      const k = this.enemyHit;
      ctx.scale(1 + 0.14 * k * Math.cos((1 - k) * 12), 1 - 0.12 * k * Math.cos((1 - k) * 12));
      this.enemyHit = Math.max(0, this.enemyHit - dt * 5);
    }
    const blobs = e.boss ? 9 : 6;
    for (let i = 0; i < blobs; i++) {
      const a = (i / blobs) * Math.PI * 2 + t * 0.6 + e.seed * 6;
      const rr = base * (0.45 + 0.15 * Math.sin(t * 3 + i * 1.7));
      const bx = Math.cos(a) * base * 0.35, by = Math.sin(a) * base * 0.28;
      const gr = ctx.createRadialGradient(bx, by, 2, bx, by, rr);
      const col = e.boss ? '#3a1530' : '#2a2230';
      gr.addColorStop(0, hurt > 0.3 ? '#ffd7b0' : col);
      gr.addColorStop(1, '#00000000');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(bx, by, rr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = e.boss ? '#24101e' : '#1c1622';
    ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.ellipse(0, 0, base * 0.62, base * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // eyes
    const eyes = e.boss ? 3 : [2, 2, 3, 1, 2, 4][e.kind] || 2;
    const blink = (Math.sin(t * 1.3 + e.seed * 10) > 0.97) ? 0.15 : 1;
    for (let i = 0; i < eyes; i++) {
      const ex = (i - (eyes - 1) / 2) * base * 0.28;
      const ey = -base * 0.1 + (eyes > 2 && i % 2 ? base * 0.12 : 0);
      ctx.fillStyle = e.boss ? '#ff5c8a' : reg.accent;
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.ellipse(ex, ey, base * 0.07, base * 0.09 * blink, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    if (e.boss) {
      // crown of dark spikes
      ctx.fillStyle = '#12060f';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * base * 0.16 - base * 0.07, -base * 0.45);
        ctx.lineTo(i * base * 0.16, -base * (0.75 + 0.06 * Math.abs(i % 2)));
        ctx.lineTo(i * base * 0.16 + base * 0.07, -base * 0.45);
        ctx.fill();
      }
    }
    const venom = this.game.st.combat ? this.game.st.combat.venom : 0;
    if (venom > 0) {
      ctx.fillStyle = '#8fe388';
      for (let i = 0; i < Math.min(12, venom); i++) {
        const a = t * 1.5 + i * 2.1, rr = base * 0.7;
        ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4 + i);
        ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.7 - ((t * 20 + i * 9) % 20), 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // trait looks
    if (e.trait === 'armored' && !e.boss) {
      ctx.fillStyle = '#9aa3b0'; ctx.strokeStyle = '#4a5260'; ctx.lineWidth = 2;
      for (const [px, py, w2, h2] of [[-0.5, -0.35, 0.36, 0.26], [0.12, -0.38, 0.36, 0.26], [-0.2, 0.08, 0.42, 0.24]]) { ctx.beginPath(); ctx.rect(px * base, py * base, w2 * base, h2 * base); ctx.fill(); ctx.stroke(); }
    }
    if (e.trait === 'warded' && !e.boss) { ctx.strokeStyle = 'rgba(160,220,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + t * 0.4; ctx.lineTo(Math.cos(a) * base * 0.8, Math.sin(a) * base * 0.7); } ctx.closePath(); ctx.stroke(); }
    if (e.regen > 0 && (this.game.st.combat.venom || 0) <= 0) { ctx.strokeStyle = `rgba(120,255,160,${0.35 + 0.25 * Math.sin(t * 5)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, base * (0.75 + 0.05 * Math.sin(t * 5)), 0, Math.PI * 2); ctx.stroke(); }
    if (e.giant) { ctx.fillStyle = '#2a1830'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * base * 0.16 - base * 0.06, -base * 0.48); ctx.lineTo(i * base * 0.16, -base * 0.72); ctx.lineTo(i * base * 0.16 + base * 0.06, -base * 0.48); ctx.fill(); } }
    if (e.treasure) { const k = Math.max(0, e.flee / 6); ctx.globalAlpha = 0.4 + 0.6 * k; const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, base * 1.3); gg.addColorStop(0, 'rgba(255,215,120,0.9)'); gg.addColorStop(1, 'rgba(255,215,120,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, base * 1.3, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    if (e.ambusher) { ctx.strokeStyle = 'rgba(255,80,80,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, base * 0.8, 0, Math.PI * 2); ctx.stroke(); }
    if (e.boss && e.trait === 'enraged') { const rg = ctx.createRadialGradient(0, 0, base * 0.4, 0, 0, base * 1.2); rg.addColorStop(0, 'rgba(255,60,40,0)'); rg.addColorStop(1, `rgba(255,60,40,${0.35 + 0.15 * Math.sin(t * 8)})`); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, base * 1.2, 0, Math.PI * 2); ctx.fill(); }
    if (e.boss && e.trait === 'mirror') { ctx.strokeStyle = `rgba(220,230,255,${0.5 + 0.3 * Math.sin(t * 3)})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 0, base * 0.95, base * 0.85, t * 0.3, 0, Math.PI * 2); ctx.stroke(); }
    if (e.wardOn) { const wg = ctx.createRadialGradient(0, 0, base * 0.6, 0, 0, base * 1.15); wg.addColorStop(0, 'rgba(140,200,255,0)'); wg.addColorStop(0.85, 'rgba(140,200,255,0.35)'); wg.addColorStop(1, 'rgba(200,235,255,0.8)'); ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(0, 0, base * 1.15, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    this.drawFamiliars(dt);
  }

  // Witch familiars: little violet spirits circling the foe.
  drawFamiliars(dt) {
    const fams = this.game.st.combat.fams || [];
    if (!fams.length) return;
    const { ctx } = this, ep = this.enemyPos;
    fams.forEach((f, i) => {
      const a = this.t * 3 + i * Math.PI, r = Math.min(this.w, this.h) * 0.16;
      const x = ep.x + Math.cos(a) * r, y = ep.y + Math.sin(a) * r * 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
      g.addColorStop(0, '#f0d8ff'); g.addColorStop(0.5, '#b070ff'); g.addColorStop(1, 'rgba(176,112,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1036'; ctx.fillRect(x - 3, y - 2, 1.6, 1.6); ctx.fillRect(x + 1.4, y - 2, 1.6, 1.6);
    });
  }

  drawSlashes(dt) {
    const { ctx } = this;
    for (const sl of this.slashes) {
      sl.life -= dt;
      const k = Math.max(0, sl.life / sl.max), p = 1 - k;
      ctx.save();
      ctx.translate(sl.x, sl.y); ctx.rotate(sl.a);
      ctx.strokeStyle = sl.col; ctx.globalAlpha = k; ctx.lineWidth = sl.w * (0.4 + k);
      ctx.shadowColor = sl.col; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(0, 0, sl.r, -1.2 + p * 0.6, 0.2 + p * 1.2); ctx.stroke();
      ctx.restore();
    }
    this.slashes = this.slashes.filter(s => s.life > 0);
  }

  kindredInfo(st) {
    const e = st.enemy;
    if (!this._kinInfo) {
      this._kinInfo = {
        impact: (x, y, col, big) => {
          this.enemyHit = Math.max(this.enemyHit, big ? 0.8 : 0.45);
          for (let i = 0; i < (big ? 14 : 7); i++) {
            const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 120;
            this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: .45, max: .45, r: 1.5 + Math.random() * 2.5, col });
          }
        },
        shake: n => { if (!this.reduced) this.shake = Math.max(this.shake, n); },
        sound: id => { if (this.audio) this.audio.kin(id); },
      };
    }
    const info = this._kinInfo;
    info.w = this.w; info.h = this.h; info.heroH = this.heroH;
    info.enemy = this.enemyPos;
    info.enemyAlive = !!(e && e.hp > 0 && e.spawnIn <= 0);
    info.owned = KINDRED.filter((k, i) => st.kindred[i] > 0).map(k => k.id);
    return info;
  }

  drawBolts(dt) {
    const { ctx } = this;
    for (const b of this.bolts) {
      b.life -= dt;
      const k = Math.max(0, b.life / b.max);
      ctx.strokeStyle = b.col ? `rgba(${b.col},${k})` : b.crit ? `rgba(255,245,170,${k})` : `rgba(255,180,90,${k})`;
      ctx.lineWidth = (b.w || (b.crit ? 5 : 3)) * k + 1;
      ctx.shadowColor = '#ffb35c'; ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(b.x0, b.y0);
      const mx = (b.x0 + b.x1) / 2 + 30, my = (b.y0 + b.y1) / 2;
      ctx.quadraticCurveTo(mx, my, b.x1, b.y1);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    this.bolts = this.bolts.filter(b => b.life > 0);
  }

  drawParts(dt) {
    const { ctx } = this;
    for (const p of this.parts) {
      p.life -= dt;
      if (p.homing) {
        const k = 1 - p.life / p.max;
        p.x += (p.tx - p.x) * Math.min(1, k * 0.4 + dt * 6);
        p.y += (p.ty - p.y) * Math.min(1, k * 0.4 + dt * 6);
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.94; p.vy = p.vy * 0.94 + (p.fog ? -20 : 220) * dt;
      }
      const k = Math.max(0, p.life / p.max);
      ctx.globalAlpha = p.fog ? k * 0.35 : k;
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.fog ? 2 - k : 1), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.parts = this.parts.filter(p => p.life > 0);
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400);
  }

  drawTexts(dt) {
    const { ctx } = this;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      t.life -= dt;
      t.y -= dt * (t.gold ? 30 : 60);
      const k = Math.max(0, t.life / t.max);
      ctx.globalAlpha = Math.min(1, k * 2);
      const size = t.big ? 30 : t.crit ? 22 : t.gold ? 16 : 15;
      ctx.font = `800 ${size}px system-ui, sans-serif`;
      ctx.lineWidth = 3; ctx.strokeStyle = '#000a';
      ctx.strokeText(t.txt, t.x, t.y);
      ctx.fillStyle = t.gold ? '#ffd166' : t.crit ? '#fff3a6' : '#ffffff';
      ctx.fillText(t.txt, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    this.texts = this.texts.filter(t => t.life > 0);
    if (this.texts.length > 60) this.texts.splice(0, this.texts.length - 60);
  }
}
