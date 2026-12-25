'use strict';

// Track 6 · the mail interface (OPEN-17, P-31). There is no mail provider: a new recipient is T3, owner (c).
// Production gets the no-op transport, which delivers nothing; tests swap in the memory transport, which only
// exists under NODE_ENV=test. Nothing here ever logs an address, a code or a token.

process.env.NODE_ENV = 'test';

const mail = require('../app/services/mail');

afterEach(() => { mail.resetTransportForTests(); });

describe('mail interface', () => {
  it('the default transport is the no-op: nothing is delivered and isDeliverable() is false', async () => {
    expect(mail.isDeliverable()).toBe(false);
    const out = await mail.send('password_changed', { to: 'a@example.test', lang: 'he', vars: {} });
    expect(out).toEqual({ sent: false });
  });

  it('the memory transport records what would be sent, and is deliverable', async () => {
    const box = mail.createMemoryTransport();
    mail.setTransportForTests(box);
    expect(mail.isDeliverable()).toBe(true);
    const out = await mail.send('code', { to: 'a@example.test', lang: 'en', vars: { purpose: 'signup', code: '123456' } });
    expect(out).toEqual({ sent: true });
    expect(box.sent).toEqual([{ kind: 'code', to: 'a@example.test', lang: 'en', vars: { purpose: 'signup', code: '123456' } }]);
  });

  it('refuses an unknown kind and a missing address before any transport sees it', async () => {
    const box = mail.createMemoryTransport();
    mail.setTransportForTests(box);
    await expect(mail.send('newsletter', { to: 'a@example.test', vars: {} })).rejects.toThrow(TypeError);
    await expect(mail.send('code', { to: '', vars: {} })).rejects.toThrow(TypeError);
    expect(box.sent).toHaveLength(0);
  });

  it('cannot wire a test transport outside NODE_ENV=test', () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(() => mail.setTransportForTests(mail.createMemoryTransport())).toThrow();
      expect(mail.isDeliverable()).toBe(false);
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it('a transport failure answers { sent: false } and never throws or logs the address', async () => {
    const spies = ['log', 'info', 'warn', 'error'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    mail.setTransportForTests({ deliverable: true, async deliver() { throw new Error('smtp down for a@example.test'); } });
    const out = await mail.send('export_prepared', { to: 'a@example.test', vars: { model: 'Pixel', at: '2026-12-17T10:00:00Z' } });
    expect(out).toEqual({ sent: false });
    const printed = spies.flatMap((s) => s.mock.calls.flat().map(String)).join('\n');
    expect(printed).not.toContain('a@example.test');
    spies.forEach((s) => s.mockRestore());
  });

  it('RA-19: a transport that never answers is cut at the deadline: { sent: false }, with no address or error text printed', async () => {
    const spies = ['log', 'info', 'warn', 'error'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    mail.setDeadlineForTests(50);
    try {
      mail.setTransportForTests({ deliverable: true, deliver() { return new Promise(() => {}); } });
      const started = Date.now();
      const out = await mail.send('code', { to: 'a@example.test', vars: { purpose: 'signup', code: '123456' } });
      expect(out).toEqual({ sent: false });
      expect(Date.now() - started).toBeLessThan(2000);
      const printed = spies.flatMap((s) => s.mock.calls.flat().map(String)).join('\n');
      expect(printed).toContain('outcome=timeout');
      expect(printed).not.toMatch(/a@example\.test|123456/);
    } finally {
      mail.resetTransportForTests();
      spies.forEach((s) => s.mockRestore());
    }
  });

  it('RA-19: a transport that answers inside the deadline is untouched by it', async () => {
    mail.setDeadlineForTests(500);
    const box = mail.createMemoryTransport();
    mail.setTransportForTests(box);
    expect(await mail.send('password_changed', { to: 'a@example.test', vars: {} })).toEqual({ sent: true });
  });

  it('lists exactly the account mails the contracts name', () => {
    expect([...mail.KINDS].sort()).toEqual(
      ['account_exists', 'code', 'email_changed', 'export_prepared', 'google_linked', 'google_unlinked', 'password_changed', 'sign_in_without_phone'].sort(),
    );
  });
});
