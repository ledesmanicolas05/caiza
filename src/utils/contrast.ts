/** WCAG 2.x contrast helpers (supports #RRGGBB and rgba() over an opaque background). */

type RGB = [number, number, number];

function parseHex(hex: string): RGB {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

/** Resolves a color (hex or rgba) to opaque RGB by blending it over `background`. */
export function resolveColor(color: string, background: string): RGB {
  const m = color.match(/^rgba?\(([^)]+)\)$/);
  if (!m) return parseHex(color);
  const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
  const bg = parseHex(background);
  return [r, g, b].map((c, i) => Math.round(c * a + bg[i] * (1 - a))) as RGB;
}

function luminance([r, g, b]: RGB): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(resolveColor(foreground, background));
  const b = luminance(parseHex(background));
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}
