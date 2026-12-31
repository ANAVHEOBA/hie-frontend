// Drives the built wallet in a real browser against a stand-in backend.
// Run through tests/run.mjs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright-core';
const [, , root, exe] = process.argv;
const G = 'GDFDFOK3XVVY6VRMMPQTFNEE3TLEV5YUDFYPR4F2VEFZR7CMWCNY35DO';
let saved = [],
  checks = [];
let mode = 'sent',
  prepares = [],
  sends = 0,
  stored = {},
  blockSend = false;
const b64 = (b) => Buffer.from(b).toString('base64url');
let credId = '';
const people = [
  { tag: 'jessica_a', name: 'Tunde', sent_count: 1, last_at_unix: 1e9 },
  { tag: 'chuks', name: 'Tunde', sent_count: 4, last_at_unix: 9e8 },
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
      if (p === '/crypto/saved-addresses' && q.method === 'GET') return j(saved);
      if (p === '/crypto/saved-addresses') {
        const i = JSON.parse(body);
        const e = { memo: '', memo_type: '', id: 's' + saved.length, ...i };
        saved.push(e);
        return j(e);
      }
      if (p.startsWith('/crypto/saved-addresses/')) {
        saved = saved.filter((x) => x.id !== p.split('/').pop());
        r.writeHead(204);
        return r.end();
      }
      if (p.startsWith('/crypto/recipients/')) {
        const a = decodeURIComponent(p.split('/').pop());
        checks.push(a);
        if (a === G) return j({ address: G, tag: null, memo_required: false, muxed_id: null });
        if (a === 'GNEEDS')
          return j({ address: 'GNEEDS', tag: null, memo_required: true, muxed_id: null });
        if (a === 'MKRAKEN')
          return j({ address: G, tag: null, memo_required: false, muxed_id: '42' });
        if (a === 'CHIE') return j({ address: 'CHIE', tag: 'jessica_a' });
        return j(
          {
            error: a.startsWith('0x')
              ? 'address_not_stellar'
              : a === 'GNOUSDC'
                ? 'address_no_usdc'
                : 'address_invalid',
          },
          400,
        );
      }
      if (p === '/crypto/intents') {
        const i = JSON.parse(body);
        prepares.push(i);
        const id = crypto.randomUUID();
        stored[id] = {
          id,
          direction: 'sent',
          state: 'unsent',
          tag: null,
          address: i.address,
          memo: i.memo || null,
          amount_usdc: String(Number(i.amount_usdc)),
          note: i.note || null,
          category: null,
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
      if (p === '/transfers/people') return j(people);
      if (p === '/transfers') return j(Object.values(stored).filter((t) => t.state !== 'unsent'));
      let m;
      if ((m = p.match(/^\/transfers\/recipients\/(.+)$/))) {
        const t = decodeURIComponent(m[1]).toLowerCase();
        if (t === 'bola') return j({ error: 'own_tag' }, 400);
        if (t === 'newguy') return j({ tag: 'newguy', name: 'Tunde' });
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
          name: 'Tunde',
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
        if (mode === 'slow') {
          t.state = 'sending';
          return setTimeout(() => {
            t.state = 'sent';
            t.tx_hash = 'ab'.repeat(32);
            j(t);
          }, 4000);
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

let p = await open();
await p.goto('http://localhost:4177/app/send');
await p.waitForTimeout(500);
await shot(p, 'w0');
await p.getByText('Crypto wallet').click();
const box = p.getByLabel('Stellar address');
await box.waitFor();
ok('opens as its own page', p.url().endsWith('/send/wallet'));
await p.waitForTimeout(300);
await shot(p, 'w1');
for (const [a, t] of [
  ['0xabc', 'Ask for their Stellar one'],
  ['GNOUSDC', "can't receive USDC yet"],
  ['hello', "isn't correct"],
]) {
  await box.fill(a);
  await p.getByText(t).waitFor();
  ok('refused: ' + a, (await p.locator('.tg__found').count()) === 0);
}
await shot(p, 'w2');
await box.fill('CHIE');
await p.getByText('This wallet is on Hie').waitFor();
ok('Hie wallet shows its tag', await p.getByText('@jessica_a').isVisible());
await box.fill('web+stellar:pay?destination=' + G + '&amount=5');
await p.getByText('Ready to receive USDC').waitFor();
ok('QR link is read as its address', checks.at(-1) === G);
await shot(p, 'w3');
await p.locator('.tg__found').click();
await p.getByLabel('Amount in USDC').waitFor();
for (const k of ['2']) await p.locator('.tg__key', { hasText: /^2$/ }).click();
await p.getByLabel('Name for this address').fill('My LOBSTR');
await shot(p, 'w4');
await p.locator('.ob__confirm').click();
await p.getByText('Reminder').waitFor();
await p.waitForTimeout(400);
ok('full address shown before paying', await p.getByText(G, { exact: true }).isVisible());
await shot(p, 'w5');
ok(
  'prepared for that address',
  prepares.length === 1 &&
    prepares[0].address === G &&
    prepares[0].amount_usdc === '2.00' &&
    !prepares[0].tag,
  JSON.stringify(prepares),
);
ok('not saved before paying', saved.length === 0);
await p.getByRole('button', { name: 'Continue' }).click();
const pay = p.getByRole('button', { name: 'Pay', exact: true });
await pay.waitFor();
await p.waitForTimeout(300);
await shot(p, 'w6');
await pay.click();
await p.getByText('Transfer successful').waitFor();
await p.waitForTimeout(500);
await shot(p, 'w7');
ok('one send', T.sends === 1);
ok(
  'address saved with its name',
  saved.length === 1 && saved[0].label === 'My LOBSTR' && saved[0].address === G,
);
await p.getByRole('button', { name: 'View Receipt' }).click();
await p.getByText('Sent to GDFD…35DO').waitFor();
await p.waitForTimeout(300);
await shot(p, 'w8');
ok(
  'receipt',
  (await p.getByText('Successful').isVisible()) &&
    (await p.getByText('Stellar', { exact: true }).isVisible()),
);
await p.goto('http://localhost:4177/app/activity');
await p.getByText('To GDFD…35DO').waitFor();
ok('in activity', true);
await p.goto('http://localhost:4177/app/send/wallet');
await p.getByText('My LOBSTR').click();
await p.getByText('Ready to receive USDC').waitFor();
ok('saved one is checked again', true);
await shot(p, 'w9');
await p.locator('.tg__found').click();
ok('no second name asked', (await p.getByLabel('Name for this address').count()) === 0);
await p.getByLabel('Back').click();
await p.getByLabel('Remove My LOBSTR').click();
await p.waitForTimeout(300);
ok('can be removed', saved.length === 0);
await p.getByLabel('Scan a code').count();
ok('no page errors', p.errs.length === 0, p.errs.join('|').slice(0, 500));

// ---- exchanges
await p.goto('http://localhost:4177/app/send/wallet');
const b2 = p.getByLabel('Stellar address');
const memo = p.getByLabel('Memo', { exact: true });
await b2.fill('GNEEDS');
await p.getByText('This wallet needs a memo.').waitFor();
ok('required memo blocks Next', await p.locator('.tg__found').isDisabled());
await memo.fill('x'.repeat(29));
ok(
  'long memo refused',
  (await p.getByText('28 characters at most').isVisible()) &&
    (await p.locator('.tg__found').isDisabled()),
);
await memo.fill('0123');
ok(
  'leading zero stays text',
  (await p.getByRole('button', { name: 'ID', exact: true }).count()) === 0,
);
await b2.fill('CHIE');
await p.getByText('This wallet is on Hie').waitFor();
ok('no memo for a Hie wallet', (await memo.count()) === 0);
await b2.fill('MKRAKEN');
await p.getByText('Memo 42 is inside this address').waitFor();
ok('M address brings its memo', (await memo.count()) === 0);
await shot(p, 'x0');
await b2.fill('web+stellar:pay?destination=' + G + '&memo=777&memo_type=MEMO_TEXT');
await p.getByText('Ready to receive USDC').waitFor();
ok(
  'memo and type read from QR link',
  (await memo.inputValue()) === '777' &&
    (await p.getByRole('button', { name: 'Text', exact: true }).getAttribute('aria-pressed')) ===
      'true',
);
await b2.fill(G);
await p.getByText('Ready to receive USDC').waitFor();
ok('old memo is cleared', (await memo.inputValue()) === '');
await memo.fill('104729');
await shot(p, 'x1');
const pay2 = async () => {
  await p.locator('.tg__found').click();
  await p.getByLabel('Amount in USDC').waitFor();
  await p.locator('.tg__key', { hasText: /^3$/ }).click();
};
await pay2();
await p.getByLabel('Name for this address').fill('My exchange');
await p.locator('.ob__confirm').click();
await p.getByText('Reminder').waitFor();
await p.waitForTimeout(400);
await shot(p, 'x2');
const last = prepares.at(-1);
ok(
  'memo is sent as an ID',
  last.memo === '104729' && last.memo_type === 'id' && last.address === G,
  JSON.stringify(last),
);
ok('no missing-memo warning', (await p.getByText('Go back and add its memo').count()) === 0);
await p.getByRole('button', { name: 'Continue' }).click();
const pb = p.getByRole('button', { name: 'Pay', exact: true });
await pb.waitFor();
await pb.click();
await p.getByText('Transfer successful').waitFor();
await p.waitForTimeout(400);
ok(
  'saved with its memo',
  saved.length === 1 && saved[0].memo === '104729' && saved[0].memo_type === 'id',
);
await p.getByRole('button', { name: 'View Receipt' }).click();
await p.getByText('Sent to GDFD…35DO').waitFor();
await p.waitForTimeout(300);
ok('memo on the receipt', await p.getByText('104729').isVisible());
await shot(p, 'x3');
const rid = p.url().split('/t-').pop();
stored[rid].state = 'returned';
await p.reload();
await p.getByText('Returned', { exact: true }).waitFor();
ok('returned payment says so', await p.getByText('the money is back in yours').isVisible());
await shot(p, 'x4');
await p.goto('http://localhost:4177/app/send/wallet');
await p.getByText('My exchange').click();
await p.getByText('Ready to receive USDC').waitFor();
ok('saved memo comes back', (await memo.inputValue()) === '104729');
await memo.fill('');
await pay2();
await p.locator('.tg__key--confirm').click();
await p.getByText('Reminder').waitFor();
ok('no memo: warned before paying', await p.getByText('Go back and add its memo').isVisible());
ok('still no page errors', p.errs.length === 0, p.errs.join('|').slice(0, 500));
await browser.close();
srv.close();
