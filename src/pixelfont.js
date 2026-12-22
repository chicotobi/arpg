// 3x5 bitmap font: each glyph is five rows of '1' (lit) / '0' (empty) columns.
// Drawn with integer fillRects so HUD text stays as crisp as the pixel art.
const GLYPHS_3x5 = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '110', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['110', '001', '010', '100', '111'],
  3: ['110', '001', '010', '001', '110'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '110', '001', '110'],
  6: ['011', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '110'],
  '/': ['001', '001', '010', '100', '100'],
  '-': ['000', '000', '111', '000', '000'],
  ':': ['000', '010', '000', '010', '000'],
  '.': ['000', '000', '000', '000', '010'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['110', '001', '010', '000', '010'],
  '•': ['000', '000', '010', '000', '000'],
  '>': ['100', '010', '001', '010', '100'],
  '<': ['001', '010', '100', '010', '001'],
  '(': ['010', '100', '100', '100', '010'],
  ')': ['010', '001', '001', '001', '010'],
  '+': ['000', '010', '111', '010', '000'],
  ',': ['000', '000', '000', '010', '100'],
  '%': ['101', '001', '010', '100', '101'],
  ' ': ['000', '000', '000', '000', '000'],
};

const GLYPH_WIDTH = 3;
const GLYPH_GAP = 1;

function glyphFor(char) {
  const glyph = GLYPHS_3x5[char.toUpperCase()];
  if (!glyph) throw new Error(`pixelfont: no glyph for ${JSON.stringify(char)}`);
  return glyph;
}

export function measurePixelText(text, scale = 1) {
  if (!text.length) return 0;
  return (text.length * (GLYPH_WIDTH + GLYPH_GAP) - GLYPH_GAP) * scale;
}

function drawGlyphs(ctx, text, x, y, scale) {
  let cursor = x;
  for (const char of text) {
    glyphFor(char).forEach((row, py) => {
      for (let px = 0; px < GLYPH_WIDTH; px++) {
        if (row[px] === '1') ctx.fillRect(cursor + px * scale, y + py * scale, scale, scale);
      }
    });
    cursor += (GLYPH_WIDTH + GLYPH_GAP) * scale;
  }
}

// align: 'left' | 'center' | 'right' relative to x; y is the top of the glyphs.
export function drawPixelText(ctx, text, x, y, { color = '#fff4d6', align = 'left', scale = 1, shadow } = {}) {
  const width = measurePixelText(text, scale);
  const left = Math.round(align === 'center' ? x - width / 2 : align === 'right' ? x - width : x);
  const top = Math.round(y);
  if (shadow) {
    ctx.fillStyle = shadow;
    drawGlyphs(ctx, text, left + scale, top + scale, scale);
  }
  ctx.fillStyle = color;
  drawGlyphs(ctx, text, left, top, scale);
  return width;
}
