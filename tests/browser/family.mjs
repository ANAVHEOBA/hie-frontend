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
const F = {
  g: [],
  r: [],
  ch: {},
  log: [],
  slow: false,
  refuse: false,
  fail: false,
  view() {
    const f = (x) => ({
      ...x,
      limit_usdc: String(x.limit),
      spent_usdc: String(x.spent),
      available_usdc:
        x.state === 'paused' ? '0' : String(Math.min(x.limit - x.spent, x.wallet ?? 999)),
      more_at_unix: x.spent ? Math.floor(Date.now() / 1000) + 3 * 86400 : null,
    });
    return { giving: F.g.map(f), receiving: F.r.map(f) };
  },
  apply(c) {
    const g = F.g[0];
    if (c.kind === 'add')
      F.g.push({
        id: 'a1',
        tag: c.i.tag,
        name: c.i.name || null,
        state: 'active',
        limit: Number(c.i.limit_usdc),
        spent: 0,
        period_days: c.i.period_days,
        new_passkeys: false,
      });
    if (c.kind === 'pause') g.state = 'paused';
    if (c.kind === 'resume') g.state = 'active';
    if (c.kind === 'limit') g.limit = Number(c.i.limit_usdc);
    if (c.kind === 'passkeys') g.new_passkeys = false;
    if (c.kind === 'remove') F.g = [];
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
      let m0;
      const now = () => Math.floor(Date.now() / 1000);
      const pk = () => ({
        challenge: b64(crypto.randomBytes(32)),
        rpId: 'localhost',
        timeout: 60000,
        userVerification: 'required',
        allowCredentials: [{ type: 'public-key', id: credId }],
      });
      if (p === '/family') return j(F.fail ? { error: 'x' } : F.view(), F.fail ? 500 : 200);
      if (p === '/family/prepare') {
        const i = JSON.parse(body);
        F.log.push(['prepare', i]);
        if (i.tag === 'ada_pay') return j({ error: 'family_no_passkey' }, 400);
        const id = crypto.randomUUID();
        F.ch[id] = { id, access_id: 'a1', kind: 'add', state: 'unsent', i };
        return j({ change: F.ch[id], publicKey: pk() });
      }
      if ((m0 = p.match(/^\/family\/changes\/([^/]+)(\/approve)?$/))) {
        const c = F.ch[m0[1]];
        if (m0[2]) {
          F.log.push(['approve', c.kind]);
          if (F.refuse) return j({ error: 'offramp_send_rejected' }, 422);
          setTimeout(
            () => {
              c.state = 'done';
              F.apply(c);
            },
            F.slow ? 2500 : 700,
          );
          if (F.slow) {
            c.state = 'sending';
            return j(c);
          }
          return setTimeout(() => j(c), 900);
        }
        return j(c);
      }
      if ((m0 = p.match(/^\/family\/([^/]+)\/changes$/))) {
        const i = JSON.parse(body);
        F.log.push(['change', i]);
        const id = crypto.randomUUID();
        F.ch[id] = { id, access_id: m0[1], kind: i.kind, state: 'unsent', i };
        return j({ change: F.ch[id], publicKey: pk() });
      }
      if ((m0 = p.match(/^\/family\/([^/]+)\/name$/))) {
        F.g[0].name = JSON.parse(body).name || null;
        r.writeHead(204);
        return r.end();
      }
      if ((m0 = p.match(/^\/family\/([^/]+)\/take$/))) {
        const i = JSON.parse(body);
        F.log.push(['take', i]);
        const id = crypto.randomUUID();
        stored[id] = {
          id,
          direction: 'received',
          family: true,
          state: 'unsent',
          tag: 'tunde',
          amount_usdc: String(Number(i.amount_usdc)),
          note: null,
          category: null,
          tx_hash: null,
          created_at_unix: now(),
        };
        return j({ transfer: stored[id], publicKey: pk() });
      }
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
        if (t.family && F.r[0]) F.r[0].spent = (F.r[0].spent || 0) + Number(t.amount_usdc);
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
    if (m.type() === 'error' && !/404|400|422|500|ERR_/.test(m.text())) p.errs.push(m.text());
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

const U = 'http://localhost:4177/app';
let p = await open();
const W = (ms) => p.waitForTimeout(ms);
const has = (t) =>
  p
    .getByText(t)
    .first()
    .waitFor({ timeout: 8000 })
    .then(
      () => true,
      () => false,
    );
const btn = (n) => p.getByRole('button', { name: n, exact: true });
await p.goto(U + '/');
ok('home explains it before anyone is added', await has('Share your wallet, not your keys'));
ok(
  'Request is gone, Family is there',
  (await p.getByText('Request', { exact: true }).count()) === 0,
);
await W(900);
await shot(p, 'f1-home-empty');
await btn('Family').click();
ok('intro page', await has('Their own passkey'));
await W(300);
await shot(p, 'f2-intro');
await p.getByText('Add someone').click();
await has('Who can take money?');
await W(400);
await shot(p, 'f3-find');
await p.getByText('@ada_pay').last().click();
await btn('Continue').click();
ok(
  'someone without a passkey is refused in plain words',
  await has("haven't set up a passkey yet"),
);
await btn('Not now').click();
await W(300);
await p.getByLabel('Back').click();
await p.getByText('@chuks').last().click();
await p.getByLabel('Limit in dollars').fill('0.5');
ok(
  'limit under a dollar',
  (await btn('Continue').isDisabled()) && (await has('The smallest limit is $1.')),
);
await btn('$50').click();
await p.getByLabel('Name', { exact: true }).fill('Mum');
await W(300);
await shot(p, 'f4-limit');
await btn('Continue').click();
ok('one clear sentence', await has('Mum can take up to $50 a week from your wallet'));
await W(500);
await shot(p, 'f5-agree');
await p.cdp.send('WebAuthn.setUserVerified', { authenticatorId: p.auth, isUserVerified: false });
await btn('Allow').click();
ok('cancel changes nothing', await has('Nothing changed'));
ok('no approval was sent', !F.log.some((l) => l[0] === 'approve'));
await W(300);
await p.cdp.send('WebAuthn.setUserVerified', { authenticatorId: p.auth, isUserVerified: true });
if (await btn('OK').count()) {
  await btn('OK').click();
  await btn('Continue').click();
}
await btn('Allow').click();
ok('shows it working', await has('Adding Mum'));
ok('added', await has('Mum is in'));
await W(500);
await shot(p, 'f6-added');
const pr = F.log.filter((l) => l[0] === 'prepare').at(-1)[1];
ok(
  'sent the right thing',
  pr.tag === 'chuks' && pr.name === 'Mum' && pr.limit_usdc === '50' && pr.period_days === 7,
  JSON.stringify(pr),
);
await btn('Done').click();
ok('back home, card shows Mum', await has('$50 left of $50 a week'));
F.g[0].spent = 20;
stored.x = {
  id: 'x',
  direction: 'sent',
  family: true,
  state: 'sent',
  tag: 'chuks',
  amount_usdc: '20',
  note: null,
  category: null,
  tx_hash: 'ab'.repeat(32),
  created_at_unix: Math.floor(Date.now() / 1000) - 600,
};
const t0 = Date.now();
ok(
  'home updates by itself when she takes',
  await p
    .getByText('$30 left of $50 a week')
    .waitFor({ timeout: 12000 })
    .then(
      () => true,
      () => false,
    ),
  Date.now() - t0 + 'ms',
);
await W(900);
await shot(p, 'f7-home-owner');
F.g[0].new_passkeys = true;
await p.getByText('Mum').click();
ok('detail', await has('$20 taken in the last 7 days'));
ok(
  'her takes are listed',
  (await has('What they took')) && (await p.getByText('-$20').isVisible()),
);
ok('new phone notice', await has('Mum has a new phone'));
await W(800);
await shot(p, 'f8-detail');
await btn('Pause').click();
ok('pause asks once', await has('Pause Mum?'));
await W(400);
await p.locator('.sheet').getByRole('button', { name: 'Pause', exact: true }).click();
ok('paused', await has("can't take anything from your wallet now"));
await btn('Done').click();
await W(800);
ok('ring says paused', (await p.locator('.fam__ring-amount').innerText()) === 'Paused');
await shot(p, 'f9-paused');
ok('limit locked while paused', await btn('Change limit').isDisabled());
await btn('Turn on').click();
await p.locator('.sheet').getByRole('button', { name: 'Turn on', exact: true }).click();
await has('Back on');
await btn('Done').click();
await W(500);
F.slow = true;
await btn('Change limit').click();
await p.getByLabel('Limit in dollars').fill('100');
await btn('Continue').click();
await btn('Change').click();
ok('slow network still ends well', await has('Limit changed'));
await btn('Done').click();
ok('new limit shows', await has('$80'));
F.slow = false;
F.refuse = true;
await p.getByText('Mum has a new phone').click();
await p.locator('.sheet').getByRole('button', { name: 'Allow', exact: true }).click();
ok('a refusal is said plainly', await has("That didn't work"));
await btn('OK').click();
F.refuse = false;
await W(300);
await p.locator('.fam__rename').click();
await p.getByLabel('Name', { exact: true }).fill('Mummy');
await btn('Save').click();
ok(
  'renamed',
  await p
    .getByText('Mummy')
    .first()
    .waitFor({ timeout: 4000 })
    .then(
      () => true,
      () => false,
    ),
);
await btn('Remove Mummy').click();
await W(400);
await shot(p, 'f10-remove');
await p.locator('.sheet').getByRole('button', { name: 'Remove', exact: true }).click();
ok('removed', await has('can no longer take from your wallet'));
await btn('Done').click();
await W(500);
ok('back to the intro', p.url().endsWith('/my-family') && (await has('Their own passkey')));
// ---- Mum's phone
F.r = [
  {
    id: 'b1',
    tag: 'tunde',
    name: null,
    state: 'active',
    limit: 50,
    spent: 20,
    period_days: 7,
    new_passkeys: false,
  },
];
await p.goto(U + '/');
ok('mum sees the money', (await has('@tunde shares with you')) && (await has('you can take')));
await W(900);
await shot(p, 'g1-home-mum');
ok('in naira too', await has('≈ ₦44,400'));
await p.getByRole('link', { name: 'Take', exact: true }).click();
await has('To your Hie wallet');
await W(300);
await shot(p, 'g2-take');
const key = async (k) => p.locator('.tg__key', { hasText: new RegExp('^' + k + '$') }).click();
await key(4);
await key(0);
ok(
  'over the limit is stopped before Face ID',
  (await has("That's too much")) && (await p.locator('.tg__key--confirm').isDisabled()),
);
await W(200);
await shot(p, 'g3-over');
await p.getByLabel('Delete').click();
await p.getByLabel('Delete').click();
await btn('$20').click();
await W(900);
const before = F.log.filter((l) => l[0] === 'take').length;
ok('got ready while she looked, once', before === 1, before);
await shot(p, 'g4-ready');
await p.locator('.tg__key--confirm').click();
ok('taken', await has('$20 is yours'));
ok('no second prepare', F.log.filter((l) => l[0] === 'take').length === 1);
await W(500);
await shot(p, 'g5-done');
ok('one send', T.sends === 1);
await btn('Done').click();
ok('card went down', await has('$10'));
await p.goto(U + '/activity');
ok('history says family', await has('Family · @tunde'));
await p.getByText('Family · @tunde').first().click();
ok('receipt says taken from', await has('Taken from @tunde'));
F.r[0].state = 'paused';
await p.goto(U + '/');
ok('mum sees it is paused', await has('@tunde paused this for now'));
await W(700);
await shot(p, 'g6-paused');
F.r[0].state = 'active';
F.r[0].spent = 50;
await p.goto(U + '/my-family/take/b1');
ok('used up says when more comes', await has('You can take $0 now. More on'));
ok('cannot take nothing', await p.locator('.tg__key--confirm').isDisabled());
F.r = [];
await p.goto(U + '/my-family/take/b1');
ok('ended access', await has('no longer take money from this wallet'));
F.fail = true;
await p.goto(U + '/');
await W(500);
ok('server down does not break home', (await has('See all')) || (await has('No activity yet')));
F.fail = false;
const d = await open({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
F.r = [
  {
    id: 'b1',
    tag: 'tunde',
    name: null,
    state: 'active',
    limit: 50,
    spent: 20,
    period_days: 7,
    new_passkeys: false,
  },
];
F.g = [
  {
    id: 'a1',
    tag: 'chuks',
    name: 'Mum',
    state: 'active',
    limit: 50,
    spent: 20,
    period_days: 7,
    new_passkeys: false,
  },
];
await d.goto(U + '/');
await d.waitForTimeout(1500);
await shot(d, 'g7-desktop');
ok(
  'no page errors',
  p.errs.length + d.errs.length === 0,
  [...p.errs, ...d.errs].join('|').slice(0, 700),
);
await browser.close();
srv.close();
