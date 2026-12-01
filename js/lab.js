// Emberlight Art Lab: one shared mini-battle (hero + Toad, Owl, Fox vs a fog
// creature) rendered side by side in every art style, so the motion is
// identical and only the look differs.
import { drawHeroBack } from './hero-art.js';
import { Animator } from './anim.js';
import { KindredScene } from './kindred-art.js';
import { STYLES, layer } from './art-styles.js';

const HEROES = [
  ['sword', null, '⚔️', 'Swordsman'], ['sword', 'samurai', '🏯', 'Samurai'], ['sword', 'crusader', '🛡️', 'Crusader'],
  ['mage', null, '🔮', 'Mage'], ['mage', 'wizard', '🧙', 'Wizard'], ['mage', 'witch', '🧪', 'Witch'],
  ['thief', null, '🗡️', 'Thief'], ['thief', 'assassin', '🥷', 'Assassin'], ['thief', 'trickster', '🎭', 'Trickster'],
];
const FAM = { sword: 'sword', mage: 'staff', thief: 'dagger' };
const MOVESETS = {
  sword: ['slashA', 'slashB', 'chop'], samurai: ['slashA', 'slashB', 'iaido'], crusader: ['slashA', 'bash', 'slashB', 'chop'],
  mage: ['cast', 'cast', 'bolt'], wizard: ['cast', 'bolt'], witch: ['cast', 'cast', 'bolt'],
  thief: ['stabA', 'stabB'], assassin: ['stabA', 'stabB', 'ambush'], trickster: ['stabA', 'stabB', 'stabA'],
};
const G = (r, c, v) => ({ r, c, v });
const GEAR = {
  none: {},
  rare: { weapon: G('rare', '#8fb8e8', 0), helmet: G('rare', '#8fb8e8', 0), armor: G('rare', '#d3dde9', 2), boots: G('rare', '#8fb8e8', 0) },
  mythic: { weapon: G('mythic', '#ffb347', 2), helmet: G('mythic', '#ffd77a', 1), armor: G('mythic', '#ffd77a', 2), boots: G('mythic', '#ffd77a', 1), ring: G('mythic', '#ffd77a', 0) },
};
const KIN_SETS = {
  trio: [['fox', 'owl', 'toad'], '🦊🦉🐸 Fox, Owl, Toad'],
  heavy: [['candle', 'stag', 'golem'], '🕯️🦌🗿 Candle, Stag, Golem'],
  sky: [['moth', 'whale'], '🦋🐋 Moth, Whale'],
  all: [['moth', 'candle', 'toad', 'owl', 'fox', 'golem', 'stag', 'whale'], '✨ All eight'],
};
const KIN_SCALE = 1.45; // the Lab draws Kindred larger so their art is easy to judge
const CHIBI = { head: 1.6, leg: 0.62, arm: 0.85 };
const PICK_KEY = 'emberlight.artPick';

const opts = { hero: 0, gear: 'rare', speed: 1, auto: true, kin: 'trio' };

// ---------- shared simulation (normalized 0..1 coordinates) ----------
const sim = {
  t: 0, n: 0, next: 0.6,
  anim: new Animator('sword'),
  kin: new KindredScene(),
  parts: [], texts: [], slashes: [], orbs: [], enemyHit: 0,
};
const E = { x: 0.5, y: 0.33 };
const canon = {
  w: 1000, h: 800, heroH: 384 * KIN_SCALE, enemy: { x: 500, y: 264 }, enemyAlive: true, owned: KIN_SETS.trio[0],
  impact: (x, y, col, big) => spark(x / 1000, y / 800, col, big ? 12 : 7),
  shake: () => {},
};

function spark(x, y, col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 0.05 + Math.random() * 0.18;
    sim.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.05, life: 0.5, max: 0.5, r: 0.004 + Math.random() * 0.006, col });
  }
  sim.enemyHit = Math.max(sim.enemyHit, 0.5);
}

function heroImpact(special, crit) {
  const [cls] = HEROES[opts.hero];
  const big = special === 'iaido' || special === 'ambush' || special === 'bolt';
  const dmg = Math.round((big ? 4 : crit ? 3 : 1) * (opts.gear === 'mythic' ? 9 : opts.gear === 'rare' ? 3 : 1) * (100 + Math.random() * 40));
  sim.texts.push({ x: E.x + (Math.random() - 0.5) * 0.12, y: E.y - 0.02, txt: dmg.toLocaleString() + (big ? '!' : ''), life: 0.9, max: 0.9, big: big || crit });
  if (cls !== 'mage') {
    const a = (sim.n % 2 ? 0.7 : -0.7) + (Math.random() - 0.5) * 0.5;
    sim.slashes.push({ x: E.x, y: E.y, a, life: big ? 0.4 : 0.24, max: big ? 0.4 : 0.24, r: (cls === 'thief' ? 0.08 : 0.11) * (big ? 1.5 : 1), w: cls === 'thief' ? 0.006 : 0.011, col: special === 'ambush' ? '#ff4d6d' : big ? '#ffffff' : '#ffe1a8' });
  }
  spark(E.x, E.y, cls === 'mage' ? '#d9c2ff' : crit ? '#fff3a6' : '#ffb35c', big ? 18 : 9);
  sim.enemyHit = 1;
}

function attack() {
  const [cls, adv] = HEROES[opts.hero];
  const set = MOVESETS[adv || cls];
  const move = set[sim.n % set.length];
  sim.n++;
  const special = move === 'iaido' ? 'iaido' : move === 'ambush' ? 'ambush' : move === 'bolt' ? 'bolt' : null;
  const crit = Math.random() < 0.2;
  if (cls === 'mage') {
    sim.anim.play(move, null, () => sim.orbs.push({ sx: 0.56, sy: 0.5, t: 0, dur: move === 'bolt' ? 0.22 : 0.17, big: move === 'bolt', col: adv === 'witch' ? '#8fe388' : move === 'bolt' ? '#c9a6ff' : '#9fd3ff', bend: (Math.random() - 0.5) * 0.15, special, crit, tail: [] }));
  } else {
    sim.anim.play(move, () => heroImpact(special, crit));
  }
}

function step(dt) {
  sim.t += dt;
  const [cls] = HEROES[opts.hero];
  sim.anim.setFamily(FAM[cls]);
  sim.pose = sim.anim.update(dt);
  if (opts.auto && sim.t >= sim.next) { sim.next = sim.t + 0.95; attack(); }
  sim.kin.update(dt, canon);
  for (const p of sim.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 0.35 * dt; }
  sim.parts = sim.parts.filter(p => p.life > 0);
  for (const t of sim.texts) { t.life -= dt; t.y -= dt * 0.08; }
  sim.texts = sim.texts.filter(t => t.life > 0);
  for (const s of sim.slashes) s.life -= dt;
  sim.slashes = sim.slashes.filter(s => s.life > 0);
  for (const o of sim.orbs) {
    o.t += dt / o.dur;
    if (o.t >= 1 && !o.done) { o.done = true; heroImpact(o.special, o.crit); }
  }
  sim.orbs = sim.orbs.filter(o => !o.done);
  sim.enemyHit = Math.max(0, sim.enemyHit - dt * 5);
}

// ---------- drawing one view ----------
const views = [];

function makeView(canvas, style, big = false) {
  const v = { canvas, ctx: canvas.getContext('2d'), style, big, W: 1, H: 1, dpr: 1, trail: [], L: {} };
  v.ro = new ResizeObserver(() => sizeView(v));
  v.ro.observe(canvas.parentElement);
  sizeView(v);
  views.push(v);
  return v;
}

function sizeView(v) {
  if (!v.canvas.parentElement) return;
  const r = v.canvas.parentElement.getBoundingClientRect();
  v.dpr = Math.min(v.big ? 2 : 1.5, window.devicePixelRatio || 1);
  v.W = Math.max(1, r.width); v.H = Math.max(1, r.height);
  v.canvas.width = Math.round(v.W * v.dpr); v.canvas.height = Math.round(v.H * v.dpr);
  const k = v.style.pixel ? 1 / v.style.pixel : 1;
  const lw = v.canvas.width * k, lh = v.canvas.height * k;
  for (const n of ['bg', 'chars', 'fx', 'glow']) v.L[n] = layer(lw, lh);
  v.tmp1 = layer(lw, lh); v.tmp2 = layer(lw, lh); v.small = layer(lw, lh);
}

function lctx(c, scale) { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(scale, 0, 0, scale, 0, 0); return x; }

function drawBg(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a1d2e'); g.addColorStop(1, '#5a3b3a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 18; i++) { ctx.globalAlpha = 0.25 + 0.25 * Math.sin(sim.t * 1.5 + i); ctx.fillRect((i * 137) % W, (i * 71) % (H * 0.45), 1.5, 1.5); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.99, W * 0.8, H * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  const lg = ctx.createRadialGradient(W / 2, H * 0.72, 4, W / 2, H * 0.72, H * 0.55);
  lg.addColorStop(0, '#ffcf7a66'); lg.addColorStop(1, '#ffcf7a00');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
  // the fog enemy
  const ex = E.x * W, ey = E.y * H + Math.sin(sim.t * 2) * 4, base = Math.min(W, H) * 0.12;
  ctx.save(); ctx.translate(ex, ey);
  const k = sim.enemyHit;
  if (k > 0) ctx.scale(1 + 0.14 * k * Math.cos((1 - k) * 12), 1 - 0.12 * k * Math.cos((1 - k) * 12));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + sim.t * 0.6, rr = base * (0.45 + 0.15 * Math.sin(sim.t * 3 + i * 1.7));
    const bx = Math.cos(a) * base * 0.35, by = Math.sin(a) * base * 0.28;
    const gr = ctx.createRadialGradient(bx, by, 2, bx, by, rr);
    gr.addColorStop(0, k > 0.5 ? '#ffd7b0' : '#2a2230'); gr.addColorStop(1, '#00000000');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(bx, by, rr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#1c1622'; ctx.beginPath(); ctx.ellipse(0, 0, base * 0.62, base * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb35c'; ctx.shadowColor = '#ffb35c'; ctx.shadowBlur = 10;
  for (const xx of [-0.14, 0.14]) { ctx.beginPath(); ctx.ellipse(xx * base * 2, -base * 0.1, base * 0.07, base * 0.09, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function look(style) {
  const [cls, adv] = HEROES[opts.hero];
  return { family: FAM[cls], adv, gear: GEAR[opts.gear], prop: style.chibi ? CHIBI : null };
}

function drawChars(v, ctx, W, H) {
  const style = v.style, heroH = H * (style.chibi ? 0.5 : 0.48);
  const info = { ...canon, w: W, h: H, heroH: heroH * KIN_SCALE * (style.chibi ? 1.15 : 1), enemy: { x: E.x * W, y: E.y * H } };
  sim.kin.draw(ctx, info, 0);
  sim.kin.draw(ctx, info, 1);
  sim.kin.draw(ctx, info, 2);
  const pose = sim.pose;
  const lunge = pose.lunge || 0;
  const out = drawHeroBack(ctx, W / 2, H * 0.97 - lunge * heroH * 0.3, heroH * (1 - lunge * 0.18), look(style), pose, sim.t);
  sim.kin.draw(ctx, info, 3);
  return out;
}

function drawFx(v, ctx, W, H, out, scale) {
  // blade trail from this view's own weapon positions
  const tip = sim.anim.offHand ? out.tip2 : out.tip;
  if (sim.anim.inTrail() && tip && out.grip) v.trail.push({ tx: tip.x / scale, ty: tip.y / scale, gx: out.grip.x / scale, gy: out.grip.y / scale, age: 0 });
  for (const p of v.trail) p.age += v.dt;
  v.trail = v.trail.filter(p => p.age < 0.12);
  if (v.trail.length > 1) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < v.trail.length; i++) {
      const a = v.trail[i - 1], b = v.trail[i], k = 1 - b.age / 0.12;
      const ia = { x: a.gx + (a.tx - a.gx) * 0.45, y: a.gy + (a.ty - a.gy) * 0.45 }, ib = { x: b.gx + (b.tx - b.gx) * 0.45, y: b.gy + (b.ty - b.gy) * 0.45 };
      ctx.fillStyle = `rgba(255,236,200,${0.55 * k})`;
      ctx.beginPath(); ctx.moveTo(ia.x, ia.y); ctx.lineTo(a.tx, a.ty); ctx.lineTo(b.tx, b.ty); ctx.lineTo(ib.x, ib.y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const s of sim.slashes) {
    const k = s.life / s.max, p = 1 - k;
    ctx.save(); ctx.translate(s.x * W, s.y * H); ctx.rotate(s.a);
    ctx.strokeStyle = s.col; ctx.globalAlpha = k; ctx.lineWidth = s.w * H * (0.4 + k); ctx.shadowColor = s.col; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, s.r * H, -1.2 + p * 0.6, 0.2 + p * 1.2); ctx.stroke(); ctx.restore();
  }
  for (const o of sim.orbs) {
    const e = 1 - Math.pow(1 - Math.min(1, o.t), 2);
    const mx = (o.sx + E.x) / 2 + o.bend, my = (o.sy + E.y) / 2;
    const x = ((1 - e) * (1 - e) * o.sx + 2 * (1 - e) * e * mx + e * e * E.x) * W, y = ((1 - e) * (1 - e) * o.sy + 2 * (1 - e) * e * my + e * e * E.y) * H;
    const r = (o.big ? 0.03 : 0.018) * H;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, o.col); g.addColorStop(1, o.col + '00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const p of sim.parts) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.r * H, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of sim.texts) {
    const k = Math.max(0, t.life / t.max);
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.font = `800 ${Math.round(H * (t.big ? 0.07 : 0.05))}px system-ui, sans-serif`;
    ctx.lineWidth = 3; ctx.strokeStyle = '#000a'; ctx.strokeText(t.txt, t.x * W, t.y * H);
    ctx.fillStyle = t.big ? '#fff3a6' : '#fff'; ctx.fillText(t.txt, t.x * W, t.y * H);
  }
  ctx.globalAlpha = 1;
}

// bright details for the Shadow style: the weapon edge and the belt lantern
function drawGlow(ctx, W, H, out, scale) {
  if (out.grip && out.tip) {
    ctx.save(); ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2.5; ctx.shadowColor = '#ffb35c'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(out.grip.x / scale, out.grip.y / scale); ctx.lineTo(out.tip.x / scale, out.tip.y / scale); ctx.stroke(); ctx.restore();
  }
  if (out.tip2 && HEROES[opts.hero][0] === 'thief') {
    ctx.save(); ctx.fillStyle = '#ffd9a0'; ctx.shadowColor = '#ffb35c'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(out.tip2.x / scale, out.tip2.y / scale, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  const lx = W / 2 - H * 0.06, ly = H * 0.97 - H * 0.48 * 0.42;
  const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, H * 0.05); g.addColorStop(0, 'rgba(255,214,140,0.95)'); g.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, H * 0.05, 0, Math.PI * 2); ctx.fill();
}

function render(v, dt) {
  v.dt = dt;
  const k = v.style.pixel ? 1 / v.style.pixel : 1, scale = v.dpr * k, W = v.W, H = v.H;
  drawBg(lctx(v.L.bg, scale), W, H);
  const out = drawChars(v, lctx(v.L.chars, scale), W, H);
  drawFx(v, lctx(v.L.fx, scale), W, H, out, scale);
  if (v.style.shadow) drawGlow(lctx(v.L.glow, scale), W, H, out, scale);
  v.ctx.setTransform(1, 0, 0, 1, 0, 0);
  v.ctx.clearRect(0, 0, v.canvas.width, v.canvas.height);
  v.style.compose(v, v.L, scale);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * opts.speed;
  last = now;
  step(dt);
  for (const v of views) if (!v.paused && v.canvas.isConnected && v.canvas.offsetParent !== null) render(v, dt);
  requestAnimationFrame(loop);
}

// ---------- page UI ----------
function seg(id, items, get, set) {
  const el = document.getElementById(id);
  el.innerHTML = '';
  items.forEach(([val, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.val = String(val);
    b.addEventListener('click', () => { set(val); refresh(); });
    el.appendChild(b);
  });
  const refresh = () => [...el.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === String(get()))));
  refresh();
}

function readPick() { try { return localStorage.getItem(PICK_KEY); } catch (e) { return null; } }
function savePick(id) { try { localStorage.setItem(PICK_KEY, id); } catch (e) { /* ignore */ } }

function showPick() {
  const id = readPick();
  const s = STYLES.find(x => x.id === id);
  document.querySelectorAll('.card').forEach(c => c.classList.toggle('picked', c.dataset.style === id));
  document.querySelectorAll('.card .pick').forEach(b => { b.textContent = b.closest('.card').dataset.style === id ? '✓ My pick' : 'This one'; });
  const bar = document.getElementById('pickbar');
  bar.hidden = !s;
  if (s) document.getElementById('pickname').textContent = `${s.id} · ${s.name}`;
}

function openBig(style) {
  const dlg = document.getElementById('big');
  document.getElementById('big-title').textContent = `${style.id} · ${style.name}`;
  document.getElementById('big-blurb').textContent = style.blurb;
  const wrap = document.getElementById('big-stage');
  wrap.innerHTML = '<canvas aria-label="Large preview"></canvas>';
  const v = makeView(wrap.firstChild, style, true);
  dlg.hidden = false;
  document.getElementById('big-pick').onclick = () => { savePick(style.id); showPick(); };
  document.getElementById('big-close').onclick = () => { dlg.hidden = true; v.ro.disconnect(); views.splice(views.indexOf(v), 1); wrap.innerHTML = ''; };
}

function init() {
  seg('ctl-hero', HEROES.map((h, i) => [i, `${h[2]} ${h[3]}`]), () => opts.hero, v => { opts.hero = v; sim.n = 0; });
  seg('ctl-gear', [['none', 'No gear'], ['rare', 'Rare'], ['mythic', 'Mythic']], () => opts.gear, v => { opts.gear = v; });
  seg('ctl-kin', Object.entries(KIN_SETS).map(([k, v]) => [k, v[1]]), () => opts.kin, v => { opts.kin = v; canon.owned = KIN_SETS[v][0]; sim.kin.state = {}; });
  seg('ctl-speed', [[1, '1×'], [0.4, 'Slow-mo']], () => opts.speed, v => { opts.speed = v; });
  seg('ctl-auto', [[true, 'Auto attack'], [false, 'Paused']], () => opts.auto, v => { opts.auto = v; });
  document.getElementById('ctl-hit').addEventListener('click', attack);

  const grid = document.getElementById('grid');
  for (const style of STYLES) {
    const card = document.createElement('article');
    card.className = 'card'; card.dataset.style = style.id;
    card.innerHTML = `<button type="button" class="stage" aria-label="Watch ${style.name} large"><canvas></canvas><span class="zoom">⤢</span></button>
      <div class="meta"><div><div class="sname"><span class="letter">${style.id}</span>${style.name}</div><p>${style.blurb}</p></div>
      <button type="button" class="pick">This one</button></div>`;
    grid.appendChild(card);
    makeView(card.querySelector('canvas'), style);
    card.querySelector('.stage').addEventListener('click', () => openBig(style));
    card.querySelector('.pick').addEventListener('click', () => { savePick(style.id); showPick(); });
  }
  showPick();
  requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); });
  window.lab = { sim, views, opts, STYLES };
}

init();
