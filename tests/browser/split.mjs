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
const P = {
  links: [],
  made: [],
  joins: 0,
  wallet: true,
  live: true,
  no: '',
  refuse: false,
  mine: false,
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

      const v = (l) => ({
        id: l.id,
        code: l.code,
        state: l.state,
        total_usdc: String(l.share * l.people),
        share_usdc: String(l.share),
        people: l.people,
        joined: l.j.length,
        paid: l.j.filter((x) => x.paid).length,
        paid_usdc: String(l.share * l.j.filter((x) => x.paid).length),
        reference: l.reference || null,
        created_at_unix: now() - 60,
        expires_at_unix: now() + 80000,
      });
      if (p === '/split-links' && q.method === 'GET')
        return j(P.links.filter((l) => l.state !== 'created').map(v));
      if (p === '/split-links') {
        const i = JSON.parse(body);
        P.made.push(i);
        if (P.no) return j({ error: P.no }, 400);
        const l = {
          id: 'l' + P.links.length,
          code: 'CoDe' + P.links.length,
          state: 'created',
          share: Math.floor((Number(i.amount_usdc) * 100) / i.people) / 100,
          people: i.people,
          reference: i.reference,
          j: [],
        };
        P.links.unshift(l);
        return j({ link: v(l), publicKey: pk() });
      }
      if ((m0 = p.match(/^\/split-links\/join\/(.+)$/))) {
        const l = P.links.find((l) => l.code === m0[1]);
        if (!l || l.state === 'created') return j({ error: 'transfer_not_found' }, 404);
        const w = () => ({
          owner_tag: 'tunde',
          state: l.state === 'cancelled' ? 'cancelled' : l.j.length >= l.people ? 'full' : 'open',
          share_usdc: String(l.share),
          people: l.people,
          joined: l.j.length,
          reference: l.reference || null,
          expires_at_unix: now() + 80000,
          mine: !!P.mine,
          my_share: l.me ? (l.me.paid ? 'sent' : 'sending') : null,
          transfer_id: null,
        });
        if (q.method === 'POST') {
          P.joins++;
          if (!P.wallet) return j({ error: 'wallet_not_linked' }, 409);
          if (!l.me) {
            if (l.j.length >= l.people) return j({ error: 'split_full' }, 400);
            l.me = { tag: 'bola', paid: false, joined_at_unix: now() };
            l.j.unshift(l.me);
            setTimeout(() => {
              l.me.paid = true;
            }, 2500);
          }
        }
        return j(w());
      }
      if ((m0 = p.match(/^\/split-links\/([^/]+)(\/approve|\/cancel)?$/))) {
        const l = P.links.find((l) => l.id === m0[1]);
        if (!l) return j({ error: 'transfer_not_found' }, 404);
        if (m0[2] === '/approve') {
          if (P.refuse) return j({ error: 'offramp_send_rejected' }, 422);
          l.state = 'activating';
          setTimeout(() => {
            l.state = 'active';
          }, 1500);
        }
        if (m0[2] === '/cancel') {
          l.state = 'cancelled';
          r.writeHead(204);
          return r.end();
        }
        return j({ ...v(l), joiners: l.j });
      }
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
      if (p === '/auth/me' && !P.live) return j({ error: 'sign_in_required' }, 401);
      if (p === '/login') {
        r.writeHead(200, { 'content-type': 'text/html' });
        return r.end('<h1>LOGIN</h1>');
      }
      if (p === '/auth/me')
        return j({
          user_id: 'u1',
          has_passkey: true,
          username: 'bola',
          first_name: 'Bola',
          email: null,
          wallet_contract: P.wallet ? 'C1' : null,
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
    .waitFor({ timeout: 9000 })
    .then(
      () => true,
      () => false,
    );
const btn = (n) => p.getByRole('button', { name: n, exact: true });
await p.goto(U + '/');
await btn('More').click();
ok('More has Split Pay', await has('One link, everyone who joins gets a share'));
for (const n of ['AI Agent', 'Betting', 'Swap'])
  ok(n + ' is gone', (await p.getByText(n, { exact: true }).count()) === 0);
await W(500);
await shot(p, 's1-more');
await p.locator('.sheet').getByText('Split Pay').click();
ok('intro', await has('One link, everyone gets a share'));
await W(300);
await shot(p, 's2-intro');
await p.getByText('Create a link').click();
await has('How much altogether?');
ok('nothing typed, no way on', await btn('Continue').isDisabled());
await p.getByLabel('Total in dollars').fill('90');
ok(
  'more than I have',
  (await has('You have $52.59 in your wallet')) && (await btn('Continue').isDisabled()),
);
await p.getByLabel('Total in dollars').fill('0.3');
ok('share too small', (await has('at least $0.10')) && (await btn('Continue').isDisabled()));
await p.getByLabel('Total in dollars').fill('50');
await p.getByLabel('Number of people').fill('999');
await p.getByLabel('Number of people').blur();
ok('people capped', (await p.getByLabel('Number of people').inputValue()) === '50');
await p.getByLabel('Number of people').fill('10');
await p.getByLabel('Number of people').blur();
ok('each gets $5', (await p.locator('.spl__each-amount').innerText()) === '$5');
await btn('More people').click();
ok('uneven rounds down', (await p.locator('.spl__each-amount').innerText()) === '$4.54');
await btn('Fewer people').click();
await p.getByLabel('What is it for').fill("Tunde's birthday");
await btn('3 days').click();
await W(300);
await p.evaluate(() => scrollTo(0, 0));
await shot(p, 's3-new');
P.no = 'split_money_promised';
await btn('Continue').click();
ok('server no in plain words', await has('Your other split links still need'));
P.no = '';
await btn('Not now').click();
await W(300);
await btn('Continue').click();
ok('one sentence', await has('The first 10 people to join get $5 each'));
await W(500);
await shot(p, 's4-agree');
const last = P.made.at(-1);
ok(
  'sent right',
  last.amount_usdc === '50' &&
    last.people === 10 &&
    last.expiry_period === 'P3D' &&
    /^[0-9a-f-]{36}$/.test(last.request_id),
  JSON.stringify(last),
);
P.refuse = true;
await btn('Create link').click();
ok('refused: nothing changed', await has("That didn't work"));
P.refuse = false;
await btn('OK').click();
await W(300);
await btn('Continue').click();
await W(500);
await btn('Create link').click();
ok('working', await has('Creating your link'));
ok('ready', await has('Your link is ready'));
await W(500);
await shot(p, 's5-ready');
await btn('Done').click();
ok('link page', (await has('0 of 10')) && (await has('Nobody yet.')));
const L = P.links[0];
L.j = [
  { tag: 'chuks', paid: true, joined_at_unix: 1 },
  { tag: 'jessica_a', paid: false, joined_at_unix: 1 },
];
ok('fills by itself', (await has('2 of 10')) && (await has('@chuks')));
await W(800);
await shot(p, 's6-link');
await btn('Stop this link').click();
await has('Nobody else can join');
await W(300);
await btn('Not now').click();
await W(300);
// joiner
await p.goto(U + '/join/' + L.code);
ok('join page', (await has('@tunde is sharing money')) && (await has("Tunde's birthday")));
await W(500);
await shot(p, 's7-join');
P.wallet = false;
await p.reload();
await btn('Get $5').click();
ok('new wallet waits', await has('Getting your wallet ready'));
ok('did not ask too early', P.joins === 0);
P.wallet = true;
ok('then joins itself', await has("You're in"));
await W(300);
await shot(p, 's8-coming');
ok('lands', await has("It's in your wallet"));
await W(700);
await shot(p, 's9-got');
ok('joined once', P.joins === 1, P.joins);
await p.goto(U + '/split/' + L.id);
await btn('Stop this link').click();
await btn('Stop').click();
ok('stopped', await has('Stopped'));
L.me = null;
await p.goto(U + '/join/' + L.code);
ok('stopped link says so', await has('This link was stopped'));
await p.goto(U + '/join/nope');
ok('bad link', await has("This link doesn't work"));
L.state = 'active';
P.mine = true;
await p.goto(U + '/join/' + L.code);
ok('own link', await has('This is your link'));
P.mine = false;
L.j = Array(10).fill({ tag: 'x', paid: true });
await p.reload();
ok('full', await has('All taken'));
L.j = [];
ok('no errors in app', p.errs.length === 0, p.errs.join('|'));
// signed out
P.live = false;
p = await open();
await p.goto(U + '/join/' + L.code);
ok('visitor sees it before signing in', await has('Sign up to get $5'));
await W(400);
await shot(p, 's10-visitor');
await p.getByText('Sign up to get $5').click();
ok('goes to login', await has('LOGIN'));
P.live = true;
await p.goto(U + '/');
ok(
  'back at the link after signing up',
  (await p.waitForURL('**/join/' + L.code, { timeout: 8000 }).then(
    () => true,
    () => false,
  )) && (await has('Get $5')),
);
await p.goto(U + '/');
await W(1500);
ok('only once', !p.url().includes('/join/'), p.url());
P.live = false;
const q2 = await open();
await q2.goto(U + '/split');
ok(
  'other pages still ask to log in',
  await q2
    .getByText('LOGIN')
    .waitFor({ timeout: 8000 })
    .then(
      () => true,
      () => false,
    ),
);
P.live = true;
// files that fail to load
const probe = await open();
const files = new Set();
probe.on('request', (r) => {
  if (/assets\/.*\.(js|css)$/.test(r.url())) files.add(r.url());
});
await probe.goto(U + '/');
await probe.waitForTimeout(1200);
let once = [],
  gone = [];
for (const f of files)
  for (const how of ['once', 'gone']) {
    const x = await open();
    let n = 0;
    await x.route(f, (r) => (how === 'gone' || n++ === 0 ? r.abort() : r.continue()));
    await x.goto(U + '/').catch(() => {});
    await x.waitForTimeout(1800);
    const t = await x.evaluate(() => document.body.innerText).catch(() => '');
    const good = how === 'once' ? /Add money/.test(t) : /Add money|Try again/.test(t);
    if (!good) (how === 'once' ? once : gone).push(f.split('/').pop() + ': ' + t.slice(0, 50));
    if (how === 'gone' && /Try again/.test(t) && !globalThis.S) {
      globalThis.S = 1;
      await shot(x, 's11-retry');
    }
    await x.context().close();
  }
ok(`one lost file fixes itself (${files.size} files)`, once.length === 0, once.join(' | '));
ok('a file that never comes shows Try again, not a crash', gone.length === 0, gone.join(' | '));
await browser.close();
srv.close();
