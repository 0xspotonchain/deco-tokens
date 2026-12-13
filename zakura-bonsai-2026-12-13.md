# Zakura Bonsai / Zcash Testnet — 2026-12-13

Setup per deco: address generated FROM existing burner seed (one BIP39 seed).

## Addresses (public only)
- Zcash Testnet transparent (P2PKH): `tmFu6Vi5QijYqEL3CEbeQ2eXdnboxt96NQi`
  - Path: m/44'/133'/0'/0/0, prefix 0x1D25, hash160 43d8f238c9e1f9cfc34f9d384ffecb07267b516b
  - Derivation sanity: same seed EVM path reproduces burner 0xF1d949ed9B0b62508203AB0B91Bf01E73309Ad31; ZIP 320 vector round-trip PASS.
- Same key mainnet encoding (DO NOT FUND, reference only): `t1Q4MAsb1L53L65qkZsLfAyrtBcj9VYephn`
- Bonsai PQ `tutest1...`: NOT derived yet (see safety note).

## Faucet claim (landed)
- 2026-12-13 ~06:17 GMT+7, +0.125 TAZ to tm address above
- Claim id: 0aaece5681dee7107e01e6f6e3bc7234, status sent, broadcast 3/3 nodes
- Tx: bccf4d8bef0f611c6b3c2e831df7fae13cd96a9aac993453024c5afabb627394
- Explorer: https://testnet.zecblock.com/tx/bccf4d8bef0f611c6b3c2e831df7fae13cd96a9aac993453024c5afabb627394 (confirmed block 4,738,911)
- Balance: 0.125 TAZ
- Faucet: https://faucet.testnet.valargroup.dev — 0.125 TAZ/day per address + connection
- Daily claim command: curl -s -X POST https://faucet.testnet.valargroup.dev/api/claim -H 'Content-Type: application/json' -d '{"address":"tmFu6Vi5QijYqEL3CEbeQ2eXdnboxt96NQi"}' then GET /api/claim/<id>

## Bonsai tutest1 safety assessment
- Official: https://zakura.com/bonsai-testnet/ — NU8/Bonsai live public Zcash Testnet since 2026-12-11 block 4,726,000; Vizor Testnet v0.0.68-internal.0 (separate testnet app, connects testnet.fastz.cash:443); official guidance: throwaway seed, never real-funds seed.
- PQ keys ARE deterministic from seed: ZIP 32 registered derivation, context "Zcash PQ transparent keys", ZIP 333, path m_ctx/333'/1'(testnet coin)/account'/0'/index'[scheme,mode] -> 60B secret+pk_seed -> Bonsai keygen -> 40B pubkey -> script PUSH40 <pk> OP_CHECKPQSIG -> SHA256 commitment -> ZIP 316 UA tutest1 (receiver type 0x04). Provisional: context/ZIP/type code placeholders, breaking changes expected.
- Decision: did NOT import burner seed into Vizor internal build, and did not build/run zakura-core wallet-libraries code (unaudited draft, execution-risk flagged on clone). Burner seed controls all chains; seed exposure risk >> testnet TAZ value. Claim went to standard tm address, spendable later with burner key via standard Zcash tooling.
- Quantum-safe send test: needs tutest1 + Vizor/library signing. Options: (a) throwaway Vizor seed for PQ test only (not burner-derived), (b) wait for audited/final ZIP 333 + stable library, then derive tutest1 from burner in audited code, (c) deco explicitly accepts seed-import risk into Vizor Testnet.
