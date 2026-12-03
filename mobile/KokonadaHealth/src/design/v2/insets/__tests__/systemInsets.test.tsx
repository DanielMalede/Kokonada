// UI-528 T1: the one inset port. Insets are measured once per window by an adapter (the app's
// SystemInsetsRoot, later the lab's stage) and read here; v2 components never measure, they take props.

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SystemInsetsContext, useSystemInsets, keyboardOverlap, type SystemInsets } from '../systemInsets.ts';

function Probe({ onRead }: { onRead: (v: SystemInsets) => void }) {
  onRead(useSystemInsets());
  return null;
}

describe('useSystemInsets', () => {
  it('throws outside a provider: a missing provider is a loud bug, never zeros', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => {
      ReactTestRenderer.act(() => { ReactTestRenderer.create(<Probe onRead={() => {}} />); });
    }).toThrow(/SystemInsets/);
    spy.mockRestore();
  });

  it('passes the provider value through unchanged', () => {
    const value: SystemInsets = { top: 24, bottom: 48, start: 3, end: 7, keyboard: 0 };
    let read: SystemInsets | undefined;
    ReactTestRenderer.act(() => {
      ReactTestRenderer.create(
        <SystemInsetsContext.Provider value={value}><Probe onRead={(v) => { read = v; }} /></SystemInsetsContext.Provider>,
      );
    });
    expect(read).toEqual({ top: 24, bottom: 48, start: 3, end: 7, keyboard: 0 });
  });
});

describe('the port module', () => {
  it('imports react only, so the Design Lab can adopt it under its package allow-list', () => {
    const fs = require('fs');
    const path = require('path');
    const src: string = fs.readFileSync(path.join(__dirname, '..', 'systemInsets.ts'), 'utf8');
    const specifiers = [...src.matchAll(/(?:from|import|require\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    expect(specifiers).toEqual(['react']);
  });
});

describe('keyboardOverlap(rootBottom, keyboardTopScreenY)', () => {
  it('a closed keyboard (its top at or below the root bottom) overlaps 0', () => {
    expect(keyboardOverlap(800, 800)).toBe(0);
    expect(keyboardOverlap(800, 900)).toBe(0);
  });

  it('a root that already ends above the top of the keyboard overlaps 0', () => {
    // Nothing of the measured root is covered. (Not a claim about window metrics: see RA-2.)
    expect(keyboardOverlap(500, 560)).toBe(0);
  });

  it('a root reaching the bottom of the screen gives the full overlap', () => {
    expect(keyboardOverlap(800, 500)).toBe(300);
  });

  it('never more than the root itself', () => {
    expect(keyboardOverlap(800, -20)).toBe(800);
  });

  it('NaN, infinite or negative inputs give 0', () => {
    expect(keyboardOverlap(Number.NaN, 500)).toBe(0);
    expect(keyboardOverlap(800, Number.NaN)).toBe(0);
    expect(keyboardOverlap(Number.POSITIVE_INFINITY, 500)).toBe(0);
    expect(keyboardOverlap(800, Number.NEGATIVE_INFINITY)).toBe(0);
    expect(keyboardOverlap(-800, 500)).toBe(0);
  });

  it('keeps fractional dp exactly', () => {
    expect(keyboardOverlap(780.5, 500.25)).toBeCloseTo(280.25, 10);
  });
});
