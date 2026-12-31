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
const E = { value: 0, put: 0, wallet: 52.5966331, free: 1e6, moves: [], made: [], sends: 0 };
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
      if (p === '/earn') {
        if (E.fail) return j({ error: 'x' }, 500);
        if (E.noWallet) return j({ error: 'wallet_not_linked' }, 409);
        return j({
          state: E.paused ? 'paused' : 'open',
          rate: '0.0463026',
          value_usdc: E.value.toFixed(7),
          earned_usdc: E.moving ? null : (E.value - E.put).toFixed(7),
          available_usdc: Math.min(E.value, E.free).toFixed(7),
          wallet_usdc: E.wallet.toFixed(7),
          as_of_unix: now(),
        });
      }
      if (p === '/earn/moves' && q.method === 'GET')
        return j(E.moves.filter((m) => m.state !== 'unsent'));
      if (p === '/earn/moves') {
        const i = JSON.parse(body);
        E.made.push(i);
        if (E.no) return j({ error: E.no }, 400);
        const m = {
          id: crypto.randomUUID(),
          kind: i.kind,
          state: 'unsent',
          amount_usdc: i.everything ? String(E.value) : i.amount_usdc,
          everything: !!i.everything,
          tx_hash: null,
          created_at_unix: now(),
        };
        E.moves.unshift(m);
        return j({ move: m, publicKey: pk() });
      }
      if ((m0 = p.match(/^\/earn\/moves\/([^/]+)(\/approve)?$/))) {
        const m = E.moves.find((m) => m.id === m0[1]);
        const land = () => {
          const a = Number(m.amount_usdc) * (m.kind === 'deposit' ? 1 : -1);
          E.value = m.everything ? 0 : E.value + a;
          E.put += a;
          E.wallet -= a;
          m.state = 'done';
          m.tx_hash = 'ab'.repeat(32);
        };
        if (m0[2]) {
          E.sends++;
          if (E.refuse) return j({ error: 'offramp_send_rejected' }, 422);
          if (E.slow) {
            m.state = 'sending';
            setTimeout(land, 2500);
            return j(m);
          }
          return setTimeout(() => {
            land();
            j(m);
          }, 900);
        }
        return j(m);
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
      if (p === '/wallet/balance') return j({ usdc: E.wallet.toFixed(7), contract: 'C1' });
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
    if (m.type() === 'error' && !/404|400|409|422|500|ERR_/.test(m.text())) p.errs.push(m.text());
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
const link = (n) => p.getByRole('link', { name: n, exact: true });
await p.goto(U + '/');
await link('Earn').waitFor();
ok('Earn is a tab, Map is gone', (await p.getByText('Map', { exact: true }).count()) === 0);
await W(500);
ok('nothing saved, nothing on Home', (await p.locator('.balance__earn').count()) === 0);
await link('Earn').click();
ok('intro with the live rate', (await has('Earn interest, every second')) && (await has('4.6%')));
ok(
  'calculator',
  (await p.locator('.earn__would b').innerText()) === '$4.63',
  await p.locator('.earn__would b').innerText(),
);
await p.getByLabel('Amount to try').fill('50');
ok('calculator follows', (await p.locator('.earn__would b').innerText()) === '$2.31');
ok('risk always on the page', await has('is not insured, so you could lose'));
await p.locator('summary', { hasText: 'Not insured' }).click();
ok('risk in plain words', await p.getByText('This is not a bank deposit').isVisible());
await W(400);
await shot(p, 'e1-intro');
await link('Start earning').click();
await W(300);
ok('amount carried over', (await p.getByLabel('Amount in dollars').inputValue()) === '50');
await p.getByLabel('Amount in dollars').fill('60');
ok(
  'more than I have',
  (await has('You have $52.59 in your wallet')) &&
    (await link('Add money to your wallet').isVisible()),
);
await p.getByLabel('Amount in dollars').fill('0.5');
ok(
  'too small',
  (await has('The smallest amount to add is $1.')) && (await btn('Continue').isDisabled()),
);
await btn('All').click();
ok('All is what I have', (await p.getByLabel('Amount in dollars').inputValue()) === '52.59');
await p.getByLabel('Amount in dollars').fill('40');
await W(300);
await shot(p, 'e2-add');
E.no = 'earn_money_promised';
await btn('Continue').click();
ok('server no in plain words', await has('Your split links still need'));
E.no = '';
await btn('Not now').click();
await W(300);
await btn('Continue').click();
ok('one sentence with the risk', await has('not insured'));
await W(500);
await shot(p, 'e3-agree');
const d = E.made.at(-1);
ok(
  'sent right',
  d.kind === 'deposit' &&
    d.amount_usdc === '40' &&
    !d.everything &&
    /^[0-9a-f-]{36}$/.test(d.request_id),
  JSON.stringify(d),
);
await p.cdp.send('WebAuthn.setUserVerified', { authenticatorId: p.auth, isUserVerified: false });
await btn('Add $40').click();
ok('passkey refused: nothing sent', (await has('Nothing changed')) && E.sends === 0);
await p.cdp.send('WebAuthn.setUserVerified', { authenticatorId: p.auth, isUserVerified: true });
await p.goto(U + '/savings/add?amount=40');
await btn('Continue').click();
await btn('Add $40').waitFor();
E.refuse = true;
await btn('Add $40').click();
ok('network refused', await has("That didn't work"));
E.refuse = false;
await btn('OK').click();
await W(300);
await btn('Continue').click();
await btn('Add $40').click();
ok('working', await has('Adding $40'));
ok('done', await has('$40 is earning'));
await W(400);
await shot(p, 'e4-done');
E.value = 39.9999999;
await btn('Done').click();
ok('saved $40, not $39.99', (await has('Your savings')) && (await has('$40.00')));
E.value = 41.2374;
await p.reload();
ok('earned', await has('+$1.24'));
const small = () => p.locator('.earn__balance').innerText();
const a = await small();
await W(2500);
const b = await small();
ok('grows on screen', b > a, `${a} -> ${b}`.replace(/\n/g, ''));
ok('listed', await has('Added to Earn'));
await W(300);
await shot(p, 'e5-saving');
E.moving = true;
await p.reload();
ok('while moving, no made-up number', await has('Updating what you have earned'));
E.moving = false;
E.value = 39;
await p.reload();
ok('a loss shows as a loss', await has('−$1.00'));
E.value = 41.2374;
await p.goto(U + '/');
ok('Home shows it too', await has('+ $41.23 in Earn'));
await W(900);
await shot(p, 'e6-home');
ok('fits Activity', await p.goto(U + '/activity').then(() => has('Added to Earn')));
await p.goto(U + '/savings');
await link('Take out').click();
await p.getByLabel('Amount in dollars').fill('50');
ok(
  'more than saved',
  (await has('You have $41.23 in Earn')) && (await btn('Continue').isDisabled()),
);
E.free = 10;
await p.reload();
await p.getByLabel('Amount in dollars').fill('20');
ok(
  'lent out',
  (await has('You can take out $10 right now')) && (await btn('Continue').isDisabled()),
);
E.free = 1e6;
await p.reload();
await btn('50%').click();
ok('half', (await p.getByLabel('Amount in dollars').inputValue()) === '20.61');
await btn('Continue').click();
ok('the rest keeps earning', (await has('The rest keeps earning')) && (await has('$20.62')));
ok('a part is not everything', E.made.at(-1).everything === false);
await btn('Not now').click();
await W(300);
await btn('All').click();
await W(200);
await shot(p, 'e7-take');
await btn('Continue').click();
ok('everything', await has('Take out everything?'));
await W(300);
ok('asks for everything', E.made.at(-1).everything === true);
E.slow = true;
await btn('Take out everything').click();
ok('slow network still lands', await has('$41.23 is back in your wallet'));
const n = E.sends;
await btn('Done').click();
ok('empty again, intro back', await has('Earn interest, every second'));
ok('sent once', n === 3, n);
E.paused = true;
await p.reload();
ok('paused', (await has("isn't taking new money")) && (await link('Start earning').count()) === 0);
E.paused = false;
E.fail = true;
await p.evaluate(() => localStorage.removeItem('hie-earn'));
await p.reload();
ok(
  'no answer: does not look like zero',
  (await has("couldn't load your savings")) &&
    (await p.getByText('Earn interest, every second').count()) === 0,
);
E.fail = false;
E.noWallet = true;
await p.reload();
ok('no wallet yet', await has('Earn interest, every second'));
E.noWallet = false;
E.value = 5;
E.put = 5;
await p.goto(U + '/savings');
await has('Your savings');
await p.evaluate(() => {
  const m = JSON.parse(localStorage.getItem('hie-me') || 'null');
  return m;
});
ok('no errors in app', p.errs.length === 0, p.errs.join('|'));
const w = await open({ viewport: { width: 1280, height: 800 }, isMobile: false });
await w.goto(U + '/savings');
await w.getByText('Your savings').first().waitFor();
await w.waitForTimeout(500);
await shot(w, 'e8-desktop');
await browser.close();
srv.close();
