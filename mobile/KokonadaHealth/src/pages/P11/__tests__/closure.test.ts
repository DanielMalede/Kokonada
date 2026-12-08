// P11's source rules (spec §jest; charter §2 C7, §3; P1 §0.1): no module under src/pages/P11 reads an outcome's `stage`
// (only the sign-in adapter does) or a `message` (RA-34), none opens a URL (P11-R2-5: 0 openURL calls), and none imports
// what a page never imports. Also the route: P11.signIn, a boot route, its regulatedKeys the page's R class.

import fs from 'node:fs';
import path from 'node:path';
import { P11_REGULATED_KEYS } from '../copy/keys.ts';

jest.mock('../../../design/v2/components/BrandMark/BrandMark.tsx', () => ({ BrandMark: () => null }), { virtual: true });

const DIR = path.resolve(__dirname, '..');

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

const code = (file: string) => fs.readFileSync(file, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

describe('P11 · the closure', () => {
  const files = sources(DIR);

  it('finds the page files', () => {
    expect(files.map((f) => path.basename(f)).sort()).toEqual(['SignInPage.tsx', 'fakeSignInPort.ts', 'keys.ts', 'route.ts', 'signInModel.ts']);
  });

  it.each([
    ['an outcome stage', /\.stage\b/],
    ['a message', /\.message\b/],
    ['Linking or openURL', /\bLinking\b|\bopenURL\b/],
    ['the auth modules', /from '[^']*\/auth\/(auth|session|authSession)(\.ts)?'/],
    ['the adapters', /from '[^']*\/app\/adapters\//],
    ['the legal copy', /from '[^']*\/legal\/legalCopy/],
    ['the health config', /from '[^']*\/health\/config/],
    ['react-navigation', /@react-navigation\//],
    ['a v1 sign-in view', /from '[^']*\/auth\/GoogleSignInButton|PrivacyPolicyLink/],
  ])('no %s', (_what, pattern) => {
    for (const f of files) expect({ file: path.basename(f), hit: pattern.test(code(f)) }).toEqual({ file: path.basename(f), hit: false });
  });
});

describe('P11 · the route', () => {
  it('declares P11.signIn as the boot machine signIn route, with the page R keys', () => {
    const { ROUTES } = require('../route.ts') as typeof import('../route.ts');
    expect(ROUTES).toHaveLength(1);
    const [route] = ROUTES;
    expect(route).toMatchObject({ name: 'P11.signIn', group: 'boot', boot: 'signIn' });
    expect(route.regulatedKeys).toEqual(P11_REGULATED_KEYS);
    expect(typeof route.component).toBe('function');
  });
});
