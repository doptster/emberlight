// Art Lab styles. Every style draws the same scene from three layers:
//   bg     sky, ground, the fog enemy
//   chars  hero + Kindred (transparent canvas)
//   fx     slashes, sparks, numbers, spell orbs (transparent canvas)
// and post-processes them differently. The game itself is not affected.

function layer(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

// A solid-colour copy of a layer's shape (used for outlines, silhouettes, rims).
function tinted(src, color, cache) {
  const t = cache || layer(src.width, src.height);
  if (t.width !== src.width || t.height !== src.height) { t.width = src.width; t.height = src.height; }
  const c = t.getContext('2d');
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, t.width, t.height);
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color; c.fillRect(0, 0, t.width, t.height);
  c.globalCompositeOperation = 'source-over';
  return t;
}

// Draw `src` with a solid outline of `px` pixels around every shape.
function outlined(ctx, src, px, color, tmp) {
  const t = tinted(src, color, tmp);
  const steps = px > 2 ? 12 : 8;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(t, Math.cos(a) * px, Math.sin(a) * px);
  }
}

// Edge band of a shape on one side: shape minus the shape shifted by (dx, dy).
function rim(src, dx, dy, color, out) {
  const r = out || layer(src.width, src.height);
  if (r.width !== src.width || r.height !== src.height) { r.width = src.width; r.height = src.height; }
  const c = r.getContext('2d');
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, r.width, r.height);
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'destination-out';
  c.drawImage(src, dx, dy);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color; c.fillRect(0, 0, r.width, r.height);
  c.globalCompositeOperation = 'source-over';
  return r;
}

// Posterize a canvas in place (fewer colour levels per channel).
function posterize(canvas, levels) {
  const c = canvas.getContext('2d');
  const img = c.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data, step = 255 / (levels - 1);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.round(d[i] / step) * step;
    d[i + 1] = Math.round(d[i + 1] / step) * step;
    d[i + 2] = Math.round(d[i + 2] / step) * step;
    d[i + 3] = d[i + 3] < 110 ? 0 : 255; // hard pixel edges
  }
  c.putImageData(img, 0, 0);
}

export const STYLES = [
  {
    id: 'A', name: 'Flat Ember', blurb: 'The current look: clean flat shapes, soft glows.',
    compose(v, L) {
      v.ctx.drawImage(L.bg, 0, 0); v.ctx.drawImage(L.chars, 0, 0); v.ctx.drawImage(L.fx, 0, 0);
    },
  },
  {
    id: 'B', name: 'Bold Cartoon', blurb: 'Thick ink outlines, richer colour, cel-shaded rims.',
    compose(v, L, k) {
      const ctx = v.ctx, px = 2.6 * k;
      ctx.drawImage(L.bg, 0, 0);
      outlined(ctx, L.chars, px, '#140a12', v.tmp1);
      ctx.save(); ctx.filter = 'saturate(1.35) contrast(1.08)'; ctx.drawImage(L.chars, 0, 0); ctx.restore();
      ctx.drawImage(rim(L.chars, -3 * k, -3 * k, 'rgba(20,8,24,0.32)', v.tmp2), 0, 0);  // shade, lower-right
      ctx.drawImage(rim(L.chars, 2 * k, 2 * k, 'rgba(255,255,255,0.22)', v.tmp2), 0, 0); // light, upper-left
      outlined(ctx, L.fx, 1.2 * k, 'rgba(20,10,18,0.7)', v.tmp1);
      ctx.drawImage(L.fx, 0, 0);
    },
  },
  {
    id: 'C', name: 'Chibi', blurb: 'Big heads, short legs, bouncy and cute.',
    chibi: true,
    compose(v, L, k) {
      const ctx = v.ctx;
      ctx.drawImage(L.bg, 0, 0);
      outlined(ctx, L.chars, 2 * k, '#3a1f3e', v.tmp1);
      ctx.save(); ctx.filter = 'saturate(1.2) brightness(1.08)'; ctx.drawImage(L.chars, 0, 0); ctx.restore();
      ctx.drawImage(rim(L.chars, 2 * k, 2 * k, 'rgba(255,240,250,0.3)', v.tmp2), 0, 0);
      ctx.drawImage(L.fx, 0, 0);
    },
  },
  {
    id: 'D', name: 'Pixel 16-bit', blurb: 'Retro sprites: chunky pixels, limited palette, 1px outline.',
    pixel: 4,
    compose(v, L, k) {
      // the layers for this style are rendered at 1/4 size; compose small, then scale up crisp
      const s = v.small;
      const c = s.getContext('2d');
      c.clearRect(0, 0, s.width, s.height);
      // limited palette on the sprites only (the soft sky would band badly)
      posterize(L.chars, 5);
      c.drawImage(L.bg, 0, 0);
      outlined(c, L.chars, 1, '#120812', v.tmp1);
      c.drawImage(L.chars, 0, 0);
      c.drawImage(L.fx, 0, 0);
      v.ctx.imageSmoothingEnabled = false;
      v.ctx.drawImage(s, 0, 0, v.canvas.width, v.canvas.height);
      v.ctx.imageSmoothingEnabled = true;
    },
  },
  {
    id: 'E', name: 'Shadow & Ember', blurb: 'Ink silhouettes lit by the lantern: glowing edges, bright weapons.',
    shadow: true,
    compose(v, L, k) {
      const ctx = v.ctx;
      ctx.drawImage(L.bg, 0, 0);
      ctx.save(); ctx.fillStyle = 'rgba(6,2,10,0.35)'; ctx.fillRect(0, 0, v.canvas.width, v.canvas.height); ctx.restore();
      // warm glow behind the silhouettes
      ctx.save(); ctx.filter = `blur(${6 * k}px)`; ctx.globalAlpha = 0.55; ctx.drawImage(tinted(L.chars, '#ff8a3d', v.tmp1), 0, 0); ctx.restore();
      ctx.drawImage(tinted(L.chars, '#0d0810', v.tmp2), 0, 0);
      // ember rim light along the upper-left edges (lantern side) + a thin cool rim opposite
      ctx.drawImage(rim(L.chars, 2.2 * k, 2.2 * k, 'rgba(255,190,110,0.95)', v.tmp1), 0, 0);
      ctx.drawImage(rim(L.chars, -1.5 * k, -1.5 * k, 'rgba(150,160,255,0.45)', v.tmp1), 0, 0);
      // bright details kept on top: weapons, eyes, flames (drawn by the lab into `glow`)
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(L.glow, 0, 0); ctx.drawImage(L.fx, 0, 0); ctx.restore();
    },
  },
  {
    id: 'F', name: 'Storybook', blurb: 'Warm paper grain, soft brown ink lines, watercolour tones.',
    compose(v, L, k) {
      const ctx = v.ctx;
      ctx.save(); ctx.filter = 'sepia(0.35) saturate(0.8) brightness(1.08)'; ctx.drawImage(L.bg, 0, 0); ctx.restore();
      outlined(ctx, L.chars, 1.6 * k, 'rgba(70,40,25,0.85)', v.tmp1);
      ctx.save(); ctx.filter = 'sepia(0.2) saturate(0.85) brightness(1.06)'; ctx.drawImage(L.chars, 0, 0); ctx.restore();
      ctx.drawImage(rim(L.chars, -2.5 * k, -2.5 * k, 'rgba(90,50,40,0.22)', v.tmp2), 0, 0); // watercolour pooling on shadow edges
      ctx.drawImage(L.fx, 0, 0);
      // paper grain over everything
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.5;
      ctx.fillStyle = ctx.createPattern(paper(), 'repeat'); ctx.fillRect(0, 0, v.canvas.width, v.canvas.height); ctx.restore();
    },
  },
];

let paperTex = null;
function paper() {
  if (paperTex) return paperTex;
  paperTex = layer(192, 192);
  const c = paperTex.getContext('2d'), img = c.createImageData(192, 192);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 215 + rnd() * 40;
    img.data[i] = n; img.data[i + 1] = n * 0.96; img.data[i + 2] = n * 0.88; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return paperTex;
}

// Portraits (Hero tab, gear doll, class picker) get the same finish as the
// battlefield, minus backgrounds and paper grain. draw(ctx) paints the sprite
// in CSS pixels.
export function drawStyledPortrait(ctx, w, h, dpr, styleId, draw) {
  const pix = styleId === 'D' ? 3 : 1;
  const L = layer(w * dpr / pix, h * dpr / pix);
  const lc = L.getContext('2d');
  lc.setTransform(dpr / pix, 0, 0, dpr / pix, 0, 0);
  draw(lc);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const k = dpr;
  if (styleId === 'B') { outlined(ctx, L, 2.4 * k, '#140a12'); ctx.filter = 'saturate(1.35) contrast(1.08)'; ctx.drawImage(L, 0, 0); ctx.filter = 'none'; ctx.drawImage(rim(L, -2.5 * k, -2.5 * k, 'rgba(20,8,24,0.3)'), 0, 0); }
  else if (styleId === 'C') { outlined(ctx, L, 2 * k, '#3a1f3e'); ctx.filter = 'saturate(1.2) brightness(1.08)'; ctx.drawImage(L, 0, 0); }
  else if (styleId === 'F') { outlined(ctx, L, 1.5 * k, 'rgba(70,40,25,0.85)'); ctx.filter = 'sepia(0.2) saturate(0.85) brightness(1.06)'; ctx.drawImage(L, 0, 0); ctx.filter = 'none'; ctx.drawImage(rim(L, -2 * k, -2 * k, 'rgba(90,50,40,0.22)'), 0, 0); }
  else if (styleId === 'D') { posterize(L, 5); const t = layer(L.width, L.height); const tc = t.getContext('2d'); outlined(tc, L, 1, '#120812'); tc.drawImage(L, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(t, 0, 0, ctx.canvas.width, ctx.canvas.height); }
  else ctx.drawImage(L, 0, 0);
  ctx.restore();
}

export { layer };
