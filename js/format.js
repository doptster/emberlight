// Number and time formatting.
const SUFFIX = ['', 'K', 'M', 'B', 'T'];

function letterSuffix(i) {
  // after T: aa, ab, ... az, ba, ...
  const n = i - SUFFIX.length;
  const a = String.fromCharCode(97 + Math.floor(n / 26) % 26);
  const b = String.fromCharCode(97 + n % 26);
  return a + b;
}

export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) return n < 10 && n % 1 !== 0 ? n.toFixed(1) : Math.floor(n).toString();
  const tier = Math.floor(Math.log10(n) / 3);
  const suffix = tier < SUFFIX.length ? SUFFIX[tier] : letterSuffix(tier);
  const scaled = n / Math.pow(1000, tier);
  const digits = scaled < 10 ? 2 : scaled < 100 ? 1 : 0;
  return scaled.toFixed(digits) + suffix;
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

export const pct = v => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
