// The Kindred on the battlefield: drawn creatures with homes, idle life and
// their own attacks. Purely visual: their damage is the game's steady DPS;
// these attacks just show it happening.
//
//  Moth Scout    flutters by the hero; darts in and dusts the enemy
//  Candle Knight stands guard; its flame flares and lobs a fireball
//  Forge Toad    sits on the ground; lashes out with a burning tongue
//  Comet Owl     hovers on beating wings; dives at the enemy and back
//  Ember Fox     sits with a flaming tail; leaps through the enemy
//  Hearth Golem  stomps the ground and hurls a molten boulder
//  Aurora Stag   lowers its antlers and sends a ribbon of aurora light
//  Star Whale    swims through the sky; spouts stars that rain down

import { KINDRED } from './data.js';

const TAU = Math.PI * 2;
// rounded rectangle path (the built-in one is missing in older Safari)
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const clamp01 = x => Math.max(0, Math.min(1, x));
const easeOut = x => 1 - Math.pow(1 - x, 3);
const easeIn = x => x * x * x;

// Homes as fractions of the arena; layer: 0 sky, 1 back, 2 mid, 3 front.
export const HOMES = {
  // size is relative to the hero's height (100 = one hero)
  moth:   { x: 0.34, y: 0.56, layer: 3, size: 0.8, every: [1.4, 2.2], dur: 0.7 },
  candle: { x: 0.25, y: 0.95, layer: 3, size: 0.95, every: [1.8, 2.8], dur: 0.6 },
  toad:   { x: 0.76, y: 0.96, layer: 3, size: 0.95, every: [1.6, 2.6], dur: 0.75 },
  owl:    { x: 0.80, y: 0.46, layer: 2, size: 0.85, every: [2.2, 3.2], dur: 0.9 },
  fox:    { x: 0.11, y: 0.87, layer: 2, size: 0.85, every: [2.0, 3.0], dur: 0.8 },
  golem:  { x: 0.89, y: 0.8, layer: 1, size: 1.05, every: [2.8, 3.8], dur: 1.0 },
  stag:   { x: 0.14, y: 0.72, layer: 1, size: 0.8, every: [2.6, 3.6], dur: 1.0 },
  whale:  { x: 0.8, y: 0.22, layer: 0, size: 1.0, every: [3.2, 4.4], dur: 1.2 },
};

export class KindredScene {
  constructor() {
    this.state = {};   // per kindred: { next, t (attack progress or -1), hit, seed }
    this.proj = [];
    this.fx = [];      // shockwave rings, aurora ribbons
    this.time = 0;
  }

  // info: { w, h, enemy:{x,y}, enemyAlive, owned:[ids], impact(x,y,color,big) , shake(n) }
  update(dt, info) {
    this.time += dt;
    for (const id of info.owned) {
      const home = HOMES[id];
      let s = this.state[id];
      if (!s) s = this.state[id] = { next: this.time + 0.5 + Math.random() * home.every[1], t: -1, hit: false, seed: Math.random() * 10 };
      if (s.t < 0 && info.enemyAlive && this.time >= s.next) { s.t = 0; s.hit = false; this.onStart(id, s, info); }
      if (s.t >= 0) {
        s.t += dt / home.dur;
        if (!s.hit && s.t >= this.impactAt(id)) { s.hit = true; this.onImpact(id, s, info); }
        if (s.t >= 1) { s.t = -1; s.next = this.time + home.every[0] + Math.random() * (home.every[1] - home.every[0]); }
      }
    }
    for (const p of this.proj) {
      p.t += dt / p.dur;
      if (p.t >= 1 && !p.done) { p.done = true; info.impact(p.tx, p.ty, p.col, p.big); if (p.kind === 'boulder') info.shake(4); }
    }
    this.proj = this.proj.filter(p => !p.done);
    for (const f of this.fx) f.t += dt / f.dur;
    this.fx = this.fx.filter(f => f.t < 1);
  }

  impactAt(id) { return { toad: 0.42, moth: 0.45, owl: 0.45, fox: 0.45, stag: 0.55, candle: 0.4, golem: 0.45, whale: 0.4 }[id] || 0.5; }

  pos(id, info) { const h = HOMES[id]; return { x: h.x * info.w, y: h.y * info.h }; }
  unit(info, id) { return info.heroH / 100 * HOMES[id].size; }

  onStart() {}

  onImpact(id, s, info) {
    if (info.sound) info.sound(id);
    const P = this.pos(id, info), e = info.enemy, u = this.unit(info, id);
    switch (id) {
      case 'candle':
        this.proj.push({ kind: 'fire', x0: P.x, y0: P.y - 22 * u, tx: e.x - 6, ty: e.y + 6, t: 0, dur: 0.45, arc: 60, col: '#ffb35c', r: 5 });
        break;
      case 'golem':
        this.fx.push({ kind: 'ring', x: P.x, y: P.y, t: 0, dur: 0.5, r: 30 * u });
        this.proj.push({ kind: 'boulder', x0: P.x - 6 * u, y0: P.y - 34 * u, tx: e.x + 6, ty: e.y + 4, t: 0, dur: 0.6, arc: 90, col: '#ff7a3d', r: 8, big: true });
        info.shake(3);
        break;
      case 'stag':
        this.fx.push({ kind: 'aurora', x0: P.x + 8 * u, y0: P.y - 32 * u, x1: e.x, y1: e.y, t: 0, dur: 0.6 });
        info.impact(e.x, e.y, '#7fffd4', false);
        break;
      case 'whale':
        for (let i = 0; i < 5; i++) this.proj.push({ kind: 'star', x0: P.x - 18 * u, y0: P.y - 10 * u, tx: e.x + (i - 2) * 12, ty: e.y + (Math.random() - 0.5) * 14, t: -i * 0.12, dur: 0.7, arc: 70 + i * 10, col: '#ffe58a', r: 4 });
        break;
      default:
        info.impact(e.x + (Math.random() - 0.5) * 20, e.y + (Math.random() - 0.5) * 16, { toad: '#ff9e6b', moth: '#ffe6a6', owl: '#9fd3ff', fox: '#ff8a3d' }[id] || '#ffb35c', false);
    }
  }

  // layer: draw everything at this depth layer
  draw(ctx, info, layer) {
    for (const id of info.owned) {
      const home = HOMES[id];
      if (home.layer !== layer) continue;
      const s = this.state[id] || { t: -1, seed: 0 };
      DRAW[id](ctx, this.pos(id, info), this.unit(info, id), this.time + s.seed, s.t, info);
    }
    if (layer === 3) this.drawShots(ctx);
  }

  drawShots(ctx) {
    for (const f of this.fx) {
      if (f.kind === 'ring') {
        ctx.save(); ctx.strokeStyle = `rgba(255,150,80,${1 - f.t})`; ctx.lineWidth = 3 * (1 - f.t) + 1;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.3 + f.t), f.r * 0.25 * (0.3 + f.t), 0, 0, TAU); ctx.stroke(); ctx.restore();
      } else if (f.kind === 'aurora') {
        const k = Math.sin(f.t * Math.PI);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let band = 0; band < 3; band++) {
          ctx.strokeStyle = ['rgba(127,255,212,', 'rgba(140,180,255,', 'rgba(200,140,255,'][band] + (0.55 * k) + ')';
          ctx.lineWidth = 7 - band * 2;
          ctx.beginPath();
          for (let i = 0; i <= 20; i++) {
            const q = i / 20, x = f.x0 + (f.x1 - f.x0) * q, y = f.y0 + (f.y1 - f.y0) * q + Math.sin(q * 9 + f.t * 12 + band) * 7 * Math.sin(q * Math.PI);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    for (const p of this.proj) {
      if (p.t < 0) continue;
      const k = clamp01(p.t);
      const x = p.x0 + (p.tx - p.x0) * k, y = p.y0 + (p.ty - p.y0) * k - Math.sin(k * Math.PI) * p.arc;
      ctx.save();
      if (p.kind === 'boulder') {
        ctx.translate(x, y); ctx.rotate(k * 8);
        ctx.fillStyle = '#4a3a34'; ctx.beginPath(); ctx.moveTo(-p.r, -p.r * 0.4); ctx.lineTo(-p.r * 0.3, -p.r); ctx.lineTo(p.r, -p.r * 0.5); ctx.lineTo(p.r * 0.8, p.r * 0.7); ctx.lineTo(-p.r * 0.6, p.r); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ff9a3d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-p.r * 0.5, 0); ctx.lineTo(p.r * 0.2, -p.r * 0.2); ctx.lineTo(p.r * 0.5, p.r * 0.3); ctx.stroke();
      } else if (p.kind === 'star') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.col; ctx.translate(x, y); ctx.rotate(k * 6);
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? p.r * 0.45 : p.r; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y, 0, x, y, p.r * 2.5);
        g.addColorStop(0, '#fff6d0'); g.addColorStop(0.4, p.col); g.addColorStop(1, p.col + '00');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, p.r * 2.5, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// Sprites. Each gets (ctx, home {x,y}, unit u, time, attack t (-1 = idle), info).
// Creatures on the left of the hero face right and vice versa, toward the enemy.
// ---------------------------------------------------------------------------
function face(ctx, P, info) { ctx.translate(P.x, P.y); if (P.x > info.w / 2) ctx.scale(-1, 1); }
const glowDot = (ctx, x, y, r, col) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };

// world position of the enemy in a creature's local (possibly mirrored) frame
function localEnemy(P, info) { const flip = P.x > info.w / 2 ? -1 : 1; return { x: (info.enemy.x - P.x) * flip, y: info.enemy.y - P.y }; }

export const DRAW = {
  toad(ctx, P, u, t, a, info) {
    ctx.save(); face(ctx, P, info);
    const E = localEnemy(P, info);
    const puff = a >= 0 && a < 0.25 ? Math.sin(a / 0.25 * Math.PI) : 0;
    const breathe = 1 + Math.sin(t * 3) * 0.03;
    const hop = a < 0 && (t % 6) < 0.35 ? Math.sin((t % 6) / 0.35 * Math.PI) * 4 * u : 0;
    ctx.translate(0, -hop);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, hop, 13 * u, 3 * u, 0, 0, TAU); ctx.fill();
    // back legs
    ctx.fillStyle = '#3d424a';
    ctx.beginPath(); ctx.ellipse(-8 * u, -3 * u, 7 * u, 4 * u, -0.3, 0, TAU); ctx.fill();
    // body (iron-grey with forge cracks)
    ctx.fillStyle = '#4c525c';
    ctx.beginPath(); ctx.ellipse(0, -7 * u * breathe, 12 * u, 8 * u * breathe, -0.15, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,150,60,${0.7 + 0.3 * Math.sin(t * 4)})`; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(-8 * u, -10 * u); ctx.lineTo(-4 * u, -8 * u); ctx.lineTo(-1 * u, -11 * u); ctx.moveTo(-6 * u, -5 * u); ctx.lineTo(-2 * u, -4 * u); ctx.stroke();
    // belly / throat sac
    ctx.fillStyle = '#c9a77a'; ctx.beginPath(); ctx.ellipse(6 * u, -4 * u, (5 + puff * 3) * u, (3.5 + puff * 2.5) * u, -0.3, 0, TAU); ctx.fill();
    // front leg
    ctx.fillStyle = '#3d424a'; ctx.beginPath(); ctx.ellipse(7 * u, -1 * u, 3 * u, 2 * u, 0, 0, TAU); ctx.fill();
    // eyes bulge on top
    for (const ex of [3, 8]) {
      ctx.fillStyle = '#4c525c'; ctx.beginPath(); ctx.arc(ex * u, -14 * u, 3.4 * u, 0, TAU); ctx.fill();
      const blink = Math.sin(t * 0.9 + ex) > 0.97;
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.ellipse(ex * u + 0.6 * u, -14.4 * u, 2 * u, blink ? 0.3 * u : 2 * u, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1214'; ctx.fillRect(ex * u + 0.2 * u, -15.4 * u, 0.9 * u, 2 * u);
    }
    // the tongue: shoots out to the enemy and snaps back
    const mouth = { x: 11 * u, y: -7 * u };
    if (a >= 0.18 && a <= 0.7) {
      const out = a < 0.42 ? easeOut((a - 0.18) / 0.24) : 1 - easeIn((a - 0.42) / 0.28);
      const tx = mouth.x + (E.x - mouth.x) * out, ty = mouth.y + (E.y + 8 - mouth.y) * out;
      const cx = (mouth.x + tx) / 2 + 10 * u, cy = (mouth.y + ty) / 2 - 6 * u;
      ctx.strokeStyle = '#e8566b'; ctx.lineWidth = 1.8 * u;
      ctx.beginPath(); ctx.moveTo(mouth.x, mouth.y); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
      ctx.fillStyle = '#ff8a5c'; ctx.beginPath(); ctx.arc(tx, ty, 3.2 * u, 0, TAU); ctx.fill();
      glowDot(ctx, tx, ty, 8 * u, 'rgba(255,170,80,0.7)');
    }
    // mouth line
    ctx.strokeStyle = '#2a2024'; ctx.lineWidth = 1 * u;
    ctx.beginPath(); ctx.moveTo(4 * u, -7.5 * u); ctx.quadraticCurveTo(8 * u, -6 * u, 11.5 * u, -7.5 * u); ctx.stroke();
    ctx.restore();
  },

  candle(ctx, P, u, t, a, info) {
    ctx.save(); face(ctx, P, info);
    const sway = Math.sin(t * 2) * 0.05;
    const flare = a >= 0 && a < 0.45 ? Math.sin(a / 0.45 * Math.PI) : 0;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 8 * u, 2.2 * u, 0, 0, TAU); ctx.fill();
    ctx.rotate(sway - flare * 0.12);
    // little legs
    ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 2 * u;
    const step = Math.sin(t * 4) * 1 * u;
    ctx.beginPath(); ctx.moveTo(-2.5 * u, -4 * u); ctx.lineTo(-3 * u, -step); ctx.moveTo(2.5 * u, -4 * u); ctx.lineTo(3 * u, step); ctx.stroke();
    // wax body with drips
    ctx.fillStyle = '#f2e6cf';
    ctx.beginPath(); ctx.moveTo(-5 * u, -4 * u); ctx.lineTo(-5 * u, -20 * u); ctx.quadraticCurveTo(0, -22 * u, 5 * u, -20 * u); ctx.lineTo(5 * u, -4 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(-3.5 * u, -15 * u, 1.2 * u, 3 * u, 0, 0, TAU); ctx.ellipse(2.8 * u, -17 * u, 1 * u, 2.2 * u, 0, 0, TAU); ctx.fill();
    // knightly bits: a tiny tabard and a toothpick sword
    ctx.fillStyle = '#7d1f2a'; ctx.fillRect(-5 * u, -12 * u, 10 * u, 4 * u);
    ctx.strokeStyle = '#c4c0b8'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(6 * u, -10 * u); ctx.lineTo(10 * u - flare * 2 * u, -18 * u - flare * 4 * u); ctx.stroke();
    // eyes
    ctx.fillStyle = '#2a1c18'; ctx.fillRect(-2.5 * u, -18 * u, 1.2 * u, 1.6 * u); ctx.fillRect(1.3 * u, -18 * u, 1.2 * u, 1.6 * u);
    // wick + flame
    ctx.strokeStyle = '#2a1c18'; ctx.lineWidth = 0.8 * u; ctx.beginPath(); ctx.moveTo(0, -21 * u); ctx.lineTo(0, -23 * u); ctx.stroke();
    const fh = (7 + flare * 8 + Math.sin(t * 13) * 0.8) * u;
    glowDot(ctx, 0, -24 * u - fh * 0.3, (9 + flare * 10) * u, 'rgba(255,180,90,0.55)');
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.moveTo(-2.6 * u, -23 * u); ctx.quadraticCurveTo(-3 * u, -23 * u - fh * 0.6, Math.sin(t * 9) * u, -23 * u - fh); ctx.quadraticCurveTo(3 * u, -23 * u - fh * 0.6, 2.6 * u, -23 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(0, -24.5 * u, 1.2 * u, fh * 0.25, 0, 0, TAU); ctx.fill();
    ctx.restore();
  },

  moth(ctx, P, u, t, a, info) {
    // figure-eight flutter around home; during attack dart to the enemy and back
    let x = P.x + Math.sin(t * 1.7) * 14 * u, y = P.y + Math.sin(t * 3.4) * 6 * u;
    if (a >= 0) {
      const k = a < 0.45 ? easeOut(a / 0.45) : 1 - easeIn((a - 0.45) / 0.55);
      x += (info.enemy.x - x) * k; y += (info.enemy.y + 10 - y) * k;
    }
    ctx.save(); ctx.translate(x, y);
    const flap = Math.abs(Math.sin(t * 22));
    glowDot(ctx, 0, 0, 12 * u, 'rgba(255,230,160,0.35)');
    for (const side of [-1, 1]) {
      ctx.save(); ctx.scale(side * (0.35 + flap * 0.65), 1);
      ctx.fillStyle = '#f4d9a4';
      ctx.beginPath(); ctx.ellipse(4.5 * u, -2.5 * u, 5 * u, 3.6 * u, -0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8b86a';
      ctx.beginPath(); ctx.ellipse(3.6 * u, 2.4 * u, 3.4 * u, 2.6 * u, 0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.arc(5 * u, -3 * u, 1.1 * u, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.ellipse(0, 0, 1.3 * u, 4 * u, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 0.6 * u;
    ctx.beginPath(); ctx.moveTo(0, -3.5 * u); ctx.quadraticCurveTo(-2 * u, -7 * u, -3 * u, -7 * u); ctx.moveTo(0, -3.5 * u); ctx.quadraticCurveTo(2 * u, -7 * u, 3 * u, -7 * u); ctx.stroke();
    ctx.restore();
    if (a >= 0 && a < 0.6) { ctx.fillStyle = 'rgba(255,230,160,0.8)'; for (let i = 0; i < 3; i++) ctx.fillRect(x - 6 * u + Math.random() * 12 * u, y + Math.random() * 8 * u, 1.5, 1.5); }
  },

  owl(ctx, P, u, t, a, info) {
    let x = P.x + Math.sin(t * 0.8) * 4 * u, y = P.y + Math.sin(t * 2.2) * 3 * u;
    let dive = 0;
    if (a >= 0) {
      const k = a < 0.45 ? easeIn(a / 0.45) : 1 - easeOut((a - 0.45) / 0.55);
      dive = k;
      x += (info.enemy.x - x) * k; y += (info.enemy.y - y) * k;
    }
    // comet tail while diving
    if (dive > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const tx = (P.x - x), ty = (P.y - y);
      const g = ctx.createLinearGradient(x, y, x + tx * 0.6, y + ty * 0.6);
      g.addColorStop(0, 'rgba(150,210,255,0.7)'); g.addColorStop(1, 'rgba(150,210,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 9 * u * dive; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + tx * 0.6, y + ty * 0.6); ctx.stroke();
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y);
    if (P.x > info.w / 2) ctx.scale(-1, 1);
    const flap = Math.sin(t * (dive > 0 ? 4 : 9));
    // wings
    ctx.fillStyle = '#6a5a8a';
    for (const side of [-1, 1]) {
      ctx.save(); ctx.scale(side, 1); ctx.rotate(-0.4 - flap * 0.6 * (1 - dive) + dive * 0.9);
      ctx.beginPath(); ctx.ellipse(8 * u, 0, 9 * u, 3.5 * u, 0.2, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // body
    ctx.fillStyle = '#7d6ba0'; ctx.beginPath(); ctx.ellipse(0, 0, 7 * u, 9 * u, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9bfe0'; ctx.beginPath(); ctx.ellipse(0, 3 * u, 4.5 * u, 5.5 * u, 0, 0, TAU); ctx.fill();
    // ear tufts + face disc + eyes
    ctx.fillStyle = '#5a4a78';
    ctx.beginPath(); ctx.moveTo(-6 * u, -6 * u); ctx.lineTo(-4 * u, -12 * u); ctx.lineTo(-2 * u, -7 * u); ctx.moveTo(6 * u, -6 * u); ctx.lineTo(4 * u, -12 * u); ctx.lineTo(2 * u, -7 * u); ctx.fill();
    for (const ex of [-2.8, 2.8]) {
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(ex * u, -4 * u, 2.4 * u, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1214'; ctx.beginPath(); ctx.arc(ex * u, -4 * u, 1.1 * u, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#e0a040'; ctx.beginPath(); ctx.moveTo(-1 * u, -2 * u); ctx.lineTo(1 * u, -2 * u); ctx.lineTo(0, 0); ctx.fill();
    ctx.restore();
  },

  fox(ctx, P, u, t, a, info) {
    // sits on its haunches; attack = a leaping arc through the enemy and back
    let x = P.x, y = P.y, rot = 0, leap = 0;
    if (a >= 0) {
      leap = Math.sin(clamp01(a) * Math.PI);
      const k = a < 0.45 ? easeOut(a / 0.45) : 1 - easeIn((a - 0.45) / 0.55);
      x += (info.enemy.x - P.x) * k; y += (info.enemy.y - P.y) * k - leap * 30 * u;
      rot = (a < 0.45 ? -0.6 : 0.6) * leap;
    }
    if (leap > 0.1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowDot(ctx, x, y - 8 * u, 18 * u, 'rgba(255,120,50,0.45)'); ctx.restore(); }
    ctx.save(); ctx.translate(x, y);
    if (P.x > info.w / 2) ctx.scale(-1, 1);
    if (!leap) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 10 * u, 2.5 * u, 0, 0, TAU); ctx.fill(); }
    ctx.rotate(rot);
    // tail with a flame tip, flicking
    const flick = Math.sin(t * 3) * 0.35;
    ctx.save(); ctx.translate(-6 * u, -4 * u); ctx.rotate(-0.6 + flick - leap * 0.8);
    ctx.fillStyle = '#e0662d'; ctx.beginPath(); ctx.ellipse(-7 * u, 0, 8 * u, 3.4 * u, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.ellipse(-13 * u, 0, 3 * u, 2.6 * u, 0, 0, TAU); ctx.fill();
    glowDot(ctx, -15 * u, 0, 6 * u, 'rgba(255,170,80,0.7)');
    ctx.restore();
    // body (sitting) / stretched while leaping
    ctx.fillStyle = '#e0662d';
    ctx.beginPath(); ctx.ellipse(0, -7 * u, (6 + leap * 4) * u, (7 - leap * 2) * u, -0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f8e0c0'; ctx.beginPath(); ctx.ellipse(3 * u, -7 * u, 3 * u, 5 * u, -0.2, 0, TAU); ctx.fill();
    // legs
    ctx.strokeStyle = '#3a2218'; ctx.lineWidth = 1.8 * u;
    ctx.beginPath(); ctx.moveTo(3 * u, -2 * u); ctx.lineTo(4 * u + leap * 4 * u, 0); ctx.moveTo(5 * u, -2 * u); ctx.lineTo(6 * u + leap * 4 * u, 0); ctx.stroke();
    // head
    ctx.fillStyle = '#e8743a'; ctx.beginPath(); ctx.ellipse(5 * u, -15 * u, 4.6 * u, 4 * u, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8 * u, -16 * u); ctx.lineTo(12 * u, -14.5 * u); ctx.lineTo(8 * u, -12.5 * u); ctx.fill(); // snout
    ctx.fillStyle = '#1a1214'; ctx.beginPath(); ctx.arc(12 * u, -14.5 * u, 0.9 * u, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e0662d';
    ctx.beginPath(); ctx.moveTo(2 * u, -17 * u); ctx.lineTo(3 * u, -23 * u + Math.sin(t * 5) * 0.5 * u); ctx.lineTo(5.5 * u, -18 * u); ctx.moveTo(5 * u, -18 * u); ctx.lineTo(7 * u, -23 * u); ctx.lineTo(8.5 * u, -17 * u); ctx.fill();
    ctx.fillStyle = '#1a1214'; ctx.beginPath(); ctx.ellipse(7 * u, -15.5 * u, 0.8 * u, 1.1 * u, 0, 0, TAU); ctx.fill();
    ctx.restore();
  },

  golem(ctx, P, u, t, a, info) {
    ctx.save(); face(ctx, P, info);
    const lift = a >= 0 && a < 0.4 ? easeOut(a / 0.4) : a >= 0.4 && a < 0.6 ? 1 - easeIn((a - 0.4) / 0.2) : 0;
    const settle = a >= 0.4 && a < 0.7 ? Math.sin((a - 0.4) / 0.3 * Math.PI) * 2 * u : 0;
    ctx.translate(0, settle);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, -settle, 16 * u, 3.5 * u, 0, 0, TAU); ctx.fill();
    const stone = '#6b5f58', dark = '#4a403b';
    // legs
    ctx.fillStyle = dark; ctx.fillRect(-9 * u, -10 * u, 7 * u, 10 * u); ctx.fillRect(2 * u, -10 * u, 7 * u, 10 * u);
    // body block with a molten core
    ctx.fillStyle = stone; rrect(ctx, -12 * u, -32 * u, 24 * u, 23 * u, 4 * u); ctx.fill();
    const pulse = 0.6 + 0.4 * Math.sin(t * 2.5) + lift * 0.6;
    glowDot(ctx, 0, -21 * u, 10 * u, `rgba(255,130,50,${Math.min(1, 0.55 * pulse)})`);
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(0, -21 * u, 3 * u, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,140,60,${0.5 + 0.3 * pulse})`; ctx.lineWidth = 1.1 * u;
    ctx.beginPath(); ctx.moveTo(-8 * u, -28 * u); ctx.lineTo(-3 * u, -24 * u); ctx.moveTo(4 * u, -15 * u); ctx.lineTo(9 * u, -12 * u); ctx.stroke();
    // head
    ctx.fillStyle = stone; rrect(ctx, -6 * u, -40 * u, 12 * u, 9 * u, 2.5 * u); ctx.fill();
    ctx.fillStyle = '#ffb347'; ctx.fillRect(-3.5 * u, -37 * u, 2 * u, 1.4 * u); ctx.fillRect(1.5 * u, -37 * u, 2 * u, 1.4 * u);
    // arms: the front one lifts and slams
    ctx.save(); ctx.translate(12 * u, -29 * u); ctx.rotate(-lift * 2.4);
    ctx.fillStyle = stone; rrect(ctx, -3 * u, 0, 7 * u, 17 * u, 3 * u); ctx.fill();
    ctx.fillStyle = dark; rrect(ctx, -3.5 * u, 14 * u, 8 * u, 7 * u, 3 * u); ctx.fill();
    ctx.restore();
    ctx.fillStyle = dark; rrect(ctx, -16 * u, -29 * u, 6 * u, 18 * u, 3 * u); ctx.fill();
    ctx.restore();
  },

  stag(ctx, P, u, t, a, info) {
    ctx.save(); face(ctx, P, info);
    const charge = a >= 0 && a < 0.5 ? easeOut(a / 0.5) : a >= 0.5 ? 1 - (a - 0.5) / 0.5 : 0;
    const graze = a < 0 ? Math.max(0, Math.sin(t * 0.5)) * 0.3 : 0;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 14 * u, 3 * u, 0, 0, TAU); ctx.fill();
    const body = '#3a4a6a';
    // legs
    ctx.strokeStyle = '#2a3550'; ctx.lineWidth = 2.2 * u;
    const step = Math.sin(t * 1.5) * 0.8 * u;
    ctx.beginPath(); ctx.moveTo(-8 * u, -12 * u); ctx.lineTo(-9 * u, 0); ctx.moveTo(-5 * u, -12 * u); ctx.lineTo(-5 * u + step, 0); ctx.moveTo(6 * u, -12 * u); ctx.lineTo(7 * u, 0); ctx.moveTo(9 * u, -12 * u); ctx.lineTo(9 * u - step, 0); ctx.stroke();
    // body
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -15 * u, 13 * u, 6 * u, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8fb8e8'; for (let i = 0; i < 5; i++) ctx.fillRect((-8 + i * 3.5) * u, (-17 + (i % 2) * 2) * u, 0.9 * u, 0.9 * u);
    // neck + head (lowers to graze, raises to charge)
    ctx.save(); ctx.translate(10 * u, -18 * u); ctx.rotate(-0.5 + graze * 2 - charge * 0.3);
    ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-2 * u, 0); ctx.lineTo(2 * u, -1 * u); ctx.lineTo(4 * u, -9 * u); ctx.lineTo(0, -9 * u); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4 * u, -10 * u, 4.5 * u, 2.4 * u, 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9e8ff'; ctx.beginPath(); ctx.arc(4 * u, -10.5 * u, 0.8 * u, 0, TAU); ctx.fill();
    // glowing antlers
    const ag = 0.5 + 0.3 * Math.sin(t * 2) + charge * 0.6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(127,255,212,${Math.min(1, ag)})`; ctx.lineWidth = 1.4 * u; ctx.shadowColor = '#7fffd4'; ctx.shadowBlur = 8 * u * ag;
    ctx.beginPath();
    ctx.moveTo(1 * u, -12 * u); ctx.lineTo(-3 * u, -20 * u); ctx.lineTo(-7 * u, -24 * u); ctx.moveTo(-3 * u, -20 * u); ctx.lineTo(-1 * u, -26 * u);
    ctx.moveTo(3 * u, -12 * u); ctx.lineTo(4 * u, -21 * u); ctx.lineTo(2 * u, -27 * u); ctx.moveTo(4 * u, -21 * u); ctx.lineTo(8 * u, -25 * u);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    ctx.restore();
  },

  whale(ctx, P, u, t, a, info) {
    // a huge, gentle shape swimming slowly through the sky
    const x = P.x + Math.sin(t * 0.25) * 10 * u, y = P.y + Math.sin(t * 0.6) * 3 * u;
    const spout = a >= 0 && a < 0.5 ? Math.sin(a / 0.5 * Math.PI) : 0;
    ctx.save(); ctx.translate(x, y);
    ctx.globalAlpha = 0.85;
    const g = ctx.createLinearGradient(0, -10 * u, 0, 10 * u);
    g.addColorStop(0, '#2d3f78'); g.addColorStop(1, '#5a74c0');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 22 * u, 8.5 * u, 0.05, 0, TAU); ctx.fill();
    // tail fluke sways
    const tw = Math.sin(t * 1.6) * 0.35;
    ctx.save(); ctx.translate(20 * u, -1 * u); ctx.rotate(tw);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6 * u, -2 * u, 10 * u, -7 * u); ctx.lineTo(8 * u, 0); ctx.lineTo(10 * u, 7 * u); ctx.quadraticCurveTo(6 * u, 2 * u, 0, 0); ctx.fill();
    ctx.restore();
    // belly grooves and fin
    ctx.strokeStyle = '#9fb6f0'; ctx.lineWidth = 0.6 * u;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-16 * u, (2 + i * 1.5) * u); ctx.quadraticCurveTo(-4 * u, (5 + i * 1.5) * u, 6 * u, (3 + i) * u); ctx.stroke(); }
    ctx.fillStyle = '#2d3f78'; ctx.beginPath(); ctx.ellipse(-2 * u, 6 * u, 6 * u, 2 * u, 0.5 + Math.sin(t) * 0.2, 0, TAU); ctx.fill();
    // star freckles + eye
    ctx.fillStyle = '#ffe58a';
    for (const [sx, sy] of [[-10, -4], [-4, -6], [4, -5], [10, -3], [-14, -1]]) ctx.fillRect(sx * u, sy * u, 1 * u, 1 * u);
    ctx.fillStyle = '#e8f0ff'; ctx.beginPath(); ctx.arc(-15 * u, 1 * u, 1.2 * u, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    // spout of stars from the blowhole
    if (spout > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) glowDot(ctx, -8 * u + Math.sin(i * 2 + t * 10) * 3 * u, -8 * u - spout * (6 + i * 3) * u, 3 * u, 'rgba(255,229,138,0.8)');
      ctx.restore();
    }
    ctx.restore();
  },
};

export const KINDRED_IDS = KINDRED.map(k => k.id);
