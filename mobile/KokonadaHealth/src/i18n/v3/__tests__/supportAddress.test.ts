// W-03: one rule for "the support address is not set yet": a bracketed placeholder is never an address.
import { addressIsSet } from '../supportAddress';

it.each([['[כתובת התמיכה]', false], ['[support address]', false], ['', false], ['help@example.com', true]] as const)('%s -> %s', (addr, set) => {
  expect(addressIsSet(addr)).toBe(set);
});
