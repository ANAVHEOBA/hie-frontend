# Hie

**A dollar wallet for Nigeria on Stellar. Share your wallet with family, not your keys.**

Mum can take up to $50 a week with her own passkey, and the wallet itself refuses the 51st dollar. No seed phrase and no shared password.

**[Open the app: usehie.xyz](https://usehie.xyz)** · **[Watch the demo (1:33)](https://youtu.be/W5U40W7bHBE)** · [Launch video (0:41)](docs/hie-launch.mp4) · [Backend code](https://github.com/ANAVHEOBA/HieBackend)

![A family member tries to take $51 from a $50 limit and the wallet refuses. Then $50 goes through.](docs/the-51st-dollar.gif)

**For judges:** it is live on Stellar mainnet with real USDC. Start with the [backend README](https://github.com/ANAVHEOBA/HieBackend#for-judges): it lists where to check each thing you score, has [transactions you can open](https://github.com/ANAVHEOBA/HieBackend#check-it-yourself), and one command that runs the features on Stellar with no keys.

## The problem

In many families one person holds the money and everyone else asks for it. Today that means handing over a card and PIN, or sending money again and again. Crypto wallets make it worse: whoever has the seed phrase has everything.

## What Hie does

- **Family access.** Let someone take USDC from your wallet, up to a limit for a day, a week or a month. They use their own Face ID. The limit is kept by your wallet on Stellar, not by our server.
- **Split Pay.** Put $50 on a link for 10 people, and the first 10 to join get $5 each. The money stays in your wallet until someone joins.
- **Earn.** Lend USDC through Blend, watch it grow, and take it back whenever there is money free in the pool.
- **Pay anyone.** Send to an `@tag`, any Stellar wallet, or a Nigerian bank account.
- **Naira in and out.** Top up by bank transfer and cash out to your bank, through Linq.

Your passkey is your wallet: Face ID or a fingerprint approves each payment. Hie pays the network fees.

### Family access, step by step

| The owner sets a limit | Mum sees it at home | $51 is refused | $50 arrives |
|:---:|:---:|:---:|:---:|
| <img src="docs/added.jpg" width="200" alt="Hie app: Mum can now take up to $50 a week from the owner's wallet"> | <img src="docs/mum-home.jpg" width="200" alt="Hie app on Mum's phone: @ada shares with you, $50 you can take, with a Take button"> | <img src="docs/take51.jpg" width="200" alt="Hie app: 51 dollars shown in red with the message That's too much. You can take $50 now"> | <img src="docs/taken.jpg" width="200" alt="Hie app: $50 is yours. It is in your Hie wallet, ready to use"> |

### The rest of the app

| Home | Send | Split Pay | Earn |
|:---:|:---:|:---:|:---:|
| <img src="docs/home.jpg" width="200" alt="Hie app home: $52.60 balance, about 77,843 naira, with Add money, Send, Family and More"> | <img src="docs/send.jpg" width="200" alt="Hie app: send to a Hie tag, a bank account or a crypto wallet"> | <img src="docs/split.jpg" width="200" alt="Hie app: Split Pay, $50 for 10 people, each person gets $5"> | <img src="docs/earn.jpg" width="200" alt="Hie app: savings of $25.12 at about 4.6% a year, with Take out and Add money"> |

<sub>Real app screens with sample names and amounts. Earn rates change.</sub>

## Try it

1. Open [the app](https://usehie.xyz) and continue with Google.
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
tests/          browser tests of the built wallet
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
pnpm build && pnpm test
```

It takes about four minutes. This opens the built wallet in your Chrome and goes through Family, Split Pay, Earn, tags, bank and crypto payments, against a stand-in backend. It checks what people see when things go right, and when they go wrong: a refused limit, a slow network, a passkey that was cancelled. If Chrome isn't found, set `CHROME` to its path.

The money rules themselves are tested in the [backend](https://github.com/ANAVHEOBA/HieBackend#test-it), also on Stellar's test network.

## Good to know

- **It opens fast.** Balances and activity show at once from the last visit, then update.
- **Every approval looks the same.** One sentence says what will happen, then one passkey tap, then the result. If the network is slow, the app says so and never claims a payment failed when it isn't sure.
- **Earn is not a bank account.** The rate moves, the money is not insured, and the app says so before you add any.
- **Coming next:** alerts when someone takes money, a way to ask for more, then airtime, data and TV. A [post-quantum backup key](https://github.com/ANAVHEOBA/HieBackend#post-quantum-backup-key-experimental) is being tested on Stellar's test network and is not in the app.
