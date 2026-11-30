# pqc-sign-check

![pqc-sign-check](assets/banner.png)

A small command line tool to sign and verify messages with ML-DSA-87 (FIPS-204), the post-quantum signature scheme QoreChain accounts use. It shows what a post-quantum signature looks like (about 4.6 KB) and that any change to the message or signature makes verification fail.

Built with `@qorechain/pqc` (QoreChain kit, credited) and its dependency `@noble/post-quantum`. License: Apache-2.0.

## Use

    npm install
    node cli.mjs keygen
    node cli.mjs sign <secretKeyHex> "message"
    node cli.mjs verify <publicKeyHex> "message" <sigHex>
    node cli.mjs demo     # sign, verify, then tamper and confirm it fails
    npm test

## Web app (QoreX)

`apps/web` is a Vite + React app created with `npx create-qorechain-dapp apps/web -t fullstack-web --network testnet`, then changed for this project. It connects to QoreX (`window.qorex`, through `@qorechain/wallet-adapter`), sends one hybrid-signed (secp256k1 plus ML-DSA-87) transfer from the QoreX wallet on `qorechain-diana`, reads a balance, and runs an ML-DSA-87 sign and verify self-check in the browser.

    cd apps/web && npm install && npm run dev

Live testnet demo (GitHub Pages, once the pull request merges): https://dominator509.github.io/pqc-sign-check/

Status: library, tests and testnet proof are done (see below). The web app builds in CI; it deploys to GitHub Pages when the pull request lands.

Demo video (about 1 minute): <https://youtu.be/XJ2NokEG_Ho>

## Testnet proof (QoreChain `qorechain-diana`)

`testnet/` holds two small scripts that use `@qorechain/sdk` on the public testnet only:

- `gen-wallet.mjs` makes a throwaway wallet. The mnemonic goes to a private file and only the address is printed.
- `send-hybrid.mjs` registers the account's ML-DSA-87 key and sends a hybrid-signed (classical + post-quantum) transfer.

```sh
cd testnet && npm install
QORE_MNEMONIC_FILE=~/.qore/mnemonic node send-hybrid.mjs
```

Proof run: a hybrid-signed (secp256k1 + ML-DSA-87) transfer of 1 uqor from the declared testnet address to itself, tx `703432AB8293516F95BAE86EF8080EC3FC0E85CB03ADD0F1AB0AB523B1B2E10E` on `qorechain-diana`, code 0, a hybrid-signed (secp256k1 + ML-DSA-87) transfer of 1 uqor to the same address.

## Credits

- [`@qorechain/pqc`](https://www.npmjs.com/package/@qorechain/pqc) and [`@qorechain/sdk`](https://www.npmjs.com/package/@qorechain/sdk) from QoreChain: ML-DSA-87 and SHAKE256 primitives, wallet derivation, hybrid transaction signing.
- [`@noble/post-quantum`](https://github.com/paulmillr/noble-post-quantum) by Paul Miller, used underneath for ML-DSA.
- Category: Quantum Pass (QoreChain Developer Fest, "Build Before Q-Day").
- Testnet address used by this project: `qor1t69l7tvlvu09t6a04uyrz47wfq3yztgwv69lxf` (chain `qorechain-diana`, throwaway, no real value).
- This is a small teaching tool. It has not had a professional security audit; do not use it to protect real funds.
