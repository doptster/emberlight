// Canvas battlefield: region sky, drifting fog, the Lantern with orbiting
// Kindred, the fog creature, and hit / death effects. Purely visual.
import { regionFor } from './game.js';
import { KINDRED } from './data.js';
import { fmt } from './format.js';
import { drawHero, lookFromState } from './hero-art.js';

export class Renderer {
  constructor(canvas, game) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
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
    this.kindredShot = 0;
    this.swing = 0;
    this.slashes = [];
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);

    game.on('hit', d => this.onHit(d));
    game.on('kill', d => this.onKill(d));
    game.on('spawn', () => { this.enemyScale = 0.2; });
    game.on('bossFail', () => { this.shake = 14; });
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
  get weaponTip() { const p = this.heroPos, H = this.heroH; return { x: p.x - H * 0.05, y: p.y - H * 0.95 }; }

  onHit({ dmg, crit, x, y, auto, burst, special }) {
    const ep = this.enemyPos;
    const tx = x ?? ep.x + (Math.random() - 0.5) * 60;
    const ty = y ?? ep.y + (Math.random() - 0.5) * 40;
    const cls = this.game.st.hero.cls;
    const tip = this.weaponTip;
    this.swing = 0.0001;
    if (special === 'bolt' || burst) {
      this.bolts.push({ x0: tip.x, y0: tip.y, x1: ep.x, y1: ep.y, life: 0.35, max: 0.35, crit: true, col: burst ? '255,190,110' : '190,150,255', w: 10 });
    } else if (cls === 'mage') {
      this.bolts.push({ x0: tip.x, y0: tip.y, x1: ep.x + (Math.random() - .5) * 30, y1: ep.y + (Math.random() - .5) * 30, life: 0.2, max: 0.2, crit, col: '150,200,255', w: 3 });
    } else {
      // blades: a slash arc across the enemy (thief: quick thin cuts)
      const a = (Math.random() - 0.5) * 1.6 + (cls === 'thief' ? 0.8 : -0.6);
      const big = special === 'iaido' || special === 'ambush';
      this.slashes.push({ x: ep.x + (Math.random() - .5) * 20, y: ep.y + (Math.random() - .5) * 20, a, life: big ? 0.4 : 0.22, max: big ? 0.4 : 0.22,
        r: (cls === 'thief' ? 34 : 46) * (big ? 1.6 : 1), col: special === 'ambush' ? '#ff4d6d' : big ? '#ffffff' : crit ? '#fff3a6' : '#ffd9a0', w: cls === 'thief' ? 3 : 5 });
    }
    const n = burst ? 40 : crit ? 14 : auto ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * (burst ? 380 : 180);
      this.parts.push({ x: ep.x, y: ep.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: .5, max: .5, r: 2 + Math.random() * 3, col: special === 'bolt' ? '#d9c2ff' : crit ? '#fff3a6' : '#ffb35c' });
    }
    if (!auto || crit || special || Math.random() < 0.3) {
      const label = special === 'iaido' ? ' Iaido!' : special === 'ambush' ? ' Ambush!' : special === 'bolt' ? ' ✦' : crit ? '!' : '';
      this.texts.push({ x: tx, y: ty, txt: fmt(dmg) + label, life: 0.9, max: 0.9, crit: crit || burst, big: burst || !!special });
    }
    this.flash = Math.min(1, this.flash + (crit ? .6 : .25));
    if (crit || burst || special) this.shake = Math.max(this.shake, burst || special ? 10 : 5);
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
    const { ctx, w, h } = this;
    const st = this.game.st;
    const reg = regionFor(st.stage);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const sx = this.shake ? (Math.random() - .5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - .5) * this.shake : 0;
    this.shake = Math.max(0, this.shake - dt * 40);
    ctx.save();
    ctx.translate(sx, sy);

    // sky
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, reg.sky[0]); g.addColorStop(1, reg.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(-20, -20, w + 40, h + 40);

    // stars
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(this.t * 1.5 + i);
      ctx.fillRect((i * 137) % w, (i * 71) % (h * 0.45), 1.5, 1.5);
    }
    ctx.globalAlpha = 1;

    // ground
    ctx.fillStyle = '#0006';
    ctx.beginPath(); ctx.ellipse(w / 2, h * 0.98, w * 0.8, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();

    // lantern light pool
    const lp = this.lanternPos;
    const flick = 1 + Math.sin(this.t * 9) * 0.04 + Math.sin(this.t * 23) * 0.02;
    const lg = ctx.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, 190 * flick);
    lg.addColorStop(0, '#ffcf7a88'); lg.addColorStop(1, '#ffcf7a00');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);

    this.drawFog(dt, reg, 0.5);
    this.drawEnemy(dt, reg);
    this.drawKindred(dt, lp, true);
    if (this.swing > 0) { this.swing += dt / 0.18; if (this.swing >= 1) this.swing = 0; }
    if (st.hero.cls) drawHero(ctx, this.heroPos.x, this.heroPos.y, this.heroH, lookFromState(st), this.swing, this.t);
    this.drawKindred(dt, lp, false);
    this.drawSlashes(dt);
    this.drawBolts(dt);
    this.drawParts(dt);
    this.drawFog(dt, reg, 0.25, true);
    this.drawTexts(dt);

    // hit flash
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,190,110,${this.flash * 0.12})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
      this.flash = Math.max(0, this.flash - dt * 4);
    }
    ctx.restore();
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
    const base = Math.min(this.w, this.h) * (e.boss ? 0.2 : 0.13) * this.enemyScale;
    const t = this.t;
    const hurt = this.flash;
    // body: overlapping wobbling blobs
    ctx.save();
    ctx.translate(ep.x, ep.y + Math.sin(t * 2) * 6);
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
    ctx.restore();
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

  // Kindred orbit the hero; drawn in two passes so they circle behind and in front.
  drawKindred(dt, lp, back) {
    const { ctx } = this;
    const st = this.game.st;
    const owned = KINDRED.map((k, i) => ({ k, lv: st.kindred[i] })).filter(o => o.lv > 0);
    if (!owned.length) return;
    ctx.font = '20px system-ui, "Apple Color Emoji", "Segoe UI Emoji"';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const R = Math.min(this.heroH * 0.55, this.w * 0.32);
    const pos = i => {
      const a = this.t * 0.7 + (i / owned.length) * Math.PI * 2;
      return { a, x: lp.x + Math.cos(a) * R, y: lp.y - 6 + Math.sin(a) * R * 0.3 };
    };
    owned.forEach((o, i) => {
      const p = pos(i);
      if ((Math.sin(p.a) < 0) !== back) return;
      ctx.globalAlpha = back ? 0.7 : 1;
      ctx.fillText(o.k.icon, p.x, p.y);
    });
    ctx.globalAlpha = 1;
    if (back) return;
    // occasional ember shots so DPS feels alive
    this.kindredShot -= dt;
    const e = st.enemy;
    if (this.kindredShot <= 0 && e && e.spawnIn <= 0 && e.hp > 0) {
      this.kindredShot = 0.35;
      const p = pos(Math.floor(Math.random() * owned.length));
      const ep = this.enemyPos;
      this.parts.push({ x: p.x, y: p.y, tx: ep.x, ty: ep.y, homing: true, life: 0.5, max: 0.5, r: 3, col: '#ff9e4d' });
    }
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
