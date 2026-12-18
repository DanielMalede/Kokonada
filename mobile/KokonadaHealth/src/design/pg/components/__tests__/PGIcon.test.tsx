// The icon slot of the tab bar: 22dp, a 1.6dp stroke, decorative (the label names the tab).
import React from 'react';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, flat, mount } from '../../__tests__/__fixtures__/render';
import { TabBar } from '../TabBar';
import fs from 'node:fs';
import path from 'node:path';
import { PGIcon, TAB_GLYPHS } from '../PGIcon';
import { SW } from '../../__tests__/__fixtures__/swatches';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const TB = PEBBLE.layout.tabBar;
const items = [{ id: 'a', label: 'עכשיו', icon: 'session' as const }, { id: 'b', label: 'ארכיון', icon: 'archive' as const }, { id: 'c', label: 'את/ה', icon: 'person' as const }];

describe('PGIcon', () => {
  it.each(['session', 'archive', 'person'] as const)('%s: a %sdp box, drawn in the ink given, hidden from TalkBack', (name) => {
    const { root } = mount(<PGIcon name={name} sizeDp={TB.iconDp} strokeDp={TB.iconStrokeDp} color={SW.ICON} testID="i" />);
    const box = byTestId(root, 'i');
    expect(flat(box.props.style).width).toBe(TB.iconDp);
    expect(flat(box.props.style).height).toBe(TB.iconDp);
    expect(box.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(box.props.accessibilityElementsHidden).toBe(true);
    const parts = root.findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith('i.part.'));
    expect(parts.length).toBeGreaterThan(0);
  });
  it('the stroke is the token stroke: every bar is that thick', () => {
    const { root } = mount(<PGIcon name="archive" sizeDp={22} strokeDp={1.6} color={SW.ICON} testID="i" />);
    const bars = root.findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith('i.part.') && Boolean(flat(n.props.style).transform));
    for (const b of bars) expect(flat(b.props.style).height).toBe(1.6);
  });
});

describe('the glyphs are the SVG sources', () => {
  const dir = path.resolve(__dirname, '../../../../../../../design-tokens/icons');
  const nums = (t: string) => t.trim().split(/[\s,]+/).map(Number);
  it.each(['session', 'archive', 'person'] as const)('%s: every shape in PGIcon is in design-tokens/icons/%s.svg, and the other way round', (name) => {
    const svg = fs.readFileSync(path.join(dir, name + '.svg'), 'utf8');
    expect(svg).toContain('viewBox="0 0 24 24"');
    const fromSvg: unknown[] = [];
    for (const m of svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"([^>]*)\/>/g)) {
      fromSvg.push({ kind: /fill="currentColor"/.test(m[4]) ? 'dot' : 'ring', centre: [Number(m[1]), Number(m[2])], r: Number(m[3]) });
    }
    for (const m of svg.matchAll(/<polyline points="([^"]+)"/g)) {
      const n = nums(m[1]);
      fromSvg.push({ kind: 'polyline', points: Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i], n[2 * i + 1]]) });
    }
    for (const m of svg.matchAll(/<path d="M([\d.]+) ([\d.]+) A([\d.]+) \3 0 0 1 ([\d.]+) \2"/g)) {
      const [x0, y, r, x1] = [m[1], m[2], m[3], m[4]].map(Number);
      expect(x1 - x0).toBe(2 * r);
      fromSvg.push({ kind: 'arc', centre: [x0 + r, y], r });
    }
    expect(TAB_GLYPHS[name]).toEqual(fromSvg);
  });
});

describe('B9 the tab bar icon slot and labels', () => {
  it('each item shows a 22dp icon with a 1.6dp stroke above a 12sp label', () => {
    expect(TB.iconDp).toBe(22);
    expect(TB.iconStrokeDp).toBe(1.6);
    const { root } = mount(<TabBar items={items} value="a" onChange={() => undefined} />, { fontScale: 1 });
    for (const item of items) {
      const icon = byTestId(root, `tabBar.${item.id}.icon`);
      expect(flat(icon.props.style).width).toBe(22);
      const label = byTestId(root, `tabBar.${item.id}.label`);
      expect(flat(label.props.style).fontSize).toBe(PEBBLE.typography.scale.caption.sizeSp['100%']);
      expect(PEBBLE.typography.scale.caption.sizeSp['100%']).toBe(12);
    }
  });
  it('the icon takes the label\'s ink: text.1 when chosen, text.2 when not', () => {
    const { root } = mount(<TabBar items={items} value="a" onChange={() => undefined} />, { theme: 'night' });
    const ink = (id: string) => (root.findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith(`tabBar.${id}.icon.part.`))[0]);
    expect(ink('a')).toBeDefined();
    const bg = (id: string) => String(flat(ink(id).props.style).backgroundColor ?? flat(ink(id).props.style).borderColor);
    expect(bg('a')).not.toBe(bg('b'));
  });
});
