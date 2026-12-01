// Procedural hero, built on a small jointed rig (hips, knees, shoulders,
// elbows, head) so it can hold a fighting stance and animate smoothly.
// One rig draws both views: `back` on the battlefield (facing the enemy) and
// `front` for portraits. Every equipped item shows: its rarity, its material
// (the adjective in its name) and its shape (the noun in its name).
import { RARITIES, ITEM_NOUNS } from './data.js';

const RARITY_METAL = { common: '#a7a39c', rare: '#6fb7ff', epic: '#b884ff', mythic: '#ffb347' };
const MATERIAL = {
  Iron: '#a7a39c', Leather: '#8a5a3a', Worn: '#8f8578', Plain: '#bdb7ab',
  Steel: '#8fb8e8', Silver: '#d3dde9', Hardened: '#5f93d6', Fine: '#7fc0ff',
  Mithril: '#a99cff', Runed: '#9468ff', Starlit: '#cfa6ff', Gilded: '#e2b4f0',
  Dawnforged: '#ffb347', Everlit: '#ffd77a', Sunborn: '#ff8f3d', Kingsbane: '#ffc46b',
};
const CLOTH = { sword: '#7a4b2e', staff: '#3d3f8f', dagger: '#2f4a3a' };
const SKIN = '#f0c9a0';
const HAIR = { sword: '#5a3a22', staff: '#d9d4cc', dagger: '#1d1a1f' };

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = c => Math.max(0, Math.min(255, Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k))));
  return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.fill();
}

// Angles: 0 points down, +PI/2 toward the hero's right, PI straight up.
const dir = a => ({ x: Math.sin(a), y: Math.cos(a) });

// ---------------------------------------------------------------------------
// Poses. Each class has a combat-ready guard it returns to between attacks.
// a1/e1/b1: right shoulder angle, elbow bend, weapon angle (absolute).
// a2/e2/b2: the same for the left arm. stance: feet apart, crouch: knees bent,
// lean/twist: torso, lunge/jump: whole-body move toward the enemy.
// ---------------------------------------------------------------------------
export const BASE_POSE = {
  stance: 0.5, crouch: 0, lean: 0, twist: 0, head: 0,
  a1: 0.3, e1: 0.2, b1: 0.6, a2: -0.3, e2: -0.2, b2: -0.6,
  lunge: 0, jump: 0, alpha: 1, glow: 0, bladeLen: 1,
};
export const GUARD = {
  // sword held forward and up, off hand guarding
  sword: { ...BASE_POSE, stance: 0.7, crouch: 0.25, twist: 0.2, a1: 0.75, e1: 1.55, b1: 2.85, a2: -0.55, e2: -1.25, b2: -2.2 },
  // staff planted upright, off hand raised with a glow
  staff: { ...BASE_POSE, stance: 0.45, crouch: 0.1, twist: -0.1, a1: 0.55, e1: 1.25, b1: 3.12, a2: -0.65, e2: -1.25, b2: -2.2, glow: 0.3 },
  // low and ready, daggers in reverse grip
  dagger: { ...BASE_POSE, stance: 0.85, crouch: 0.5, lean: 0.03, a1: 0.65, e1: 1.45, b1: 0.75, a2: -0.65, e2: -1.45, b2: -0.75 },
};
export const IDLE_POSE = GUARD.sword; // kept for older callers

// ---------------------------------------------------------------------------
// Gear description from save state: rarity, material color and shape variant.
// ---------------------------------------------------------------------------
export function itemLook(it, family) {
  if (!it) return null;
  const words = (it.name || '').split(' ');
  const adj = words[0], noun = words.slice(1).join(' ');
  const nouns = (ITEM_NOUNS[it.slot] && (ITEM_NOUNS[it.slot][it.family || family] || ITEM_NOUNS[it.slot].sword)) || [];
  let v = nouns.indexOf(noun);
  if (v < 0) v = (it.id || 0) % 3;
  return { r: it.rarity, c: MATERIAL[adj] || RARITY_METAL[it.rarity] || '#a7a39c', v };
}

export function lookFromState(st) {
  const fam = { sword: 'sword', mage: 'staff', thief: 'dagger' }[st.hero.cls] || 'sword';
  const gear = {};
  for (const [slot, id] of Object.entries(st.equipped)) {
    const it = id != null ? st.inventory.find(x => x.id === id) : null;
    gear[slot] = itemLook(it, fam);
  }
  return { family: fam, adv: st.hero.adv, gear, prop: st.artStyle === 'C' ? { head: 1.6, leg: 0.62, arm: 0.85 } : null };
}

const bestRarity = g => Object.values(g).filter(Boolean).map(x => RARITIES.findIndex(r => r.id === x.r)).reduce((a, b) => Math.max(a, b), -1);

// ---------------------------------------------------------------------------
// Weapons: drawn along local +y from the hand. Returns the reach (units).
// ---------------------------------------------------------------------------
function drawWeapon(ctx, u, fam, adv, w, k = 1) {
  const m = w ? w.c : null;
  const v = w ? w.v : -1;
  const glow = w && (w.r === 'epic' || w.r === 'mythic');
  ctx.save();
  if (fam === 'staff') {
    // Staff (long, orb in prongs) / Wand (short, star) / Scepter (crystal crown)
    const L = (v === 1 ? 26 : v === 2 ? 40 : 48) * k;
    ctx.strokeStyle = v === 2 ? shade(m || '#c9a94a', -0.2) : '#6b4a2c'; ctx.lineWidth = (v === 1 ? 2.2 : 3) * u;
    ctx.beginPath(); ctx.moveTo(0, -12 * u); ctx.lineTo(0, L * u); ctx.stroke();
    if (v === 2) { ctx.fillStyle = shade(m, 0.3); for (const yy of [0.3, 0.6]) ctx.fillRect(-2.4 * u, L * yy * u, 4.8 * u, 2 * u); }
    const orb = adv === 'witch' ? '#8fe388' : m || '#9fd3ff';
    const oy = (L + 4) * u;
    if (glow) {
      const halo = ctx.createRadialGradient(0, oy, 0, 0, oy, 18 * u);
      halo.addColorStop(0, orb + 'aa'); halo.addColorStop(1, orb + '00');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, oy, 18 * u, 0, Math.PI * 2); ctx.fill();
    }
    if (v === 1) { ctx.fillStyle = orb; star(ctx, 0, oy - 1 * u, 5.5 * u); }
    else if (v === 2) {
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.moveTo(0, oy - 4 * u); ctx.lineTo(5 * u, oy + 3 * u); ctx.lineTo(0, oy + 11 * u); ctx.lineTo(-5 * u, oy + 3 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.moveTo(0, oy - 2 * u); ctx.lineTo(2 * u, oy + 3 * u); ctx.lineTo(0, oy + 6 * u); ctx.fill();
    } else {
      const og = ctx.createRadialGradient(0, oy, 0, 0, oy, 6 * u);
      og.addColorStop(0, '#ffffff'); og.addColorStop(0.45, orb); og.addColorStop(1, shade(orb, -0.4));
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, oy, 5.8 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = m ? shade(m, -0.25) : '#8a6a3a'; ctx.lineWidth = 1.6 * u;
      ctx.beginPath(); ctx.arc(0, oy, 7.5 * u, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    ctx.restore();
    return L + 4;
  }
  const blade = m || (fam === 'sword' ? '#9a7a55' : '#9a9a9a'); // no weapon: wooden practice sword / plain knife
  ctx.fillStyle = fam === 'dagger' ? '#3a2a22' : '#5a3a22';
  ctx.fillRect(-1.6 * u, -6 * u, 3.2 * u, 8 * u);                       // grip
  ctx.fillStyle = m ? shade(m, -0.35) : '#7a6a50';
  if (adv === 'samurai' && fam === 'sword') { ctx.beginPath(); ctx.ellipse(0, 2.5 * u, 4.5 * u, 1.6 * u, 0, 0, Math.PI * 2); ctx.fill(); }
  else if (fam === 'sword' && v === 2) { ctx.lineWidth = 1.5 * u; ctx.strokeStyle = ctx.fillStyle; ctx.beginPath(); ctx.arc(2 * u, -1 * u, 5 * u, -1.2, 1.6); ctx.stroke(); ctx.fillRect(-5 * u, 1.5 * u, 10 * u, 2.4 * u); }
  else ctx.fillRect((fam === 'dagger' ? -4 : v === 1 ? -9 : -7) * u, 1.5 * u, (fam === 'dagger' ? 8 : v === 1 ? 18 : 14) * u, 2.6 * u);
  if (glow) { ctx.shadowColor = m; ctx.shadowBlur = 12 * u; }
  ctx.fillStyle = blade;
  let len;
  ctx.beginPath();
  if (fam === 'dagger') {
    if (v === 1) { // Kris: wavy blade
      len = 22 * k; ctx.moveTo(-2.4 * u, 4 * u);
      for (let i = 0; i <= 4; i++) ctx.lineTo((i % 2 ? 1 : -1) * 2.2 * u - 0.6 * u, (4 + i * (len - 6) / 4) * u);
      ctx.lineTo(0, len * u);
      for (let i = 4; i >= 0; i--) ctx.lineTo((i % 2 ? 1 : -1) * 2.2 * u + 1.8 * u, (4 + i * (len - 6) / 4) * u);
    } else if (v === 2) { len = 27 * k; ctx.moveTo(-1.2 * u, 4 * u); ctx.lineTo(1.2 * u, 4 * u); ctx.lineTo(0, len * u); } // Stiletto
    else { len = 20 * k; ctx.moveTo(-2.4 * u, 4 * u); ctx.lineTo(2.4 * u, 4 * u); ctx.lineTo(0, len * u); }
  } else if (adv === 'samurai' || v === 2) { // katana / saber: curved
    len = (adv === 'samurai' ? 46 : 40) * k;
    ctx.moveTo(-1.8 * u, 4 * u); ctx.quadraticCurveTo(6 * u, len * 0.55 * u, 3 * u, len * u); ctx.quadraticCurveTo(1.6 * u, len * 0.55 * u, 1.8 * u, 4 * u);
  } else if (v === 1) { // Broadsword: wide and heavy
    len = 36 * k; ctx.moveTo(-4.2 * u, 4 * u); ctx.lineTo(4.2 * u, 4 * u); ctx.lineTo(4 * u, (len - 6) * u); ctx.lineTo(0, len * u); ctx.lineTo(-4 * u, (len - 6) * u);
  } else { // Longsword (or wooden practice sword)
    len = (m ? (adv === 'crusader' ? 46 : 42) : 34) * k;
    ctx.moveTo(-2.7 * u, 4 * u); ctx.lineTo(2.7 * u, 4 * u); ctx.lineTo(2.7 * u, (len - 5) * u); ctx.lineTo(0, len * u); ctx.lineTo(-2.7 * u, (len - 5) * u);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  if (m) { ctx.fillStyle = shade(blade, 0.5); ctx.fillRect(-0.5 * u, 7 * u, 1 * u, (len - 12) * u); }
  ctx.restore();
  return len;
}

// ---------------------------------------------------------------------------
// The rig.
// ---------------------------------------------------------------------------
export function drawHeroRig(ctx, x, y, H, look, pose, t, view = 'back') {
  const u = H / 100;
  const fam = look.family || 'sword';
  const adv = look.adv;
  const g = look.gear || {};
  const p = { ...(GUARD[fam] || BASE_POSE), ...pose };
  // optional proportions (used by the Art Lab's Chibi style); defaults = game look
  const PR = { head: 1, leg: 1, arm: 1, ...(look.prop || {}) };
  const back = view === 'back';
  const out = { tip: null, grip: null, tip2: null, orb: null };
  const breath = Math.sin(t * 2.4);
  const armor = g.armor, helm = g.helmet, boots = g.boots, wpn = g.weapon;
  const cloth = CLOTH[fam];
  const pants = shade(cloth, -0.45);

  ctx.save();
  ctx.globalAlpha *= p.alpha;
  ctx.translate(x, y);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // ground shadow (stays on the ground during jumps)
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, (20 + p.stance * 8) * u, 6 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -p.jump * 18 * u);

  const best = bestRarity(g);
  if (best >= 2) {
    const col = best === 3 ? '255,179,71' : '184,132,255';
    const a = ctx.createRadialGradient(0, -50 * u, 5 * u, 0, -50 * u, 62 * u);
    a.addColorStop(0, `rgba(${col},${0.2 + 0.06 * breath})`); a.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = a; ctx.fillRect(-62 * u, -112 * u, 124 * u, 124 * u);
  }

  // Front view is the same rig mirrored, so the hero's right hand is on screen left.
  if (!back) ctx.scale(-1, 1);

  // --- legs (two-bone IK from hip to foot) ---
  const hipY = -(47 * PR.leg - 4 * p.stance - 7 * p.crouch - breath * 0.5) * u;
  const footX = (6 + 7 * p.stance) * u;
  const L = 23.5 * u * PR.leg;
  const legs = [];
  for (const side of [-1, 1]) {
    const hx = side * 6 * u, fx = side * footX, fy = 0;
    const dx = fx - hx, dy = fy - hipY, d = Math.hypot(dx, dy);
    const h = Math.sqrt(Math.max(0, L * L - (d / 2) * (d / 2)));
    const mx = (hx + fx) / 2, my = (hipY + fy) / 2;
    const nx = -dy / d, ny = dx / d; // perpendicular
    const s = side * (nx >= 0 ? 1 : -1);
    // knees splay only a little outward: most of the bend reads as depth
    legs.push({ hx, hy: hipY, kx: mx + nx * h * s * 0.45, ky: my + ny * h * s * 0.45 - h * 0.15, fx, fy, side });
  }
  // cape behind the body in front view
  const capeCol = { crusader: '#e9e2d0', samurai: '#7d1f2a', wizard: '#2a2470', witch: '#2b1836', assassin: '#151217', trickster: '#8a2a5a' }[adv]
    || (fam === 'dagger' ? '#22302a' : null);

  // body frame: hips -> torso
  const drawLegs = () => {
    for (const l of legs) {
      ctx.strokeStyle = pants; ctx.lineWidth = 8.5 * u;
      ctx.beginPath(); ctx.moveTo(l.hx, l.hy); ctx.lineTo(l.kx, l.ky); ctx.lineTo(l.fx, l.fy - 5 * u); ctx.stroke();
      // boots: Greaves/Slippers/Treads (v0) standard, (v1) tall with knee cop, (v2) low shoes
      const bc = boots ? boots.c : '#2e221c';
      const tall = boots ? (boots.v === 1 ? 17 : boots.v === 2 ? 7 : 12) : 8;
      ctx.strokeStyle = shade(bc, -0.15); ctx.lineWidth = 9.5 * u;
      const bt = Math.min(1, tall * u / Math.hypot(l.kx - l.fx, l.ky - l.fy));
      ctx.beginPath(); ctx.moveTo(l.fx + (l.kx - l.fx) * bt, l.fy + (l.ky - l.fy) * bt); ctx.lineTo(l.fx, l.fy - 4 * u); ctx.stroke();
      ctx.fillStyle = shade(bc, -0.25);
      rr(ctx, l.fx - 5.5 * u, -6 * u, 11 * u, 6 * u, 2.5 * u); ctx.fill();
      if (boots && boots.v === 1) { ctx.fillStyle = shade(bc, 0.35); ctx.beginPath(); ctx.arc(l.kx, l.ky, 4 * u, 0, Math.PI * 2); ctx.fill(); }
      if (boots && boots.r !== 'common') { ctx.fillStyle = shade(bc, 0.4); ctx.fillRect(l.fx - 5 * u, -7 * u, 10 * u, 1.6 * u); }
    }
  };

  const sway = Math.sin(t * 2.6) * 2.5 * u - p.lean * 28 * u - p.lunge * 10 * u;
  const drawCape = (front) => {
    if (!capeCol) return;
    const len = fam === 'dagger' && !adv ? 8 : 34;
    ctx.fillStyle = front ? capeCol : shade(capeCol, -0.3);
    ctx.beginPath();
    ctx.moveTo(-15 * u, -29 * u); ctx.lineTo(15 * u, -29 * u);
    ctx.quadraticCurveTo(22 * u, 0, 21 * u + sway, len * u);
    if (adv === 'assassin') { for (let i = 1; i < 6; i++) ctx.lineTo(21 * u + sway - i * 8.4 * u, (len + (i % 2 ? -4 : 0)) * u); }
    else ctx.quadraticCurveTo(sway, (len + 4) * u, -21 * u + sway, len * u);
    ctx.quadraticCurveTo(-22 * u, 0, -15 * u, -29 * u);
    ctx.fill();
    if (!front) return;
    ctx.fillStyle = shade(capeCol, -0.25); ctx.fillRect(-15 * u, -31 * u, 30 * u, 3 * u);
    const ex = sway * 0.35;
    if (adv === 'crusader') { ctx.fillStyle = '#c0283b'; ctx.fillRect(-2 * u + ex, -22 * u, 4 * u, 26 * u); ctx.fillRect(-9 * u + ex, -14 * u, 18 * u, 4 * u); }
    if (adv === 'samurai') { ctx.strokeStyle = '#f2d48a'; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.arc(ex, -10 * u, 6 * u, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(ex, -10 * u, 2.5 * u, 0, Math.PI * 2); ctx.stroke(); }
    if (adv === 'wizard') { ctx.fillStyle = '#ffe58a'; star(ctx, -6 * u + ex, -14 * u, 2.6 * u); star(ctx, 5 * u + ex, 0, 2 * u); star(ctx, -2 * u + ex * 1.4, 14 * u, 1.6 * u); }
    if (adv === 'witch') { ctx.fillStyle = '#5a7a3a'; ctx.fillRect(3 * u + ex, 2 * u, 7 * u, 6 * u); }
    if (adv === 'trickster') { ctx.fillStyle = '#ffcf5c'; for (const [dx, dy] of [[-6, -14], [5, -4], [-3, 10]]) { const cx = dx * u + ex, cy = dy * u; ctx.beginPath(); ctx.moveTo(cx, cy - 3 * u); ctx.lineTo(cx + 3 * u, cy); ctx.lineTo(cx, cy + 3 * u); ctx.lineTo(cx - 3 * u, cy); ctx.fill(); } }
  };

  if (!back) { ctx.save(); ctx.translate(0, hipY); ctx.rotate(p.lean); drawCape(false); ctx.restore(); }
  drawLegs();

  // --- torso (pivots at the hips) ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(p.lean);
  const tw = p.twist;
  const shY = -29 * u + breath * 0.4 * u;
  const shL = { x: (-16 + tw * 2.5) * u, y: shY }, shR = { x: (16 + tw * 3.5) * u, y: shY };
  // robe skirt (mage) hangs over the legs
  const armC = armor ? armor.c : cloth;
  if (fam === 'staff') {
    ctx.fillStyle = armor ? shade(armC, -0.3) : cloth;
    ctx.beginPath(); ctx.moveTo(-12 * u, -4 * u); ctx.lineTo(12 * u, -4 * u);
    ctx.lineTo((19 + p.stance * 4) * u, (34 - p.crouch * 8) * u); ctx.lineTo(-(19 + p.stance * 4) * u, (34 - p.crouch * 8) * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = armor ? shade(armC, 0.35) : '#c9a94a';
    ctx.fillRect(-(19 + p.stance * 4) * u, (31 - p.crouch * 8) * u, (38 + p.stance * 8) * u, 3 * u);
  }
  // torso shape: tapered from waist to shoulders, twisting with the swing
  ctx.fillStyle = shade(armor ? armC : cloth, -0.22);
  ctx.beginPath();
  ctx.moveTo(-11 * u, 2 * u); ctx.lineTo(11 * u, 2 * u);
  ctx.lineTo(shR.x + 1 * u, shR.y + 3 * u); ctx.quadraticCurveTo((shR.x + shL.x) / 2, shY - 5 * u, shL.x - 1 * u, shL.y + 3 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(armor ? armC : cloth, armor ? 0.1 : 0.04);
  ctx.beginPath();
  ctx.moveTo(-8 * u, -1 * u); ctx.lineTo(8 * u, -1 * u); ctx.lineTo(shR.x - 3 * u, shY + 5 * u); ctx.lineTo(shL.x + 3 * u, shY + 5 * u); ctx.closePath(); ctx.fill();
  // armor details by shape variant
  const midX = (shL.x + shR.x) / 2;
  if (armor) {
    const dk = shade(armC, -0.5), lt = shade(armC, 0.4);
    if (fam === 'sword') {
      if (armor.v === 1) { // Hauberk: chainmail rings
        ctx.fillStyle = dk;
        for (let yy = -24; yy < 0; yy += 3.2) for (let xx = -9; xx <= 9; xx += 3.2) ctx.fillRect((xx + (yy % 6 ? 1.6 : 0)) * u + midX * 0.3, yy * u, 1 * u, 1 * u);
      } else { // Cuirass / Plate: ridge and bands
        ctx.strokeStyle = dk; ctx.lineWidth = 1.3 * u;
        ctx.beginPath(); ctx.moveTo(midX * 0.6, shY + 4 * u); ctx.lineTo(0, -1 * u); ctx.stroke();
        for (const yy of [-19, -10]) { ctx.beginPath(); ctx.moveTo(-10 * u, yy * u); ctx.lineTo(10 * u, yy * u); ctx.stroke(); }
      }
      if (armor.v === 2) { ctx.fillStyle = lt; ctx.beginPath(); ctx.ellipse(shL.x, shL.y + 1 * u, 7.5 * u, 5.5 * u, 0, 0, Math.PI * 2); ctx.ellipse(shR.x, shR.y + 1 * u, 7.5 * u, 5.5 * u, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (fam === 'staff') {
      if (armor.v === 1) { ctx.strokeStyle = lt; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(shL.x + 2 * u, shY + 3 * u); ctx.lineTo(10 * u, 0); ctx.stroke(); } // Vestment sash
      if (armor.v === 2) { ctx.fillStyle = lt; ctx.beginPath(); ctx.moveTo(shL.x - 3 * u, shY + 2 * u); ctx.lineTo(shR.x + 3 * u, shY + 2 * u); ctx.lineTo(shR.x - 2 * u, shY + 11 * u); ctx.lineTo(shL.x + 2 * u, shY + 11 * u); ctx.closePath(); ctx.fill(); } // Mantle
    } else {
      ctx.strokeStyle = dk; ctx.lineWidth = 2.2 * u;
      if (armor.v === 1) { ctx.beginPath(); ctx.moveTo(shL.x + 3 * u, shY + 4 * u); ctx.lineTo(9 * u, -1 * u); ctx.moveTo(shR.x - 3 * u, shY + 4 * u); ctx.lineTo(-9 * u, -1 * u); ctx.stroke(); } // Leathers: X straps
      else if (armor.v === 2) { ctx.fillStyle = shade(cloth, 0.15); ctx.fillRect(-2.5 * u, shY + 4 * u, 5 * u, (-shY / u - 5) * u); } // Vest over shirt
      else { ctx.beginPath(); ctx.moveTo(0, shY + 4 * u); ctx.lineTo(0, -1 * u); ctx.stroke(); } // Jerkin seams
    }
    if (armor.r === 'epic' || armor.r === 'mythic') { ctx.strokeStyle = shade(armC, 0.55); ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(-11 * u, 1 * u); ctx.lineTo(11 * u, 1 * u); ctx.stroke(); }
  }
  // belt + lantern on the left hip
  ctx.fillStyle = '#2a1f1a'; ctx.fillRect(-11.5 * u, -3 * u, 23 * u, 4 * u);
  const lx = -12 * u, ly = 5 * u;
  const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 11 * u);
  lg.addColorStop(0, `rgba(255,214,140,${0.8 + 0.15 * Math.sin(t * 9)})`); lg.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 11 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffdf9a'; rr(ctx, lx - 2.5 * u, ly - 3.5 * u, 5 * u, 7 * u, 1.5 * u); ctx.fill();

  if (back) drawCape(true);

  // --- head ---
  const headX = midX * 0.85 + Math.sin(p.lean) * 2 * u, headY = shY - 12 * u * PR.head;
  ctx.fillStyle = shade(SKIN, -0.12); ctx.fillRect(headX - 3.5 * u, shY - 5 * u, 7 * u, 6 * u);
  drawHead(ctx, u, headX, headY, fam, adv, helm, back, t, PR.head);

  // --- arms ---
  const sleeveC = armor && fam !== 'staff' ? shade(armC, -0.12) : shade(cloth, -0.08);
  const armPts = (sh, a, e) => {
    const d1 = dir(a), el = { x: sh.x + d1.x * 13 * u * PR.arm, y: sh.y + d1.y * 13 * u * PR.arm };
    const d2 = dir(a + e), hand = { x: el.x + d2.x * 13 * u * PR.arm, y: el.y + d2.y * 13 * u * PR.arm };
    return { el, hand };
  };
  const point = (lx2, ly2) => { const m = ctx.getTransform(); const q = m.transformPoint(new DOMPoint(lx2, ly2)); return { x: q.x, y: q.y }; };
  const drawArm = (sh, a, e, b, weaponFn) => {
    const { el, hand } = armPts(sh, a, e);
    ctx.strokeStyle = sleeveC; ctx.lineWidth = 7.5 * u;
    ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(el.x, el.y); ctx.stroke();
    ctx.lineWidth = 6.5 * u;
    ctx.beginPath(); ctx.moveTo(el.x, el.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
    if (armor && fam === 'sword') { // gauntlet and pauldron
      ctx.strokeStyle = shade(armC, 0.15); ctx.lineWidth = 7 * u;
      ctx.beginPath(); ctx.moveTo(el.x + (hand.x - el.x) * 0.55, el.y + (hand.y - el.y) * 0.55); ctx.lineTo(hand.x, hand.y); ctx.stroke();
      ctx.fillStyle = shade(armC, 0.25); ctx.beginPath(); ctx.arc(sh.x, sh.y, 5.5 * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(hand.x, hand.y, 3.6 * u, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(-b);
    const r = weaponFn ? weaponFn() : null;
    ctx.restore();
    return r;
  };

  const offFn = () => {
    if (adv === 'crusader') {
      // kite shield; we see its painted face from the front, its straps from behind
      const rim = armor ? armor.c : '#b9b2a6';
      ctx.rotate(Math.PI);
      ctx.fillStyle = shade(rim, -0.05);
      ctx.beginPath(); ctx.moveTo(-10 * u, -9 * u); ctx.lineTo(10 * u, -9 * u); ctx.lineTo(9 * u, 8 * u); ctx.lineTo(0, 19 * u); ctx.lineTo(-9 * u, 8 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = back ? '#6a4a2c' : '#e9e2d0';
      ctx.beginPath(); ctx.moveTo(-7.5 * u, -6.5 * u); ctx.lineTo(7.5 * u, -6.5 * u); ctx.lineTo(6.5 * u, 7 * u); ctx.lineTo(0, 15.5 * u); ctx.lineTo(-6.5 * u, 7 * u); ctx.closePath(); ctx.fill();
      if (back) { ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-7 * u, -1 * u, 14 * u, 2.2 * u); }
      else { ctx.fillStyle = '#c0283b'; ctx.fillRect(-1.2 * u, -5 * u, 2.4 * u, 18 * u); ctx.fillRect(-6 * u, 0, 12 * u, 2.4 * u); }
      return null;
    }
    if (fam === 'dagger') { const len = drawWeapon(ctx, u, 'dagger', adv, wpn, p.bladeLen); return point(0, len * u); }
    if (fam === 'staff' && p.glow > 0.05) {
      const col = adv === 'witch' ? '143,227,136' : '200,170,255';
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, 12 * u * p.glow);
      gg.addColorStop(0, `rgba(${col},.95)`); gg.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, 12 * u * p.glow, 0, Math.PI * 2); ctx.fill();
    }
    return null;
  };
  out.tip2 = drawArm(shL, p.a2, p.e2, p.b2, offFn);
  out.tip = drawArm(shR, p.a1, p.e1, p.b1, () => {
    out.grip = point(0, 6 * u);
    const len = drawWeapon(ctx, u, fam, adv, wpn, p.bladeLen);
    if (fam === 'staff') { out.orb = point(0, len * u); if (p.glow > 0.3) { const gg = ctx.createRadialGradient(0, len * u, 0, 0, len * u, 16 * u * p.glow); gg.addColorStop(0, 'rgba(230,210,255,.8)'); gg.addColorStop(1, 'rgba(160,120,255,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, len * u, 16 * u * p.glow, 0, Math.PI * 2); ctx.fill(); } }
    return point(0, len * u);
  });
  if (g.ring) {
    const { hand } = armPts(shR, p.a1, p.e1);
    ctx.fillStyle = g.ring.c; ctx.shadowColor = g.ring.c; ctx.shadowBlur = 6 * u;
    ctx.beginPath(); ctx.arc(hand.x + 1.5 * u, hand.y, 1.6 * u, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
  ctx.restore();
  return out;
}

function drawHead(ctx, u, hx, hy, fam, adv, helm, back, t, scale = 1) {
  ctx.save();
  ctx.translate(hx, hy);
  if (scale !== 1) ctx.scale(scale, scale);
  // ears
  ctx.fillStyle = SKIN;
  ctx.beginPath(); ctx.arc(-9.8 * u, 1 * u, 2.4 * u, 0, Math.PI * 2); ctx.arc(9.8 * u, 1 * u, 2.4 * u, 0, Math.PI * 2); ctx.fill();
  // head
  ctx.fillStyle = back ? HAIR[fam] : SKIN;
  ctx.beginPath(); ctx.arc(0, 0, 10 * u, 0, Math.PI * 2); ctx.fill();
  if (!back) {
    ctx.fillStyle = HAIR[fam]; ctx.beginPath(); ctx.arc(0, -2 * u, 10.5 * u, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2a1c18';
    ctx.beginPath(); ctx.arc(-3.5 * u, 1 * u, 1.3 * u, 0, Math.PI * 2); ctx.arc(3.5 * u, 1 * u, 1.3 * u, 0, Math.PI * 2); ctx.fill();
  } else if (fam === 'staff') { ctx.fillStyle = HAIR.staff; ctx.beginPath(); ctx.moveTo(-9 * u, 2 * u); ctx.lineTo(9 * u, 2 * u); ctx.lineTo(7 * u, 14 * u); ctx.lineTo(-7 * u, 14 * u); ctx.fill(); }
  else if (fam === 'sword') { ctx.fillStyle = shade(HAIR.sword, -0.3); ctx.beginPath(); ctx.arc(0, 8 * u, 3 * u, 0, Math.PI * 2); ctx.fill(); }

  if (!helm) {
    if (fam === 'dagger') { ctx.strokeStyle = '#8a2a3a'; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.moveTo(3 * u, 7 * u); ctx.quadraticCurveTo(12 * u, 10 * u + Math.sin(t * 6) * 2 * u, 18 * u, 12 * u + Math.sin(t * 6 + 1) * 3 * u); ctx.stroke(); }
    ctx.restore();
    return;
  }
  const m = helm.c, dark = shade(m, -0.38), light = shade(m, 0.32);
  if (fam === 'sword') {
    // Helm (v0) round with visor, Barbute (v1) tall T-slit, Sallet (v2) swept tail
    ctx.fillStyle = m;
    ctx.beginPath(); ctx.arc(0, -1 * u, (helm.v === 1 ? 12 : 11.5) * u, Math.PI, 0); ctx.lineTo(11.5 * u, (helm.v === 1 ? 9 : 5) * u); ctx.lineTo(-11.5 * u, (helm.v === 1 ? 9 : 5) * u); ctx.closePath(); ctx.fill();
    if (helm.v === 2) { ctx.beginPath(); ctx.moveTo(-11 * u, 3 * u); ctx.lineTo(11 * u, 3 * u); ctx.lineTo(15 * u, 9 * u); ctx.lineTo(-15 * u, 9 * u); ctx.closePath(); ctx.fill(); }
    if (back) { ctx.fillStyle = light; ctx.fillRect(-1.2 * u, -12 * u, 2.4 * u, 14 * u); ctx.fillStyle = dark; ctx.fillRect(-11 * u, 3 * u, 22 * u, 2.5 * u); }
    else if (helm.v === 1) { ctx.fillStyle = '#1a1214'; ctx.fillRect(-6 * u, -1 * u, 12 * u, 2.4 * u); ctx.fillRect(-1.5 * u, -1 * u, 3 * u, 9 * u); }
    else { ctx.fillStyle = dark; ctx.fillRect(-8 * u, 0, 16 * u, 2 * u); }
    if (adv === 'samurai') {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2 * u;
      ctx.beginPath(); ctx.moveTo(-11 * u, -20 * u); ctx.quadraticCurveTo(0, -6 * u, 11 * u, -20 * u); ctx.stroke();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-12 * u, 4 * u); ctx.lineTo(-17 * u, 12 * u); ctx.lineTo(17 * u, 12 * u); ctx.lineTo(12 * u, 4 * u); ctx.fill();
    }
    if (adv === 'crusader') { ctx.fillStyle = m; ctx.fillRect(-11.5 * u, -12 * u, 23 * u, 21 * u); ctx.fillStyle = '#c0283b'; ctx.fillRect(-1.2 * u, -12 * u, 2.4 * u, 12 * u); ctx.fillRect(-6 * u, -8 * u, 12 * u, 2.4 * u); if (!back) { ctx.fillStyle = '#1a1214'; ctx.fillRect(-8 * u, 1 * u, 16 * u, 2 * u); } }
  } else if (fam === 'staff') {
    if (helm.v === 2) { // Circlet: a band and a gem
      ctx.fillStyle = m; ctx.fillRect(-10.5 * u, -4 * u, 21 * u, 2.6 * u);
      if (!back) { ctx.fillStyle = shade(m, 0.5); ctx.beginPath(); ctx.arc(0, -3 * u, 2.2 * u, 0, Math.PI * 2); ctx.fill(); }
    } else if (helm.v === 1) { // Hood
      ctx.fillStyle = shade(m, -0.15);
      ctx.beginPath(); ctx.arc(0, 0, 12.5 * u, Math.PI * 1.02, Math.PI * -0.02); ctx.lineTo(13 * u, 12 * u); ctx.lineTo(-13 * u, 12 * u); ctx.closePath(); ctx.fill();
      if (!back) { ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, 1.5 * u, 7.5 * u, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2a1c18'; ctx.beginPath(); ctx.arc(-3 * u, 1.5 * u, 1.2 * u, 0, Math.PI * 2); ctx.arc(3 * u, 1.5 * u, 1.2 * u, 0, Math.PI * 2); ctx.fill(); }
    } else { // Hat
      const tall = adv === 'wizard' ? 34 : 24, brim = adv === 'witch' ? 21 : 15, tip = adv === 'witch' ? -12 : -3;
      ctx.fillStyle = m;
      ctx.beginPath(); ctx.ellipse(0, -5 * u, brim * u, 3.5 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-11 * u, -5 * u); ctx.lineTo(11 * u, -5 * u); ctx.lineTo(tip * u + Math.sin(t * 2) * u, -(5 + tall) * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark; ctx.fillRect(-11 * u, -9 * u, 22 * u, 3 * u);
    }
    if (adv === 'wizard') { ctx.fillStyle = '#ffe58a'; star(ctx, -2 * u, helm.v === 0 ? -24 * u : -14 * u, 2.5 * u); }
  } else {
    if (helm.v === 2) { // Mask: bandana knot + eye mask
      ctx.fillStyle = m; ctx.fillRect(-10.5 * u, -3 * u, 21 * u, 4 * u);
      ctx.strokeStyle = m; ctx.lineWidth = 2.4 * u;
      if (back) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8 * u, 4 * u + Math.sin(t * 6) * 2 * u, 15 * u, 6 * u); ctx.stroke(); }
      else { ctx.fillStyle = '#151217'; ctx.fillRect(-8 * u, -1 * u, 16 * u, 3.5 * u); ctx.fillStyle = '#fff'; ctx.fillRect(-5 * u, 0, 2 * u, 1.2 * u); ctx.fillRect(3 * u, 0, 2 * u, 1.2 * u); }
    } else { // Cowl (v0) / Hood with scarf (v1)
      ctx.fillStyle = m;
      ctx.beginPath(); ctx.arc(0, 0, 12.5 * u, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6 * u, 4 * u); ctx.lineTo(6 * u, 4 * u); ctx.lineTo(0, 15 * u); ctx.fill();
      if (!back) {
        ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 1 * u, 9 * u, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, 2 * u, 7.5 * u, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a1c18'; ctx.beginPath(); ctx.arc(-3 * u, 1 * u, 1.2 * u, 0, Math.PI * 2); ctx.arc(3 * u, 1 * u, 1.2 * u, 0, Math.PI * 2); ctx.fill();
      }
      if (helm.v === 1) { ctx.fillStyle = shade(m, 0.25); if (!back) ctx.fillRect(-7.5 * u, 4 * u, 15 * u, 5 * u); ctx.strokeStyle = shade(m, 0.25); ctx.lineWidth = 2.4 * u; ctx.beginPath(); ctx.moveTo(4 * u, 9 * u); ctx.quadraticCurveTo(12 * u, 12 * u + Math.sin(t * 6) * 2 * u, 18 * u, 14 * u); ctx.stroke(); }
    }
    if (adv === 'assassin' && !back) { ctx.fillStyle = '#151217'; ctx.fillRect(-7.5 * u, 3.5 * u, 15 * u, 6 * u); }
    if (adv === 'trickster') { ctx.strokeStyle = '#ff6fa8'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(6 * u, -10 * u); ctx.quadraticCurveTo(18 * u, -24 * u, 22 * u, -12 * u + Math.sin(t * 4) * u); ctx.stroke(); }
  }
  ctx.restore();
}

// Portrait (front view) in the guard stance.
export function drawHero(ctx, x, y, H, look, anim = 0, t = 0) {
  return drawHeroRig(ctx, x, y, H, look, GUARD[look.family] || BASE_POSE, t, 'front');
}

// Battlefield (back view).
export function drawHeroBack(ctx, x, y, H, look, pose, t = 0) {
  return drawHeroRig(ctx, x, y, H, look, pose || GUARD[look.family], t, 'back');
}
