// Hero attack animation: keyframed poses with easing. Each move goes
// wind-up -> strike -> follow-through -> recover. A new attack that arrives
// during the recover phase starts from the current pose, so chained hits
// (fast taps, Auto, Kindle) flow instead of snapping back to idle.
import { IDLE_POSE } from './hero-art.js';

export const ease = {
  linear: x => x,
  inOut: x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: x => 1 - Math.pow(1 - x, 3),
  outBack: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  in: x => x * x * x,
};

const IDLE = { ...IDLE_POSE, lunge: 0 };
const P = o => ({ ...IDLE, ...o });

// keys: [time 0..1, pose, easing into this key]. impact: when the hit lands.
// trail: blade-trail window. ghosts: leave afterimages (thief dashes).
export const MOVES = {
  slashA: { dur: 0.28, impact: 0.42, trail: [0.33, 0.7], keys: [
    [0.3, P({ arm: 2.55, blade: 3.05, lean: 0.14, crouch: 0.45 }), ease.out],
    [0.55, P({ arm: -1.05, blade: -1.95, lean: -0.2, crouch: 0.2, lunge: 0.22 }), ease.in],
    [0.75, P({ arm: -1.25, blade: -2.25, lean: -0.22, crouch: 0.15, lunge: 0.18 }), ease.out],
    [1, IDLE, ease.inOut]] },
  slashB: { dur: 0.28, impact: 0.42, trail: [0.33, 0.7], keys: [
    [0.3, P({ arm: -2.2, blade: -2.95, lean: -0.14, crouch: 0.45 }), ease.out],
    [0.55, P({ arm: 1.45, blade: 2.05, lean: 0.2, crouch: 0.2, lunge: 0.22 }), ease.in],
    [0.75, P({ arm: 1.65, blade: 2.35, lean: 0.22, crouch: 0.15, lunge: 0.18 }), ease.out],
    [1, IDLE, ease.inOut]] },
  chop: { dur: 0.34, impact: 0.5, trail: [0.32, 0.7], keys: [
    [0.35, P({ arm: 3.1, blade: 3.14, crouch: 0.15, lean: 0 }), ease.out],
    [0.55, P({ arm: 2.1, blade: 2.0, bladeLen: 0.55, crouch: 0.7, lunge: 0.35 }), ease.in],
    [0.8, P({ arm: 2.0, blade: 1.9, bladeLen: 0.55, crouch: 0.6, lunge: 0.3 }), ease.out],
    [1, IDLE, ease.inOut]] },
  iaido: { dur: 0.42, impact: 0.45, trail: [0.38, 0.7], ghosts: true, keys: [
    [0.35, P({ arm: -0.55, blade: -0.35, arm2: -0.6, crouch: 0.8, lean: -0.1 }), ease.out],
    [0.45, P({ arm: 2.0, blade: 2.7, arm2: -1.2, lean: 0.26, crouch: 0.3, lunge: 0.55 }), ease.linear],
    [0.8, P({ arm: 2.15, blade: 2.85, arm2: -1.2, lean: 0.24, crouch: 0.3, lunge: 0.5 }), ease.out],
    [1, IDLE, ease.inOut]] },
  bash: { dur: 0.32, impact: 0.45, keys: [
    [0.3, P({ arm2: -0.2, blade2: -0.2, arm: 0.9, blade: 2.8, crouch: 0.5, lean: -0.08 }), ease.out],
    [0.5, P({ arm2: -2.4, blade2: -2.4, arm: 0.7, blade: 2.6, crouch: 0.2, lean: 0.12, lunge: 0.42 }), ease.outBack],
    [0.75, P({ arm2: -2.3, blade2: -2.3, arm: 0.7, blade: 2.6, lunge: 0.35 }), ease.out],
    [1, IDLE, ease.inOut]] },
  cast: { dur: 0.3, impact: 0.5, release: 0.48, keys: [
    [0.35, P({ arm: 2.95, blade: 3.1, arm2: -1.6, glow: 0.9, crouch: 0.3 }), ease.out],
    [0.55, P({ arm: 2.3, blade: 2.45, arm2: -2.3, glow: 0.2, lunge: 0.12, lean: 0.06 }), ease.outBack],
    [1, IDLE, ease.inOut]] },
  bolt: { dur: 0.5, impact: 0.62, release: 0.58, rune: true, keys: [
    [0.45, P({ arm: 2.85, blade: 3.12, arm2: -2.85, blade2: -3.0, glow: 1.6, crouch: 0.45 }), ease.out],
    [0.62, P({ arm: 2.35, blade: 2.4, arm2: -2.35, blade2: -2.4, glow: 0.4, lunge: 0.18 }), ease.outBack],
    [1, IDLE, ease.inOut]] },
  stabA: { dur: 0.24, impact: 0.45, ghosts: true, trail: [0.3, 0.6], keys: [
    [0.25, P({ arm: 0.3, blade: 1.0, arm2: -0.6, crouch: 0.65, lean: 0.05 }), ease.out],
    [0.48, P({ arm: 2.7, blade: 2.95, arm2: -0.9, crouch: 0.2, lean: 0.1, lunge: 0.7 }), ease.out],
    [0.62, P({ arm: 2.6, blade: 2.85, arm2: -0.9, lunge: 0.62 }), ease.linear],
    [1, IDLE, ease.inOut]] },
  stabB: { dur: 0.24, impact: 0.45, ghosts: true, trail: [0.3, 0.6], off: true, keys: [
    [0.25, P({ arm2: -0.3, blade2: -1.0, arm: 0.6, crouch: 0.65, lean: -0.05 }), ease.out],
    [0.48, P({ arm2: -2.7, blade2: -2.95, arm: 0.9, crouch: 0.2, lean: -0.1, lunge: 0.7 }), ease.out],
    [0.62, P({ arm2: -2.6, blade2: -2.85, arm: 0.9, lunge: 0.62 }), ease.linear],
    [1, IDLE, ease.inOut]] },
  ambush: { dur: 0.42, impact: 0.55, ghosts: true, trail: [0.45, 0.75], keys: [
    [0.3, P({ alpha: 0.05, crouch: 0.8, arm: 0.2, arm2: -0.2 }), ease.out],
    [0.5, P({ alpha: 1, arm: 2.6, blade: 2.2, arm2: -2.6, blade2: -2.2, lunge: 0.95, crouch: 0.2 }), ease.outBack],
    [0.75, P({ arm: 2.2, blade: 1.6, arm2: -2.2, blade2: -1.6, lunge: 0.85 }), ease.out],
    [1, IDLE, ease.inOut]] },
};

// Land a skipped move's effects right away so no hit goes unseen.
function fire(e) { if (e.onRelease) e.onRelease(); else if (e.onImpact) e.onImpact(); }

function lerpPose(a, b, k) {
  const o = {};
  for (const key in IDLE) o[key] = a[key] + (b[key] - a[key]) * k;
  return o;
}

export class Animator {
  constructor() {
    this.cur = null;     // { move, t, from }
    this.queued = null;
    this.pose = { ...IDLE };
    this.lastStart = -1;
    this.clock = 0;
  }

  get busy() { return !!this.cur; }

  // Start a move now if idle or recovering, else remember it for later.
  play(name, onImpact, onRelease) {
    const move = MOVES[name];
    if (!move) return;
    const entry = { name, move, onImpact, onRelease };
    if (this.cur && this.cur.t < 0.62) {
      // Mid-strike: queue (latest wins) but still land the hit's visuals now.
      if (this.queued) fire(this.queued);
      this.queued = entry;
      return;
    }
    this.begin(entry);
  }

  begin(entry) {
    // Fast chains play a little quicker.
    const fast = this.clock - this.lastStart < 0.3;
    this.lastStart = this.clock;
    this.cur = { ...entry, t: 0, dur: entry.move.dur * (fast ? 0.78 : 1), from: { ...this.pose }, hit: false, released: false };
  }

  update(dt) {
    this.clock += dt;
    const c = this.cur;
    if (!c) {
      if (this.queued) { const q = this.queued; this.queued = null; this.begin(q); return this.update(0); }
      return this.pose;
    }
    c.t = Math.min(1, c.t + dt / c.dur);
    const keys = c.move.keys;
    let prevT = 0, prevPose = c.from, i = 0;
    while (i < keys.length && keys[i][0] < c.t) { prevT = keys[i][0]; prevPose = keys[i][1]; i++; }
    const [kt, kp, ke] = keys[Math.min(i, keys.length - 1)];
    const span = Math.max(1e-6, kt - prevT);
    this.pose = lerpPose(prevPose, kp, ke(Math.min(1, Math.max(0, (c.t - prevT) / span))));
    if (!c.released && c.move.release != null && c.t >= c.move.release) { c.released = true; c.onRelease && c.onRelease(); }
    if (!c.hit && c.t >= c.move.impact) { c.hit = true; c.onImpact && c.onImpact(); }
    if (this.queued && c.t >= 0.62) {
      const q = this.queued; this.queued = null;
      if (!c.released && c.move.release != null) { c.released = true; c.onRelease && c.onRelease(); }
      if (!c.hit) { c.hit = true; c.onImpact && c.onImpact(); }
      this.begin(q);
    }
    else if (c.t >= 1) this.cur = null;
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
