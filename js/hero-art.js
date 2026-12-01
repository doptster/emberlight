// Procedural hero sprite. Draws the chosen class with whatever gear is
// equipped: helmet, armor, boots and weapon all show on the body, tinted by
// rarity. Used by the battlefield and the gear paper doll.
import { RARITIES } from './data.js';

const RARITY_METAL = { common: '#a7a39c', rare: '#6fb7ff', epic: '#b884ff', mythic: '#ffb347' };
const CLOTH = { sword: '#7a4b2e', staff: '#3d3f8f', dagger: '#2f4a3a' };
const SKIN = '#f0c9a0';
const HAIR = { sword: '#5a3a22', staff: '#d9d4cc', dagger: '#1d1a1f' };

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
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

// look: { family: 'sword'|'staff'|'dagger', adv: string|null, gear: {weapon, helmet, armor, boots, ring} rarities or null }
// anim: 0 = rest, 0..1 = attack swing progress. t: time for idle bob.
export function drawHero(ctx, x, y, H, look, anim = 0, t = 0) {
  const u = H / 100;
  const fam = look.family || 'sword';
  const adv = look.adv;
  const g = look.gear || {};
  const metal = id => (g[id] ? RARITY_METAL[g[id]] : null);
  const bob = Math.sin(t * 2.2) * 1.2 * u;

  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, 26 * u, 6 * u, 0, 0, Math.PI * 2); ctx.fill();

  // mythic aura
  const best = Object.values(g).filter(Boolean).map(r => RARITIES.findIndex(x => x.id === r)).reduce((a, b) => Math.max(a, b), -1);
  if (best >= 2) {
    const col = best === 3 ? '255,179,71' : '184,132,255';
    const a = ctx.createRadialGradient(0, -50 * u, 5 * u, 0, -50 * u, 60 * u);
    a.addColorStop(0, `rgba(${col},.28)`); a.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = a; ctx.fillRect(-60 * u, -110 * u, 120 * u, 120 * u);
  }

  ctx.translate(0, bob);

  // cape (advanced classes)
  const capeCol = { crusader: '#e9e2d0', samurai: '#7d1f2a', wizard: '#2a2470', witch: '#2b1836', assassin: '#151217', trickster: '#8a2a5a' }[adv];
  if (capeCol) {
    ctx.fillStyle = shade(capeCol, -0.25);
    ctx.beginPath();
    ctx.moveTo(-15 * u, -62 * u); ctx.lineTo(15 * u, -62 * u);
    ctx.quadraticCurveTo(24 * u, -30 * u, 20 * u, -6 * u + Math.sin(t * 3) * 2 * u);
    ctx.lineTo(-20 * u, -6 * u - Math.sin(t * 3) * 2 * u);
    ctx.quadraticCurveTo(-24 * u, -30 * u, -15 * u, -62 * u);
    ctx.fill();
  }

  // boots
  const bootM = metal('boots');
  for (const side of [-1, 1]) {
    const bx = side * 8 * u - 5 * u;
    ctx.fillStyle = bootM ? shade(bootM, -0.15) : '#3a2a22';
    rr(ctx, bx, (bootM ? -14 : -8) * u, 10 * u, (bootM ? 14 : 8) * u, 2.5 * u); ctx.fill();
    if (bootM) { ctx.fillStyle = shade(bootM, 0.35); ctx.fillRect(bx, -14 * u, 10 * u, 2 * u); }
  }

  // legs
  ctx.fillStyle = shade(CLOTH[fam], -0.35);
  ctx.fillRect(-12 * u, -34 * u, 9 * u, (bootM ? 21 : 27) * u);
  ctx.fillRect(3 * u, -34 * u, 9 * u, (bootM ? 21 : 27) * u);

  // body / armor
  const armM = metal('armor');
  if (fam === 'staff') {
    // robe: long and flared
    const base = armM ? shade(armM, -0.25) : CLOTH.staff;
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.moveTo(-13 * u, -62 * u); ctx.lineTo(13 * u, -62 * u);
    ctx.lineTo(19 * u, -10 * u); ctx.lineTo(-19 * u, -10 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = armM ? shade(armM, 0.35) : '#c9a94a';
    ctx.fillRect(-19 * u, -13 * u, 38 * u, 3 * u);
    ctx.fillRect(-1.5 * u, -60 * u, 3 * u, 48 * u);
  } else {
    const base = armM ? armM : CLOTH[fam];
    ctx.fillStyle = shade(base, -0.2);
    rr(ctx, -15 * u, -63 * u, 30 * u, 32 * u, 5 * u); ctx.fill();
    ctx.fillStyle = shade(base, armM ? 0.15 : 0.05);
    rr(ctx, -13 * u, -61 * u, 14 * u, 27 * u, 4 * u); ctx.fill();
    if (armM && fam === 'sword') {
      // plate: pauldrons and plate lines
      ctx.fillStyle = shade(armM, 0.3);
      ctx.beginPath(); ctx.arc(-15 * u, -60 * u, 6 * u, 0, Math.PI * 2); ctx.arc(15 * u, -60 * u, 6 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = shade(armM, -0.45); ctx.lineWidth = 1.2 * u;
      for (const yy of [-52, -44]) { ctx.beginPath(); ctx.moveTo(-12 * u, yy * u); ctx.lineTo(12 * u, yy * u); ctx.stroke(); }
    }
    if (fam === 'dagger') {
      // leather straps
      ctx.strokeStyle = armM ? shade(armM, -0.5) : '#1a2a20'; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.moveTo(-13 * u, -61 * u); ctx.lineTo(13 * u, -36 * u); ctx.stroke();
      ctx.fillStyle = '#2a1f1a'; ctx.fillRect(-15 * u, -36 * u, 30 * u, 4 * u);
    }
    if (adv === 'crusader') {
      ctx.fillStyle = '#c0283b';
      ctx.fillRect(-2 * u, -58 * u, 4 * u, 20 * u); ctx.fillRect(-8 * u, -52 * u, 16 * u, 4 * u);
    }
  }
  // belt lantern: the Lightbearer's ember
  const lx = -14 * u, ly = -30 * u;
  const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 9 * u);
  lg.addColorStop(0, 'rgba(255,214,140,.9)'); lg.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 9 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffdf9a'; rr(ctx, lx - 2.5 * u, ly - 3.5 * u, 5 * u, 7 * u, 1.5 * u); ctx.fill();

  // off arm (left, screen-left) at the side
  ctx.strokeStyle = armM && fam !== 'staff' ? shade(armM, -0.1) : shade(CLOTH[fam], -0.1);
  ctx.lineWidth = 7 * u;
  ctx.beginPath(); ctx.moveTo(-15 * u, -58 * u); ctx.lineTo(-20 * u, -38 * u); ctx.stroke();
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(-20 * u, -36 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill();
  if (adv === 'crusader') {
    // kite shield on the off arm
    const sm = metal('armor') || '#b9b2a6';
    ctx.fillStyle = shade(sm, -0.1);
    ctx.beginPath(); ctx.moveTo(-31 * u, -52 * u); ctx.lineTo(-17 * u, -52 * u); ctx.lineTo(-18 * u, -36 * u); ctx.lineTo(-24 * u, -26 * u); ctx.lineTo(-30 * u, -36 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c0283b'; ctx.fillRect(-25 * u, -50 * u, 2.5 * u, 18 * u); ctx.fillRect(-29 * u, -45 * u, 10 * u, 2.5 * u);
  }
  if (adv === 'assassin') drawWeapon(ctx, -20 * u, -36 * u, 0.4, u, 'dagger', null, metal('weapon'));

  // head
  ctx.fillStyle = SKIN;
  ctx.beginPath(); ctx.arc(0, -73 * u, 10 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1c18';
  ctx.beginPath(); ctx.arc(-3.5 * u, -73 * u, 1.3 * u, 0, Math.PI * 2); ctx.arc(3.5 * u, -73 * u, 1.3 * u, 0, Math.PI * 2); ctx.fill();
  drawHeadgear(ctx, u, fam, adv, metal('helmet'));

  // weapon arm (right), swings on attack
  const swing = anim > 0 ? Math.sin(anim * Math.PI) : 0;
  const ang = -0.9 + swing * 1.5; // radians from straight up-right
  ctx.save();
  ctx.translate(15 * u, -58 * u);
  ctx.rotate(ang);
  ctx.strokeStyle = armM && fam !== 'staff' ? shade(armM, -0.1) : shade(CLOTH[fam], -0.1);
  ctx.lineWidth = 7 * u;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 20 * u); ctx.stroke();
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, 22 * u, 3.8 * u, 0, Math.PI * 2); ctx.fill();
  if (g.ring) { ctx.fillStyle = RARITY_METAL[g.ring]; ctx.beginPath(); ctx.arc(2.5 * u, 21 * u, 1.6 * u, 0, Math.PI * 2); ctx.fill(); }
  drawWeapon(ctx, 0, 22 * u, 0, u, fam, adv, metal('weapon'));
  ctx.restore();

  ctx.restore();
}

function drawHeadgear(ctx, u, fam, adv, m) {
  if (!m) {
    // bare head: hair by class
    ctx.fillStyle = HAIR[fam];
    ctx.beginPath(); ctx.arc(0, -75 * u, 10.5 * u, Math.PI, 0); ctx.fill();
    if (fam === 'staff') { ctx.fillRect(-10.5 * u, -76 * u, 3 * u, 12 * u); ctx.fillRect(7.5 * u, -76 * u, 3 * u, 12 * u); }
    return;
  }
  const dark = shade(m, -0.35), light = shade(m, 0.35);
  if (fam === 'sword') {
    ctx.fillStyle = m;
    ctx.beginPath(); ctx.arc(0, -75 * u, 11.5 * u, Math.PI, 0); ctx.lineTo(11.5 * u, -70 * u); ctx.lineTo(-11.5 * u, -70 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(-8 * u, -74.5 * u, 16 * u, 2 * u);
    if (adv === 'samurai') {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2 * u;
      ctx.beginPath(); ctx.moveTo(-9 * u, -92 * u); ctx.quadraticCurveTo(0, -80 * u, 9 * u, -92 * u); ctx.stroke();
      ctx.fillStyle = dark; ctx.fillRect(-14 * u, -71 * u, 28 * u, 3 * u);
    } else if (adv === 'crusader') {
      ctx.fillStyle = m; ctx.fillRect(-11.5 * u, -86 * u, 23 * u, 18 * u);
      ctx.fillStyle = dark; ctx.fillRect(-9 * u, -76 * u, 18 * u, 2 * u); ctx.fillRect(-1 * u, -84 * u, 2 * u, 12 * u);
    } else {
      ctx.fillStyle = light; ctx.fillRect(-1.5 * u, -88 * u, 3 * u, 6 * u);
    }
  } else if (fam === 'staff') {
    ctx.fillStyle = m;
    const tall = adv === 'wizard' ? 34 : 24;
    const tip = adv === 'witch' ? 12 : 3;
    ctx.beginPath();
    ctx.moveTo(-(adv === 'witch' ? 20 : 15) * u, -79 * u);
    ctx.lineTo((adv === 'witch' ? 20 : 15) * u, -79 * u);
    ctx.lineTo(tip * u, -(79 + tall) * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(-11 * u, -82 * u, 22 * u, 3 * u);
    if (adv === 'wizard') { ctx.fillStyle = '#ffe58a'; star(ctx, 2 * u, -95 * u, 2.5 * u); star(ctx, -4 * u, -88 * u, 1.8 * u); }
    if (adv === 'witch') { ctx.fillStyle = '#8fe388'; ctx.beginPath(); ctx.arc(4 * u, -84 * u, 1.8 * u, 0, Math.PI * 2); ctx.fill(); }
  } else {
    // hood
    ctx.fillStyle = m;
    ctx.beginPath(); ctx.arc(0, -74 * u, 13 * u, Math.PI * 1.05, Math.PI * -0.05); ctx.lineTo(12 * u, -64 * u); ctx.lineTo(9 * u, -68 * u);
    ctx.lineTo(-9 * u, -68 * u); ctx.lineTo(-12 * u, -64 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -74 * u, 10.5 * u, Math.PI * 1.1, Math.PI * -0.1); ctx.lineTo(9 * u, -70 * u); ctx.lineTo(-9 * u, -70 * u); ctx.fill();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, -73 * u, 8 * u, Math.PI * 1.15, Math.PI * -0.15); ctx.lineTo(7 * u, -69 * u); ctx.lineTo(-7 * u, -69 * u); ctx.fill();
    ctx.fillStyle = '#2a1c18';
    ctx.beginPath(); ctx.arc(-3.5 * u, -73 * u, 1.3 * u, 0, Math.PI * 2); ctx.arc(3.5 * u, -73 * u, 1.3 * u, 0, Math.PI * 2); ctx.fill();
    if (adv === 'assassin') { ctx.fillStyle = '#151217'; ctx.fillRect(-8 * u, -71 * u, 16 * u, 6 * u); }
    if (adv === 'trickster') {
      ctx.strokeStyle = '#ff6fa8'; ctx.lineWidth = 2 * u;
      ctx.beginPath(); ctx.moveTo(8 * u, -84 * u); ctx.quadraticCurveTo(20 * u, -96 * u, 22 * u, -84 * u); ctx.stroke();
    }
  }
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.fill();
}

// Weapons are drawn pointing "down" the arm (local +y), held at (x, y).
function drawWeapon(ctx, x, y, rot, u, fam, adv, m) {
  const blade = m || '#b8b4ac';
  const glow = m && (m === RARITY_METAL.epic || m === RARITY_METAL.mythic);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + Math.PI); // point away from the arm
  if (glow) { ctx.shadowColor = m; ctx.shadowBlur = 10 * u; }
  if (fam === 'sword') {
    const len = adv === 'crusader' ? 40 : 36;
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(-1.6 * u, -6 * u, 3.2 * u, 9 * u);         // grip
    ctx.fillStyle = m ? shade(m, -0.3) : '#7a6a50'; ctx.fillRect(-7 * u, 2 * u, 14 * u, 3 * u); // guard
    ctx.fillStyle = blade;
    ctx.beginPath();
    if (adv === 'samurai') { // curved katana
      ctx.moveTo(-1.8 * u, 5 * u); ctx.quadraticCurveTo(6 * u, 22 * u, 3 * u, (len + 6) * u); ctx.quadraticCurveTo(2 * u, 22 * u, 1.8 * u, 5 * u);
    } else {
      ctx.moveTo(-2.6 * u, 5 * u); ctx.lineTo(2.6 * u, 5 * u); ctx.lineTo(2.6 * u, len * u); ctx.lineTo(0, (len + 5) * u); ctx.lineTo(-2.6 * u, len * u);
    }
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = shade(blade, 0.45); ctx.fillRect(-0.5 * u, 7 * u, 1 * u, (len - 6) * u);
  } else if (fam === 'staff') {
    // the hand grips low on the staff; the orb crowns the far end
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(0, -12 * u); ctx.lineTo(0, 34 * u); ctx.stroke();
    const orb = adv === 'witch' ? '#8fe388' : m || '#9fd3ff';
    const oy = 39 * u;
    const og = ctx.createRadialGradient(0, oy, 0, 0, oy, 8 * u);
    og.addColorStop(0, '#ffffff'); og.addColorStop(0.4, orb); og.addColorStop(1, shade(orb, -0.4));
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, oy, 5.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = m ? shade(m, -0.2) : '#8a6a3a'; ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.arc(0, oy, 7 * u, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  } else {
    ctx.fillStyle = '#3a2a22'; ctx.fillRect(-1.4 * u, -4 * u, 2.8 * u, 7 * u);
    ctx.fillStyle = m ? shade(m, -0.3) : '#6a6a6a'; ctx.fillRect(-4.5 * u, 2 * u, 9 * u, 2 * u);
    ctx.fillStyle = blade;
    ctx.beginPath(); ctx.moveTo(-2 * u, 4 * u); ctx.lineTo(2 * u, 4 * u); ctx.lineTo(0, 20 * u); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function lookFromState(st) {
  const fam = { sword: 'sword', mage: 'staff', thief: 'dagger' }[st.hero.cls] || 'sword';
  const gear = {};
  for (const [slot, id] of Object.entries(st.equipped)) {
    const it = id != null ? st.inventory.find(x => x.id === id) : null;
    gear[slot] = it ? it.rarity : null;
  }
  return { family: fam, adv: st.hero.adv, gear };
}
