# Hie

**A dollar wallet for Nigeria on Stellar. Share your wallet with family, not your keys.**

Mum can take up to $50 a week with her own passkey, and the wallet itself refuses the 51st dollar. No seed phrase and no shared password.

**[Open the app](https://hie-frontend-alpha.vercel.app)** · [Backend code](https://github.com/ANAVHEOBA/HieBackend)

## The problem

In many families one person holds the money and everyone else asks for it. Today that means handing over a card and PIN, or sending money again and again. Crypto wallets make it worse: whoever has the seed phrase has everything.

## What Hie does

- **Family access.** Let someone take USDC from your wallet, up to a limit for a day, a week or a month. They use their own Face ID. The limit is kept by your wallet on Stellar, not by our server.
- **Split Pay.** Put $50 on a link for 10 people, and the first 10 to join get $5 each. The money stays in your wallet until someone joins.
- **Earn.** Lend USDC through Blend, watch it grow, and take it back whenever there is money free in the pool.
- **Pay anyone.** Send to an `@tag`, any Stellar wallet, or a Nigerian bank account.
- **Naira in and out.** Top up by bank transfer and cash out to your bank, through Linq.

Your passkey is your wallet: Face ID or a fingerprint approves each payment. Hie pays the network fees.

## Try it

1. Open [the app](https://hie-frontend-alpha.vercel.app) and continue with Google.
2. Make a passkey. This creates your smart wallet on Stellar mainnet.
3. Pick your `@username`.
4. Add a little USDC with **Add money**.
5. Open **Family**, add a friend's tag and set a $1 limit. On their phone, take $1. Then try to take more.

> This is Stellar mainnet with real money. Start small.

How the wallets, limits and contracts work, with their mainnet addresses, is in the [backend README](https://github.com/ANAVHEOBA/HieBackend#how-it-uses-stellar).

## How it fits together

```mermaid
flowchart LR
    U[Phone browser + passkey] --> V[Vercel: login site and /app]
    V -->|same address, so cookies are safe| A[Hie API, Rust on Railway]
    A --> D[(PostgreSQL)]
    A --> S[Stellar: smart wallets, USDC, Blend]
    A --> L[Linq: naira]
```

There are two small [Solid 2.0](https://v2.solidjs.com) sites in this repository:

```
src/            the landing and login pages, served at /
app/src/        the wallet, served at /app/
  routes/       one file per screen
  components/   shared pieces, such as the approval sheet
  lib/          API calls, passkeys, balances
public/app/     the built wallet, copied from app/dist/client
vercel.json     sends API paths to the backend
```

## Run it

You need Node 24, pnpm, and the [backend](https://github.com/ANAVHEOBA/HieBackend#run-it) running on port 8080 with `HIE_WEBAUTHN_ORIGIN=http://localhost:3005`.

```bash
git clone https://github.com/ANAVHEOBA/hie-frontend && cd hie-frontend
pnpm install
pnpm build
pnpm serve
```

Open `http://localhost:3005`. This runs the login site and the wallet together, as in production. For a backend somewhere else, set `HIE_API_URL`.

### After changing the wallet

`public/app` is a built copy, so build it again:

```bash
cd app
pnpm install
pnpm build
cd ..
rm -rf public/app && cp -R app/dist/client public/app
pnpm build
```

### Checks

```bash
pnpm test --run
```

## Good to know

- **It opens fast.** Balances and activity show at once from the last visit, then update.
- **Every approval looks the same.** One sentence says what will happen, then one passkey tap, then the result. If the network is slow, the app says so and never claims a payment failed when it isn't sure.
- **Earn is not a bank account.** The rate moves, the money is not insured, and the app says so before you add any.
- **Coming next:** airtime, data and TV.
