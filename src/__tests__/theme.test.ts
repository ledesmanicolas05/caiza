import { describe, expect, it } from '@jest/globals';
import { colors } from '../theme';
import { contrastRatio } from '../utils/contrast';

const SURFACES = { bg: colors.bg, card: colors.card, card2: colors.card2 };

describe('contrastRatio', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });

  it('blends rgba text over the background', () => {
    expect(contrastRatio('rgba(255,255,255,0)', '#000000')).toBeCloseTo(1);
  });
});

describe('theme meets WCAG AA (4.5:1) for small text', () => {
  const textTokens = { text: colors.text, textDim: colors.textDim, textMute: colors.textMute };
  for (const [tokenName, color] of Object.entries(textTokens)) {
    for (const [surfaceName, surface] of Object.entries(SURFACES)) {
      it(`${tokenName} on ${surfaceName}`, () => {
        expect(contrastRatio(color, surface)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it.each([
    ['green', colors.green],
    ['red', colors.red],
    ['amber', colors.amber],
    ['blue', colors.blue],
    ['violet', colors.violet],
  ])('accent %s is readable on cards', (_name, color) => {
    expect(contrastRatio(color, colors.card)).toBeGreaterThanOrEqual(4.5);
  });
});
