# pqc-sign-check web app

Vite + React + TypeScript demo for the QoreChain testnet (`qorechain-diana`). It
connects to the QoreX wallet (`window.qorex`, through `@qorechain/wallet-adapter`),
sends one hybrid-signed (secp256k1 + ML-DSA-87) transfer from the QoreX wallet,
reads a balance for any address, and runs an ML-DSA-87 sign / verify self-check
in the browser.

## Prerequisites

- Node.js >= 20.
- The QoreX browser extension or mobile app, switched to Testnet, for the
  connect and send steps. The balance lookup and self-check work without it.

## Setup & run

```sh
npm install
npm run dev        # http://localhost:5173
```

Endpoints default to the public QoreChain testnet (`VITE_QORE_REST_URL`,
`VITE_QORE_EVM_RPC_URL`, see `.env.example`). `base` is `./` so the production
build works from the GitHub Pages sub-path.

## Build / type-check

```sh
npm run build      # tsc --noEmit + vite build
```

Part of pqc-sign-check (QoreChain Developer Fest, "Build Before Q-Day",
Quantum Pass category). Testnet only, no real value.
