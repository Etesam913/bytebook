import { describe, expect, it } from 'bun:test';
import { computeFloatingCoords } from './floating-position';

describe('computeFloatingCoords', () => {
  it('centers above the reference with offset and clamps to container bounds', () => {
    const coords = computeFloatingCoords({
      referenceRect: {
        top: 100,
        left: 260,
        right: 260,
        bottom: 100,
        width: 0,
        height: 0,
      },
      floatingWidth: 120,
      floatingHeight: 40,
      bounds: { left: 240, top: 0, right: 800, bottom: 600 },
      placement: 'top',
      offsetPx: 6,
      flip: true,
      shiftPadding: 8,
    });

    expect(coords).toEqual({ x: 248, y: 54 });
  });

  it('flips from top to bottom when clipped at the top edge', () => {
    const coords = computeFloatingCoords({
      referenceRect: {
        top: 20,
        left: 300,
        right: 300,
        bottom: 20,
        width: 0,
        height: 0,
      },
      floatingWidth: 100,
      floatingHeight: 40,
      bounds: { left: 0, top: 0, right: 800, bottom: 600 },
      placement: 'top',
      offsetPx: 6,
      flip: true,
      shiftPadding: 8,
    });

    expect(coords).toEqual({ x: 250, y: 26 });
  });

  it('positions to the left of the anchor and clamps vertically', () => {
    const coords = computeFloatingCoords({
      referenceRect: {
        top: 10,
        left: 200,
        right: 200,
        bottom: 10,
        width: 0,
        height: 0,
      },
      floatingWidth: 20,
      floatingHeight: 20,
      bounds: { left: 0, top: 0, right: 800, bottom: 600 },
      placement: 'left',
      offsetPx: -9,
      flip: false,
      shiftPadding: 8,
    });

    expect(coords).toEqual({ x: 189, y: 8 });
  });
});
