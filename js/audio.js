// Emberlight sound: everything is synthesized with the Web Audio API (no
// audio files). Effects for combat, loot and progress, quiet signature sounds
// for each Kindred, and a gentle generative storybook music loop that shifts
// with each region. Starts on the first tap (browsers require a gesture).

const PENTA = [0, 3, 5, 7, 10, 12, 15, 17];
// region -> [root Hz, timbre, brightness]
const REGION_KEYS = {
  'Ashen Meadow': [220.0, 'triangle', 1.0],
  'Drowned Bells': [196.0, 'sine', 1.3],
  'Glass Forest': [246.9, 'triangle', 1.6],
  'Clockless Tower': [207.7, 'square', 0.8],
  'Lightless Sea': [174.6, 'sine', 0.9],
  'The Hush Heart': [185.0, 'sawtooth', 0.7],
};
const PROGRESSION = [0, -4, 3, -2]; // i - VI - III - VII (semitones)
const semi = (f, n) => f * Math.pow(2, n / 12);

export class Sound {
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.stats = {};          // how many times each sound played (for tests)
    this.last = {};           // per-sound throttle
    this.recent = [];         // global rate limit
    this.music = { next: 0, step: 0, phrase: 0, seed: 1 };
    const AC = window.AudioContext || window.webkitAudioContext;
    this.supported = !!AC;
    this.AC = AC;
  }

  get settings() { return this.game.st.audio; }

  // Create the audio graph on the first user gesture.
  unlock() {
    if (!this.supported) return;
    if (!this.ctx) {
      const ctx = this.ctx = new this.AC();
      this.master = ctx.createDynamicsCompressor();
      this.master.threshold.value = -14; this.master.ratio.value = 4;
      this.master.connect(ctx.destination);
      this.sfx = ctx.createGain(); this.sfx.connect(this.master);
      this.mus = ctx.createGain(); this.mus.connect(this.master);
      const len = ctx.sampleRate;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
      this.timer = setInterval(() => this.scheduleMusic(), 60);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.settings, t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(s.muted ? 0 : s.sfx * 0.9, t, 0.03);
    this.mus.gain.setTargetAtTime(s.muted ? 0 : s.music * 0.55, t, 0.2);
  }

  pause(hidden) { if (this.ctx) hidden ? this.ctx.suspend() : this.ctx.resume(); }

  // --- building blocks ---
  tone(freq, dur, { type = 'sine', gain = 0.3, when = 0, attack = 0.005, glide = null, dest = null, detune = 0 } = {}) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, glide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise(dur, { type = 'bandpass', from = 2000, to = null, q = 1, gain = 0.3, when = 0, attack = 0.005, dest = null } = {}) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t);
    if (to) f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfx);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  // Gate: unlocked, not muted, per-sound spacing, global cap (~14/s).
  can(name, minGap = 0.03) {
    if (!this.ctx || this.settings.muted || this.settings.sfx <= 0) return false;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < minGap) return false;
    this.recent = this.recent.filter(t => now - t < 1);
    if (this.recent.length >= 14) return false;
    this.last[name] = now; this.recent.push(now);
    this.stats[name] = (this.stats[name] || 0) + 1;
    return true;
  }

  // --- combat ---
  // the hero's attack landing (called on the animation's impact frame)
  impact(cls, { special, crit, auto, burst } = {}) {
    if (!this.can('impact', 0.045)) return;
    const v = auto ? 0.55 : 1, p = 1 + (Math.random() - 0.5) * 0.12;
    if (special === 'iaido') { this.noise(0.14, { from: 6500, to: 1500, q: 2, gain: 0.35 * v }); this.tone(2400 * p, 0.5, { gain: 0.12 * v, type: 'sine' }); }
    else if (special === 'ambush') { this.noise(0.2, { from: 500, to: 4000, q: 1.5, gain: 0.3 * v }); this.tone(1900 * p, 0.12, { type: 'triangle', gain: 0.18 * v, when: 0.05 }); }
    else if (cls === 'sword') { this.noise(0.16, { from: 3200, to: 600, q: 1.2, gain: 0.32 * v }); this.tone(1700 * p, 0.12, { type: 'triangle', gain: 0.12 * v, when: 0.03 }); }
    else if (cls === 'thief') { this.noise(0.07, { type: 'highpass', from: 4500, gain: 0.22 * v }); this.tone(2100 * p, 0.04, { type: 'square', gain: 0.05 * v, when: 0.02 }); }
    else { this.tone(880 * p, 0.25, { gain: 0.14 * v, glide: 1760 * p }); }
    // the thump of the hit, and a chime on crits
    this.tone(170 * p, 0.09, { gain: 0.22 * v, glide: 80 });
    if (crit || burst) this.tone(1568 * p, 0.18, { type: 'triangle', gain: 0.12 * v, when: 0.02 });
    if (burst) { this.noise(0.5, { type: 'lowpass', from: 900, to: 120, gain: 0.4 }); this.tone(70, 0.5, { gain: 0.35, glide: 40 }); }
  }

  bash() { if (!this.can('bash', 0.1)) return; this.tone(90, 0.25, { gain: 0.35, glide: 50 }); this.tone(900, 0.12, { type: 'square', gain: 0.05 }); this.tone(1270, 0.14, { type: 'square', gain: 0.04 }); }

  cast(big) {
    if (!this.can(big ? 'bolt' : 'cast', big ? 0.1 : 0.06)) return;
    if (big) {
      [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.6, { gain: 0.1, when: i * 0.03, type: 'sine' }));
      this.noise(0.5, { type: 'highpass', from: 5000, gain: 0.08 });
    } else {
      const p = 1 + (Math.random() - 0.5) * 0.15;
      this.tone(420 * p, 0.2, { gain: 0.12, glide: 1250 * p });
      this.tone(1320 * p, 0.3, { gain: 0.07, when: 0.12, type: 'sine' });
    }
  }

  kill(boss) {
    if (boss) {
      if (this.can('bossWin', 0.5)) [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', gain: 0.16, when: i * 0.09 }));
      return;
    }
    if (this.can('kill', 0.06)) this.noise(0.25, { type: 'lowpass', from: 900, to: 200, gain: 0.25 });
    if (this.can('gold', 0.12)) { this.tone(1976, 0.08, { type: 'triangle', gain: 0.07, when: 0.05 }); this.tone(2637, 0.12, { type: 'triangle', gain: 0.07, when: 0.11 }); }
  }

  loot(rarity) {
    if (!this.can('loot', 0.25)) return;
    const lift = { common: 0, rare: 2, epic: 5, mythic: 7 }[rarity] || 0;
    [784, 988, 1175].forEach((f, i) => this.tone(semi(f, lift), 0.25, { type: 'triangle', gain: 0.1, when: i * 0.07 }));
    if (rarity === 'mythic') this.noise(0.7, { type: 'highpass', from: 6000, gain: 0.08, when: 0.2 });
  }

  bossAppear() { if (!this.can('bossAppear', 1)) return; this.tone(60, 0.6, { gain: 0.4, glide: 45 }); this.tone(220, 0.9, { type: 'sawtooth', gain: 0.06, glide: 330, attack: 0.2 }); }
  bossFail() { if (!this.can('bossFail', 1)) return; [392, 330, 262].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', gain: 0.13, when: i * 0.16 })); }

  skill(id) {
    if (!this.can('skill_' + id, 0.3)) return;
    if (id === 'burst') { this.noise(0.4, { from: 300, to: 3000, q: 0.8, gain: 0.3 }); this.tone(80, 0.5, { gain: 0.3, glide: 40 }); }
    if (id === 'rain') for (let i = 0; i < 8; i++) this.tone(1800 + Math.random() * 900, 0.1, { type: 'triangle', gain: 0.06, when: i * 0.06 });
    if (id === 'kindle') for (let i = 0; i < 10; i++) this.noise(0.03, { type: 'highpass', from: 3000, gain: 0.15, when: i * 0.04 + Math.random() * 0.02 });
    if (id === 'song') [220, 277, 330, 440].forEach((f, i) => this.tone(f, 1.2, { gain: 0.08, when: i * 0.05, attack: 0.15 }));
  }

  levelUp() { if (this.can('level', 0.08)) { this.tone(523, 0.08, { type: 'triangle', gain: 0.07 }); this.tone(784, 0.12, { type: 'triangle', gain: 0.07, when: 0.05 }); } }
  learn() { if (this.can('learn', 0.1)) this.tone(1318, 0.5, { gain: 0.1 }); }
  fanfare() { if (this.can('fanfare', 1)) [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.45, { type: 'sawtooth', gain: 0.05, when: i * 0.11 })); }
  sunrise() { if (this.can('dawn', 1)) [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, 2.2, { gain: 0.07, when: i * 0.12, attack: 0.5 })); }
  ui() { if (this.can('ui', 0.05)) this.noise(0.03, { type: 'highpass', from: 2500, gain: 0.05 }); }

  // Quiet signature sounds for each Kindred's attack.
  kin(id) {
    if (!this.can('kin_' + id, 0.15)) return;
    const g = 0.6;
    switch (id) {
      case 'toad': this.tone(300, 0.08, { gain: 0.12 * g, glide: 900 }); this.tone(500, 0.05, { type: 'square', gain: 0.03 * g, when: 0.1 }); break;
      case 'owl': this.noise(0.3, { from: 800, to: 2600, q: 3, gain: 0.12 * g }); break;
      case 'fox': this.noise(0.22, { from: 1200, to: 2200, q: 1.5, gain: 0.12 * g }); this.tone(660, 0.1, { type: 'triangle', gain: 0.04 * g, when: 0.12 }); break;
      case 'golem': this.tone(55, 0.45, { gain: 0.3 * g, glide: 40 }); this.noise(0.4, { type: 'lowpass', from: 220, gain: 0.2 * g }); break;
      case 'stag': this.tone(1760, 0.6, { gain: 0.06 * g }); this.tone(2349, 0.7, { gain: 0.04 * g, when: 0.05 }); break;
      case 'whale': this.tone(110, 0.9, { gain: 0.12 * g, glide: 88, attack: 0.2 }); break;
      case 'candle': this.noise(0.15, { from: 600, to: 1800, gain: 0.1 * g }); break;
      case 'moth': for (let i = 0; i < 4; i++) this.noise(0.025, { from: 3000, gain: 0.05 * g, when: i * 0.035 }); break;
    }
  }

  // --- music: a gentle music-box loop over a soft pad ---
  scheduleMusic() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const s = this.settings;
    if (s.muted || s.music <= 0) { this.music.next = ctx.currentTime + 0.1; return; }
    const st = this.game.st;
    const region = regionName(st.stage);
    const [root, timbre, bright] = REGION_KEYS[region] || REGION_KEYS['Ashen Meadow'];
    const beat = 60 / 70, eighth = beat / 2;
    const m = this.music;
    if (m.next < ctx.currentTime) m.next = ctx.currentTime + 0.05;
    while (m.next < ctx.currentTime + 0.35) {
      const step = m.step, bar = Math.floor(step / 8), inBar = step % 8;
      const chord = PROGRESSION[bar % 4];
      const when = m.next - ctx.currentTime;
      if (step % 64 === 0) { m.phrase++; m.seed = (m.phrase * 9301 + 49297) % 233280; }
      // pad: root + fifth, once per bar
      if (inBar === 0) {
        for (const n of [0, 7]) this.tone(semi(root / 2, chord + n), beat * 4.2, { type: 'sine', gain: 0.05, when, attack: 0.6, dest: this.mus });
        this.noise(beat * 4, { type: 'bandpass', from: 420, q: 0.7, gain: 0.012, when, attack: 1.2, dest: this.mus }); // wind
      }
      // music box: seeded walk over the pentatonic scale
      m.seed = (m.seed * 9301 + 49297) % 233280;
      const r = m.seed / 233280;
      if (inBar % 2 === 0 || r > 0.55) {
        const deg = PENTA[Math.floor(r * PENTA.length)];
        const f = semi(root * 2 * bright, chord + deg);
        this.tone(f, 1.1, { type: timbre === 'square' ? 'triangle' : timbre, gain: inBar === 0 ? 0.055 : 0.04, when, dest: this.mus });
        if (timbre === 'sine' && r > 0.8) this.tone(f * 2.01, 1.4, { gain: 0.015, when, dest: this.mus }); // bell shimmer
      }
      // boss fights: a low drum pulse on each beat
      if (st.enemy && st.enemy.boss && inBar % 2 === 0) this.tone(55, 0.3, { gain: 0.18, glide: 40, when, dest: this.mus });
      m.step++;
      m.next += eighth;
    }
  }
}

function regionName(stage) {
  if (stage >= 151) return 'The Hush Heart';
  if (stage >= 101) return 'Lightless Sea';
  if (stage >= 76) return 'Clockless Tower';
  if (stage >= 51) return 'Glass Forest';
  if (stage >= 26) return 'Drowned Bells';
  return 'Ashen Meadow';
}

// Wire sound into the game, renderer and UI.
export function initAudio(game, renderer, ui, hooks) {
  const snd = new Sound(game);
  renderer.audio = snd;
  if (/[?&]mute\b/.test(location.search)) game.st.audio.muted = true;

  const unlock = () => snd.unlock();
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => snd.pause(document.hidden));

  game.on('kill', d => snd.kill(d.boss));
  game.on('loot', it => snd.loot(it.rarity));
  game.on('spawn', e => { if (e.boss) snd.bossAppear(); });
  game.on('bossFail', () => snd.bossFail());
  game.on('skill', id => snd.skill(id));
  game.on('buy', () => snd.levelUp());
  game.on('tree', () => snd.learn());
  game.on('advance', () => snd.fanfare());
  game.on('dawn', () => snd.sunrise());
  game.on('class', () => snd.learn());
  game.on('blocked', () => { if (snd.can('blocked', 0.25)) snd.tone(1800, 0.08, { type: 'square', gain: 0.04 }); });
  game.on('ward', on => { if (on && snd.can('ward', 1)) snd.tone(660, 0.5, { type: 'sine', gain: 0.08, glide: 990 }); });
  game.on('treasure', () => snd.loot('mythic'));
  game.on('treasureFled', () => snd.bossFail());
  game.on('ambushWon', () => snd.fanfare());
  game.on('familiar', () => snd.kin('moth'));
  game.on('spawn', e => { if (e.boss && e.trait === 'enraged' && snd.can('enrage', 2)) snd.noise(0.6, { type: 'lowpass', from: 300, to: 120, gain: 0.3 }); });
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.tabs button, .btn, .seg, .art-btn')) snd.ui(); });

  // HUD mute button
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'btn-sound'; btn.className = 'sound-btn';
  const paint = () => { const m = game.st.audio.muted; btn.textContent = m ? '🔇' : '🔊'; btn.setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound'); btn.setAttribute('aria-pressed', String(m)); };
  btn.addEventListener('click', () => { game.st.audio.muted = !game.st.audio.muted; snd.unlock(); snd.applyVolumes(); paint(); syncControls(); hooks.save(); });
  document.querySelector('.hud-title').appendChild(btn);
  paint();

  // ☰ More → Sound
  const sec = document.createElement('div');
  sec.innerHTML = `<div class="row-head"><h3>Sound</h3><span class="help">Music and effects are made live in your browser</span></div>
    <div class="sound-box">
      <label class="sl"><span>🎵 Music</span><input type="range" id="vol-music" min="0" max="100" step="5"></label>
      <label class="sl"><span>⚔️ Effects</span><input type="range" id="vol-sfx" min="0" max="100" step="5"></label>
      <label class="mute"><input type="checkbox" id="vol-mute"> Mute all</label>
    </div>`;
  const art = document.getElementById('art-styles');
  art.parentNode.insertBefore(sec, art.previousElementSibling);
  const music = sec.querySelector('#vol-music'), sfx = sec.querySelector('#vol-sfx'), mute = sec.querySelector('#vol-mute');
  const syncControls = () => { const a = game.st.audio; music.value = Math.round(a.music * 100); sfx.value = Math.round(a.sfx * 100); mute.checked = a.muted; };
  syncControls();
  music.addEventListener('input', () => { game.st.audio.music = music.value / 100; snd.unlock(); snd.applyVolumes(); });
  sfx.addEventListener('input', () => { game.st.audio.sfx = sfx.value / 100; snd.unlock(); snd.applyVolumes(); });
  sfx.addEventListener('change', () => { snd.impact('sword', {}); hooks.save(); });
  music.addEventListener('change', () => hooks.save());
  mute.addEventListener('change', () => { game.st.audio.muted = mute.checked; snd.applyVolumes(); paint(); hooks.save(); });
  return snd;
}
