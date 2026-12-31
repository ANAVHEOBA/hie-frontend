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
  { tag: 'jessica_a', name: 'Tunde', sent_count: 1, last_at_unix: 1e9 },
  { tag: 'chuks', name: 'Tunde', sent_count: 4, last_at_unix: 9e8 },
  { tag: 'ada_pay', name: null, sent_count: 0, last_at_unix: 8e8 },
];
globalThis.T = {
  set mode(v) {
    mode = v;
  },
  get sends() {
    return sends;
  },
};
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
{
  const U = 'http://localhost:4177/app/send/tag';
  let p = await open();
  await p.goto(U);
  await p.getByText('Suggested Recipient').waitFor();
  await p.waitForTimeout(400);
  await shot(p, '1-home');
  ok(
    'suggests most-paid person',
    (await p.locator('.tg__suggested').innerText()).includes('chuks'),
  );
  await p.getByText('Connections').click();
  ok(
    'connections A–Z',
    (await p.locator('.tg__row .tg__name').allInnerTexts()).join() === '@ada_pay,@chuks,@jessica_a',
  );
  await p.getByText('Recents').click();
  const box = p.getByPlaceholder('Enter Hie tag');
  await box.fill('bola');
  await p.getByText("That's your own tag.").waitFor();
  await box.fill('nobody_x');
  await p.getByText('Nobody has that Hie tag.').waitFor();
  await box.fill('@newguy');
  await p.locator('.tg__result', { hasText: '@newguy' }).waitFor();
  ok('exact tag finds a stranger', true);
  await box.fill('Jess');
  await p.waitForTimeout(500);
  await shot(p, '2-results');
  ok(
    'match highlighted',
    (await p.locator('.tg__result .tg__name .tg__mark').innerText()) === 'jess',
  );
  await p.locator('.tg__result').first().click();
  await p.waitForTimeout(300);
  ok('confirm off at zero', await p.locator('.tg__key--confirm').isDisabled());
  await shot(p, '3-amount');
  for (const k of ['9', '9'])
    await p.locator('.tg__key', { hasText: new RegExp('^' + k + '$') }).click();
  ok(
    'over balance blocked',
    (await p.locator('.tg__key--confirm').isDisabled()) &&
      (await p.getByText('more than your balance').isVisible()),
  );
  for (let i = 0; i < 2; i++) await p.getByLabel('Delete').click();
  for (const k of ['1', '2', '.', '5', '0', '7'])
    await p
      .locator('.tg__key', { hasText: k === '.' ? /^\.$/ : new RegExp('^' + k + '$') })
      .click();
  ok('pad stops at cents', (await p.getByLabel('Amount in USDC').inputValue()) === '12.50');
  await p.getByLabel('Remark').fill('lunch');
  ok('pad hides for typing', (await p.locator('.tg__pad').count()) === 0);
  await p.getByText('Family & Friends').click();
  await shot(p, '3b-filled');
  await p.locator('.ob__confirm').click();
  await p.getByText('Reminder').waitFor();
  await p.waitForTimeout(400);
  await shot(p, '4-reminder');
  ok(
    'prepared once with the right details',
    prepares.length === 1 &&
      JSON.stringify(prepares[0]) ===
        JSON.stringify({
          tag: 'jessica_a',
          amount_usdc: '12.50',
          note: 'lunch',
          category: 'Family & Friends',
        }),
    JSON.stringify(prepares),
  );
  await p.getByRole('button', { name: 'Continue' }).click();
  const pay = p.getByRole('button', { name: 'Pay', exact: true });
  await pay.waitFor();
  await p.waitForTimeout(300);
  await shot(p, '5-cashier');
  ok('Google name never shown', !(await p.content()).includes('Tunde'));
  ok('no money before Pay', T.sends === 0);
  await pay.click();
  await p.getByText('Transfer successful').waitFor();
  await p.waitForTimeout(600);
  await shot(p, '6-done');
  ok('one send', T.sends === 1 && prepares.length === 1);
  await p.getByRole('button', { name: 'View Receipt' }).click();
  await p.getByText('Sent to @jessica_a').waitFor();
  await p.waitForTimeout(400);
  await shot(p, '7-receipt');
  ok('receipt successful', await p.getByText('Successful').isVisible());
  const [d] = await Promise.all([
    p.waitForEvent('download', { timeout: 8000 }).catch(() => null),
    p.getByText('Share as image').click(),
  ]);
  if (d && process.env.SHOTS) await d.saveAs(`${process.env.SHOTS}/share.png`);
  console.log('share', Boolean(d));
  await p.goto('http://localhost:4177/app/activity');
  await p.getByText('To @jessica_a').waitFor();
  ok('in activity', true);
  ok('no page errors', p.errs.length === 0, p.errs.join('|').slice(0, 600));
  await p.context().close();
  async function quick(m) {
    T.mode = m;
    const p = await open();
    p.posts = 0;
    p.on('request', (q) => {
      if (q.url().endsWith('/send')) p.posts++;
    });
    await p.goto(U + '?to=newguy');
    await p.locator('.tg__result', { hasText: '@newguy' }).click();
    await p.locator('.tg__key', { hasText: /^5$/ }).click();
    await p.locator('.tg__key--confirm').click();
    await p.getByRole('button', { name: 'Continue' }).click();
    await p.getByRole('button', { name: 'Pay', exact: true }).click();
    return p;
  }
  let before = T.sends;
  p = await quick('rejected');
  await p.getByText('Transfer failed').waitFor();
  ok(
    'refused: says no money left',
    (await p.locator('.ob__outcome-text').innerText()).includes('No money left your wallet'),
  );
  await p.context().close();
  p = await quick('lost');
  await p.getByText('Checking your transfer').waitFor();
  ok(
    'lost answer: never says failed, never resends',
    (await p.locator('.ob__outcome-text').innerText()).includes("Don't send it again") &&
      p.posts === 1,
    `app asked ${p.posts} time(s)`,
  );
  await p.context().close();
  p = await quick('slow');
  let t0 = Date.now();
  await p.getByText('Sending your money', { exact: true }).waitFor();
  ok('answers right after approval', Date.now() - t0 < 1000, Date.now() - t0 + 'ms');
  ok('does not claim success early', (await p.getByText('Transfer successful').count()) === 0);
  await p.waitForTimeout(500);
  await shot(p, '11-sending');
  await p.getByText('Transfer successful').waitFor();
  ok('turns successful by itself', p.posts === 1);
  await p.context().close();
  p = await quick('slow');
  await p.getByText('Sending your money', { exact: true }).waitFor();
  await p.getByRole('button', { name: 'View Receipt' }).click();
  await p.getByText('Successful').waitFor({ timeout: 12000 });
  ok(
    'can leave; receipt finishes',
    p.posts === 1 && p.errs.length === 0,
    p.errs.join().slice(0, 300),
  );
  await p.context().close();
  T.mode = 'sent';
  p = await open();
  await p.goto(U + '?scan=1');
  await p.getByText('My code').click();
  await p.waitForTimeout(300);
  await shot(p, '8-code');
  ok('my code', await p.getByText('@bola', { exact: true }).isVisible());
  await p.getByRole('button', { name: 'Scan', exact: true }).click();
  await p.waitForTimeout(1500);
  await shot(p, '9-scan');
  ok('scan errors', p.errs.length === 0, p.errs.join('|').slice(0, 400));
  await p.context().close();
  p = await open({ viewport: { width: 1280, height: 860 }, hasTouch: false, isMobile: false });
  await p.goto(U);
  await p.locator('.tg__row').first().click();
  await p.waitForTimeout(300);
  ok('desktop has no pad', (await p.locator('.tg__pad').count()) === 0);
  await shot(p, '10-desktop');
  await browser.close();
  srv.close();
}
