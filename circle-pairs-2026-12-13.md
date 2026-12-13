# Circle wallet pairs sniper — EURC/USDC + cirBTC/USDC pools (Arc Testnet)

Built 2026-12-13 ~05:52–05:55 GMT+7. Deco approved: daily Circle sniper,
different from burner sniper — new pools USDC/EURC + cirBTC pairs,
**1000 txns/day = 500 rounds/day = 250 rounds per pool**, buy 0.1 USDC
then sell back exactly the token received. Testnet only (chain 5042002),
no real money. Daily cron to be set by main agent.

Wallets:
- Circle Agent Wallet `0xc7d81269debced5e62069a4d42950965853aa300` (sniper + EURC pool seeder)
- Burner `0xF1d949ed9B0b62508203AB0B91Bf01E73309Ad31` (cirBTC pool seeder only)

Tokens verified onchain before writes (code + symbol + decimals):
- USDC view `0x3600000000000000000000000000000000000000` (6 dec)
- EURC `0x89b50855aa3be2f677cd6303cec089b5f319d72a` (6 dec)
- cirBTC `0xf0C4a4CE82A5746AbAAd9425360Ab04fbBA432BF` (8 dec)
- Gas at build: 25 gwei.

## Pools (SimpleAMM, no remove-liquidity — seeded liquidity locked)

### EURC/USDC — `0xafba62cf82da3e381fab5a641cd9050245230cee`
Constructor (EURC, USDC view), deployed via `circle contract deploy` from Circle wallet.
- Deploy tx: https://explorer.testnet.arc.io/tx/0x08329642d448bb2cd0735a850996bd68cae9266d0a1b0f3342bd4f5a7f76426c (block 77016357)
- Approve EURC 100 -> pool: https://explorer.testnet.arc.io/tx/0x82c9c19697ac6d9bb75eefbba0418cb9f1af5f25b4e9ebd561f7c75bd1f09309
- Approve USDC 100 -> pool: https://explorer.testnet.arc.io/tx/0x7f10411038571872ec6b650973556cfed0d501e881d2589d41056ad00dd32f22
- Seed addLiquidity 50 EURC + 50 USDC (Circle wallet): https://explorer.testnet.arc.io/tx/0xb9c43e3f1aa860330db51b0e6e7be79fc718543161ac5046937dc1bfe4b63022
- Reserves after seed: 50 EURC / 50 USDC. After test round: 50 EURC / 50.000599 USDC.

### cirBTC/USDC — `0x7c72dc027f9e5aca7147a9aa7d0a9e2e386bab8a`
Constructor (cirBTC, USDC view), deployed via `circle contract deploy` from Circle wallet.
**Seeded by the burner** (Circle held 0 cirBTC at build; drips start 07:38 GMT+7), **sniped by Circle**.
- Deploy tx: https://explorer.testnet.arc.io/tx/0x9b3bab7aa93a2eaf3cc377f67c563f4675daadac576fa478833dee8ddb520fb3 (block 77016379)
- Circle approve USDC 100 -> pool: https://explorer.testnet.arc.io/tx/0xfca587f2b117d336c297ada80efa324d0cb7ac17024f7af6da361236e2d6e5df
- Circle approve cirBTC 0.01 -> pool: https://explorer.testnet.arc.io/tx/0x41f100e49b3ed1f014911c8b751e0696d6252ceb6b49aca37bd68183a43856f2
- Burner approve cirBTC 0.0001 -> pool: https://explorer.testnet.arc.io/tx/0x07da3c92d2d92b7f0e0328b0fdfbf501fe4c6171475ac8e78e71c9adb89c211b
- Burner approve USDC 10 -> pool: https://explorer.testnet.arc.io/tx/0xe136b5c81a4a06532d64d577bb7dadcd3016c9508ae26b3c7490e9b433b68f15
- Seed addLiquidity 0.0001 cirBTC + 10 USDC (burner): https://explorer.testnet.arc.io/tx/0x373ce3dcb71229cbd036b0c11c7b7f381069ef92ccb10cbbf6f5adb08e2f7086 (block 77016533)
- Reserves after seed: 0.0001 cirBTC / 10 USDC. After test round: 0.0001 cirBTC / 10.001315 USDC.

Note: first deploy attempt with a custom `--idempotency-key` failed HTTP 400
"Invalid request body" (no tx sent); redeployed without it successfully.

## Runner

`~/workspace/sniper/volume-circle-pairs.js` — same safety discipline as
`volume-circle.js`: chain guard 5042002, gas >100 gwei abort (re-checked
every 10 rounds), Circle USDC floor (abort <55, hard floor 50), never
blind-retry a CLI-failed write (reconcile balances/Swap events onchain
first, one recovery sell max, then stop pool), allowance check + top-up
before rounds, jsonl + summary logs in `volume-logs/`
(`<YYYY-MM-DD Asia/Jakarta>-circle-pairs.jsonl` / `-summary.json`) with
explorer URLs per tx.

Daily command (250 rounds/pool = 500 rounds = 1000 txs, est. 2.2–3h):

```
node ~/workspace/sniper/volume-circle-pairs.js --rounds 250
```

Dry-run (quotes + guards only): add `--dry-run`.

## Test (2026-12-13, 1 live round per pool only)

Dry-run quotes: EURC buy 0.1 USDC -> 0.099501 EURC, sell back ~0.099401 USDC;
cirBTC buy 0.1 USDC -> 0.00000098 cirBTC, sell back ~0.098685 USDC.

Live test rounds, both reconciled exactly (token delta 0):
- EURC round: buy https://explorer.testnet.arc.io/tx/0x0121e34bb15dd42ff207cc966e1d00170248b9d3eeefc51f9afeaf5fff187754
  (0.1 USDC -> 0.099501 EURC), sell https://explorer.testnet.arc.io/tx/0x41a8df77edfed95d47bd100635b2dc7a7df4e838235c08b290c2839e5870a0a6
  (-> 0.099401 USDC). Net -0.000599 USDC (pool fees).
- cirBTC round: buy https://explorer.testnet.arc.io/tx/0x56a0144f91ce675bc80b74bb5f0a9d693a5e486177e4e69cc1b55633db6a202f
  (0.1 USDC -> 0.00000098 cirBTC), sell https://explorer.testnet.arc.io/tx/0x8e3def4cd64380f00822a6a1d11678b86e3cfeae54d6896a7095680ae6542e8c
  (-> 0.098685 USDC). Net -0.001315 USDC (pool fees + shallow-pool impact).
- ~18s/round observed -> 500 rounds ≈ 2.5h.

Balances after build + test:
- Circle: 540.035565 USDC + 10 EURC + 0 cirBTC (floor 50 never approached)
- Burner: 6,242.453744 USDC + 0.0001 cirBTC (Arc)

Credits: Built with Muse (https://muse.ai). SimpleAMM modeled on
0xzunid's pool approach. OpenZeppelin contracts. Circle/Arc testnet.
