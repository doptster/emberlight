// Hero attack animation: keyframed poses with easing, built on the rig in
// hero-art.js. Every move goes wind-up -> strike -> follow-through -> back to
// the class's guard stance. Keys are partial poses layered on the guard, so
// one move works for every class. A new attack arriving during recovery
// starts from the current pose, so chained hits (fast taps, Auto, Kindle)
// flow instead of snapping back.
import { GUARD, BASE_POSE } from './hero-art.js';

export const ease = {
  linear: x => x,
  inOut: x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: x => 1 - Math.pow(1 - x, 3),
  outBack: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  in: x => x * x * x,
};

// keys: [time 0..1, partial pose, easing into this key]. The final key ({})
// is the guard. impact: when the hit lands; release: when a spell leaves.
export const MOVES = {
  // forehand: sword raised high on the right, cut down across to the left
  slashA: { dur: 0.36, impact: 0.46, trail: [0.32, 0.72], keys: [
    [0.32, { a1: 2.95, e1: 0.25, b1: 3.1, twist: 0.9, lean: 0.12, crouch: 0.3, stance: 0.9, a2: -1.1, e2: -0.5 }, ease.out],
    [0.52, { a1: -0.5, e1: -0.5, b1: -1.45, twist: -0.9, lean: -0.24, crouch: 0.42, stance: 1, lunge: 0.4, a2: -0.6, e2: -0.3 }, ease.in],
    [0.72, { a1: -0.8, e1: -0.45, b1: -1.85, twist: -1, lean: -0.26, crouch: 0.4, lunge: 0.34, a2: -0.5 }, ease.out],
    [1, {}, ease.inOut]] },
  // backhand: from across the body on the left, cut up and out to the right
  slashB: { dur: 0.36, impact: 0.46, trail: [0.32, 0.72], keys: [
    [0.32, { a1: -2.2, e1: -0.6, b1: -2.9, twist: -0.9, lean: -0.12, crouch: 0.3, stance: 0.9, a2: -0.7 }, ease.out],
    [0.52, { a1: 1.5, e1: 0.4, b1: 2.0, twist: 0.95, lean: 0.24, crouch: 0.42, stance: 1, lunge: 0.4 }, ease.in],
    [0.72, { a1: 1.8, e1: 0.45, b1: 2.35, twist: 1, lean: 0.26, crouch: 0.38, lunge: 0.34 }, ease.out],
    [1, {}, ease.inOut]] },
  // two-handed overhead chop with a jump
  chop: { dur: 0.46, impact: 0.52, trail: [0.38, 0.72], keys: [
    [0.36, { a1: 3.05, e1: 0.05, b1: 3.14, a2: -3.0, e2: 0.1, b2: -3.0, crouch: 0.05, stance: 0.6, twist: 0, jump: 0.5, lean: 0 }, ease.out],
    [0.54, { a1: 1.9, e1: 0.5, b1: 1.95, a2: -1.9, e2: -0.4, bladeLen: 0.6, crouch: 0.8, stance: 1, lunge: 0.5, jump: 0 }, ease.in],
    [0.78, { a1: 1.8, e1: 0.5, b1: 1.85, a2: -1.8, bladeLen: 0.6, crouch: 0.7, lunge: 0.45 }, ease.out],
    [1, {}, ease.inOut]] },
  // Samurai: sheathed crouch, then a blinding draw cut
  iaido: { dur: 0.55, impact: 0.47, trail: [0.42, 0.7], ghosts: true, keys: [
    [0.38, { a1: -0.9, e1: 0.9, b1: -2.0, a2: -0.6, e2: 0.6, twist: -1, lean: -0.12, crouch: 0.9, stance: 1 }, ease.out],
    [0.47, { a1: 2.3, e1: 0.1, b1: 2.5, a2: -1.3, twist: 1, lean: 0.32, crouch: 0.35, lunge: 0.85 }, ease.linear],
    [0.8, { a1: 2.45, e1: 0.15, b1: 2.7, a2: -1.3, twist: 1, lean: 0.3, crouch: 0.35, lunge: 0.8 }, ease.out],
    [1, {}, ease.inOut]] },
  // Crusader: shield bash
  bash: { dur: 0.42, impact: 0.5, keys: [
    [0.32, { a2: -0.4, e2: -1.6, b2: -0.4, a1: 1.0, e1: 1.2, crouch: 0.55, twist: -0.6, lean: -0.1 }, ease.out],
    [0.5, { a2: -2.5, e2: 0, b2: -2.5, a1: 0.8, e1: 1.0, crouch: 0.25, twist: 0.4, lean: 0.14, lunge: 0.6 }, ease.outBack],
    [0.76, { a2: -2.4, e2: 0, b2: -2.4, lunge: 0.5, twist: 0.3 }, ease.out],
    [1, {}, ease.inOut]] },
  // Mage: raise the staff, charge, thrust the spell forward
  cast: { dur: 0.4, impact: 0.55, release: 0.5, keys: [
    [0.38, { a1: 2.85, e1: 0.15, b1: 3.1, a2: -2.3, e2: -0.5, glow: 1.1, crouch: 0.25, twist: 0.3 }, ease.out],
    [0.55, { a1: 2.35, e1: 0.25, b1: 2.55, a2: -2.6, e2: -0.1, glow: 0.3, lunge: 0.2, lean: 0.08, twist: -0.2 }, ease.outBack],
    [1, {}, ease.inOut]] },
  // Mage: two-handed Arcane Bolt with a rune circle
  bolt: { dur: 0.6, impact: 0.64, release: 0.6, rune: true, keys: [
    [0.48, { a1: 2.8, e1: 0.35, b1: 3.12, a2: -2.8, e2: -0.35, b2: -3.0, glow: 2, crouch: 0.55, stance: 0.95, jump: 0.15 }, ease.out],
    [0.62, { a1: 2.4, e1: 0.1, b1: 2.45, a2: -2.4, e2: -0.1, glow: 0.4, lunge: 0.3, jump: 0 }, ease.outBack],
    [1, {}, ease.inOut]] },
  // Thief: dash in and stab with the right dagger
  stabA: { dur: 0.34, impact: 0.46, ghosts: true, trail: [0.3, 0.6], keys: [
    [0.26, { a1: 0.7, e1: 1.7, b1: 2.3, crouch: 0.85, twist: -0.5, lean: -0.05 }, ease.out],
    [0.46, { a1: 2.6, e1: 0.1, b1: 2.9, twist: 0.7, lean: 0.12, crouch: 0.3, lunge: 0.9, jump: 0.35 }, ease.out],
    [0.62, { a1: 2.5, e1: 0.15, b1: 2.8, twist: 0.6, lunge: 0.82, jump: 0.2 }, ease.linear],
    [1, {}, ease.inOut]] },
  // Thief: and with the left
  stabB: { dur: 0.34, impact: 0.46, ghosts: true, trail: [0.3, 0.6], off: true, keys: [
    [0.26, { a2: -0.7, e2: -1.7, b2: -2.3, crouch: 0.85, twist: 0.5, lean: 0.05 }, ease.out],
    [0.46, { a2: -2.6, e2: -0.1, b2: -2.9, twist: -0.7, lean: -0.12, crouch: 0.3, lunge: 0.9, jump: 0.35 }, ease.out],
    [0.62, { a2: -2.5, e2: -0.15, b2: -2.8, twist: -0.6, lunge: 0.82, jump: 0.2 }, ease.linear],
    [1, {}, ease.inOut]] },
  // Assassin: vanish, reappear above the enemy, double strike
  ambush: { dur: 0.55, impact: 0.56, ghosts: true, trail: [0.48, 0.75], keys: [
    [0.3, { alpha: 0.05, crouch: 1, a1: 0.4, a2: -0.4 }, ease.out],
    [0.52, { alpha: 1, a1: 2.7, e1: 0.2, b1: 2.3, a2: -2.7, e2: -0.2, b2: -2.3, lunge: 1, jump: 0.6, crouch: 0.2 }, ease.outBack],
    [0.76, { a1: 2.0, e1: 0.5, b1: 1.5, a2: -2.0, e2: -0.5, b2: -1.5, lunge: 0.9, jump: 0.1, crouch: 0.5 }, ease.out],
    [1, {}, ease.inOut]] },
};

const KEYS = Object.keys(BASE_POSE);
function lerpPose(a, b, k) {
  const o = {};
  for (const key of KEYS) o[key] = a[key] + (b[key] - a[key]) * k;
  return o;
}

// Land a skipped move's effects right away so no hit goes unseen.
function fire(e) { if (e.onRelease) e.onRelease(); else if (e.onImpact) e.onImpact(); }

export class Animator {
  constructor(family = 'sword') {
    this.guard = { ...GUARD[family] };
    this.cur = null;
    this.queued = null;
    this.pose = { ...this.guard };
    this.lastStart = -1;
    this.clock = 0;
    this.speed = 1; // class rhythm: >1 plays moves faster
  }

  setFamily(family) {
    const g = GUARD[family] || BASE_POSE;
    if (this.guard !== g && JSON.stringify(this.guard) !== JSON.stringify(g)) { this.guard = { ...g }; if (!this.cur) this.pose = { ...g }; }
  }

  get busy() { return !!this.cur; }

  // Start a move now if idle or recovering, else remember it for later.
  play(name, onImpact, onRelease) {
    const move = MOVES[name];
    if (!move) return;
    const entry = { name, move, onImpact, onRelease };
    if (this.cur && this.cur.t < 0.62) {
      if (this.queued) fire(this.queued);
      this.queued = entry;
      return;
    }
    this.begin(entry);
  }

  begin(entry) {
    const fast = this.clock - this.lastStart < 0.35;
    this.lastStart = this.clock;
    const keys = entry.move.keys.map(([t, part, e]) => [t, { ...this.guard, ...part }, e]);
    this.cur = { ...entry, keys, t: 0, dur: entry.move.dur * (fast ? 0.8 : 1) / (this.speed || 1), from: { ...this.pose }, hit: false, released: false };
  }

  update(dt) {
    this.clock += dt;
    const c = this.cur;
    if (!c) {
      if (this.queued) { const q = this.queued; this.queued = null; this.begin(q); return this.update(0); }
      // idle: settle smoothly into the guard
      this.pose = lerpPose(this.pose, this.guard, Math.min(1, dt * 10));
      return this.pose;
    }
    c.t = Math.min(1, c.t + dt / c.dur);
    let prevT = 0, prevPose = c.from, i = 0;
    while (i < c.keys.length && c.keys[i][0] < c.t) { prevT = c.keys[i][0]; prevPose = c.keys[i][1]; i++; }
    const [kt, kp, ke] = c.keys[Math.min(i, c.keys.length - 1)];
    const span = Math.max(1e-6, kt - prevT);
    this.pose = lerpPose(prevPose, kp, ke(Math.min(1, Math.max(0, (c.t - prevT) / span))));
    if (!c.released && c.move.release != null && c.t >= c.move.release) { c.released = true; c.onRelease && c.onRelease(); }
    if (!c.hit && c.t >= c.move.impact) { c.hit = true; c.onImpact && c.onImpact(); }
    if (this.queued && c.t >= 0.62) {
      const q = this.queued; this.queued = null;
      if (!c.released && c.move.release != null) { c.released = true; c.onRelease && c.onRelease(); }
      if (!c.hit) { c.hit = true; c.onImpact && c.onImpact(); }
      this.begin(q);
    } else if (c.t >= 1) this.cur = null;
    return this.pose;
  }

  inTrail() {
    const c = this.cur;
    return !!(c && c.move.trail && c.t >= c.move.trail[0] && c.t <= c.move.trail[1]);
  }
  get ghosts() { return !!(this.cur && this.cur.move.ghosts); }
  get rune() { return this.cur && this.cur.move.rune ? this.cur.t : null; }
  get offHand() { return !!(this.cur && this.cur.move.off); }
}
