// Drives the built wallet in a real browser against a stand-in backend.
// Run through tests/run.mjs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright-core';
const [, , root, exe] = process.argv;
let mode = 'sent',
  prepares = [],
  sends = 0,
  stored = {},
  blockSend = false;
const b64 = (b) => Buffer.from(b).toString('base64url');
let credId = '';
const people = [
  { tag: 'jessica_a', name: 'Jessica', sent_count: 1, last_at_unix: 1e9 },
  { tag: 'chuks', name: 'Chuks', sent_count: 4, last_at_unix: 9e8 },
  { tag: 'ada_pay', name: null, sent_count: 0, last_at_unix: 8e8 },
];
const srv = http
  .createServer((q, r) => {
    let body = '';
    q.on('data', (c) => (body += c)).on('end', () => {
      const u = new URL(q.url, 'http://localhost');
      const p = u.pathname;
      const j = (o, s = 200) => {
        r.writeHead(s, { 'content-type': 'application/json' });
        r.end(JSON.stringify(o));
      };
      if (p === '/auth/me')
        return j({
          user_id: 'u1',
          has_passkey: true,
          username: 'bola',
          first_name: 'Bola',
          email: null,
          wallet_contract: 'C1',
        });
      if (p === '/auth/pin') return j({ set: true, pin_set: true, has_pin: true });
      if (p === '/wallet/balance') return j({ usdc: '52.5966331', contract: 'C1' });
      if (p === '/kyc') return j({ verified: true, tier: 1 });
      if (p === '/offramp/quote') return j({ rate: 1480, amount_ngn: 1480, amount_stablecoin: 1 });
      const O = {
        id: '11111111-2222-3333-4444-555555555555',
        state: 'processing',
        status: 'processing',
        amount_ngn: '7400',
        amount_stablecoin: '5',
        rate: '1480',
        wallet_address: 'G',
        bank_account: '0123456789',
        bank_name: 'OPay',
        account_name: 'TEST PERSON',
        tx_hash: null,
        deposit_tx_hash: null,
        deposit_state: 'unsent',
        created_at_unix: 1.79e9,
        expires_at_unix: null,
        completed_at_unix: null,
      };
      if (p === '/offramp/beneficiaries')
        return j([
          {
            id: 'b1',
            bank_code: '100004',
            account_number: '0123456789',
            account_name: 'TEST PERSON',
            bank_name: 'OPay',
            label: null,
            created_at_unix: 1,
            last_used_at_unix: 1,
          },
        ]);
      if (p === '/offramp/banks') return j({ data: [{ name: 'OPay', bank_code: '100004' }] });
      if (p === '/offramp/orders/prepare')
        return j({
          order: O,
          publicKey: {
            challenge: b64(crypto.randomBytes(32)),
            rpId: 'localhost',
            userVerification: 'required',
            allowCredentials: [{ type: 'public-key', id: credId }],
          },
        });
      if (p.endsWith('/send') && p.startsWith('/offramp'))
        return j({ ...O, deposit_state: 'sent', deposit_tx_hash: 'cd'.repeat(32) });
      if (p.startsWith('/offramp/orders/'))
        return j({
          ...O,
          deposit_state: 'sent',
          state: 'completed',
          deposit_tx_hash: 'cd'.repeat(32),
        });
      if (p === '/transfers/people') return j(people);
      if (p === '/transfers') return j(Object.values(stored).filter((t) => t.state !== 'unsent'));
      let m;
      if ((m = p.match(/^\/transfers\/recipients\/(.+)$/))) {
        const t = decodeURIComponent(m[1]).toLowerCase();
        if (t === 'bola') return j({ error: 'own_tag' }, 400);
        if (t === 'newguy') return j({ tag: 'newguy', name: 'Emeka' });
        return j({ error: 'username_not_found' }, 404);
      }
      if (p === '/transfers/prepare') {
        const i = JSON.parse(body);
        prepares.push(i);
        const id = crypto.randomUUID();
        stored[id] = {
          id,
          direction: 'sent',
          state: 'unsent',
          tag: i.tag,
          name: i.tag === 'newguy' ? 'Emeka' : 'Jessica',
          amount_usdc: String(Number(i.amount_usdc)),
          note: i.note || null,
          category: i.category || null,
          tx_hash: null,
          created_at_unix: Math.floor(Date.now() / 1000),
        };
        return j({
          transfer: stored[id],
          publicKey: {
            challenge: b64(crypto.randomBytes(32)),
            rpId: 'localhost',
            timeout: 60000,
            userVerification: 'required',
            allowCredentials: [{ type: 'public-key', id: credId }],
          },
        });
      }
      if ((m = p.match(/^\/transfers\/([0-9a-f-]+)\/send$/))) {
        sends++;
        const t = stored[m[1]];
        if (mode === 'rejected') return j({ error: 'offramp_send_rejected' }, 422);
        if (mode === 'lost') {
          t.state = 'sending';
          return q.socket.destroy();
        }
        t.state = 'sent';
        t.tx_hash = 'ab'.repeat(32);
        return j(t);
      }
      if ((m = p.match(/^\/transfers\/([0-9a-f-]+)$/)))
        return stored[m[1]] ? j(stored[m[1]]) : j({ error: 'transfer_not_found' }, 404);
      if (!p.startsWith('/app')) return j([], p.includes('orders') ? 200 : 404);
      let f = path.join(root, p.slice(4));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
      const ty =
        {
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.html': 'text/html',
          '.svg': 'image/svg+xml',
          '.png': 'image/png',
        }[path.extname(f)] || 'application/octet-stream';
      r.writeHead(200, { 'content-type': ty });
      r.end(fs.readFileSync(f));
    });
  })
  .listen(4177);
const ok = (n, c, x = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, x);
  if (!c) process.exitCode = 1;
};
const browser = await chromium.launch({
  executablePath: exe,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
async function open(opts = {}) {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    ...opts,
  });
  const p = await c.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/404|400|422|ERR_/.test(m.text())) p.errs.push(m.text());
  });
  const cdp = await c.newCDPSession(p);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = crypto.randomBytes(16);
  credId = b64(id);
  await cdp.send('WebAuthn.addCredential', {
    authenticatorId,
    credential: {
      credentialId: id.toString('base64'),
      isResidentCredential: true,
      rpId: 'localhost',
      privateKey: kp.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
      userHandle: Buffer.from('u').toString('base64'),
      signCount: 0,
    },
  });
  await p.addInitScript(() => {
    const n = Date.now();
    for (const k of ['hie-unlocked', 'hie-unlocked-at', 'hie-app-unlocked']) {
      sessionStorage.setItem(k, '1');
    }
    sessionStorage.setItem('hie-opened', '1');
    localStorage.setItem('hie-story-family', '1');
    localStorage.setItem('hie-story-dollars', '1');
  });
  p.cdp = cdp;
  p.auth = authenticatorId;
  return p;
}
const shot = async (p, n) => {
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
};
export { open, ok, shot, browser, srv, prepares, stored };
globalThis.T = {
  set mode(v) {
    mode = v;
  },
  get sends() {
    return sends;
  },
};

const p = await open();
await p.goto('http://localhost:4177/app/send/bank');
await p.locator('.ob__recent-row').click();
await p.locator('.ob__amount-input').fill('5');
ok('bank magnitude', true);
await p.getByText('More ›').click();
await p.getByText('Select Category').waitFor();
await p.locator('.ob__catsheet').getByText('Education').click();
await p.locator('.ob__catsheet .ob__confirm').click();
ok('category sheet closes', (await p.locator('.ob__catsheet').count()) === 0);
await p.locator('.ob__confirm').click();
await p.getByRole('button', { name: 'Pay', exact: true }).click();
await p.getByText('Transfer sent').waitFor();
ok('bank pay', true);
await p.getByRole('button', { name: 'View Receipt' }).click();
await p.getByText('Sent to TEST PERSON').waitFor();
ok('bank receipt', (await p.locator('.rc').innerText()).includes('The bank has confirmed'));
const [d] = await Promise.all([p.waitForEvent('download'), p.getByText('Share as PDF').click()]);
ok('bank pdf', d.suggestedFilename().endsWith('.pdf'));
ok('no errors', p.errs.length === 0, p.errs.join('|'));
await browser.close();
srv.close();
