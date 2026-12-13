# Extended testnet — programmatic setup research (2026-12-13)

**Verdict: YES, fully programmatic from VM, no browser wallet connect needed.**
No account created yet, no real keys used, testnet only. Local throwaway-key derivation test passed; public testnet markets call returned 44 markets.

## Verified facts

- Official API docs: testnet runs on Sepolia, base `https://api.starknet.sepolia.extended.exchange/`, claim **$1,000 test USDC/hour/wallet** (docs describe UI Claim button; SDK exposes it programmatically, below).
- Accounts can be created via SDK or UI (docs, Authentication section). Up to 10 sub-accounts per wallet.
- Official Python SDK: `pip install x10-python-trading-starknet` (installed/tested **2.7.0** on VM, Python 3.12, Linux x86_64 wheel OK), repo https://github.com/x10xchange/python_sdk
- `TESTNET_CONFIG`: api `https://api.starknet.sepolia.extended.exchange/api/v1`, onboarding `https://api.starknet.sepolia.extended.exchange`, signing domain `starknet.sepolia.extended.exchange`, Starknet domain `Perpetuals v0 / SN_SEPOLIA / revision 1`.
- Auth: API key (`X-Api-Key`) = read-only; writes need API key + Stark (SNIP-12) settlement signature. `User-Agent` header mandatory.

## How onboarding works (SDK source, v2.7.0)

`OnboardingClient(TESTNET_CONFIG, account_address=<EVM address>, sign_message=<callback>)`
— takes a **sign callback, not a raw private key**. Our callback signs locally with the burner EVM key decrypted in-memory from the VM keystore; seed/key never leave VM, never enter a browser.

1. **Stark key derivation** (`x10/signing/onboarding.py:get_l2_keys_from_l1_account`):
   EIP-712 `AccountCreation{accountIndex:0, wallet, tosAccepted:true}`, domain `{name: "starknet.sepolia.extended.exchange"}` → EVM signature → `fast_stark_crypto.generate_keypair_from_eth_signature(sig)` (truncated-r based, deterministic). Verified locally with a throwaway key: same keypair on repeat, payload builds.
2. **Register** (`auth.onboard_client()`): second EIP-712 `AccountRegistration{accountIndex, wallet, tosAccepted, time, action:"REGISTER", host}` signed by EVM key + L2 Stark signature over `pedersen_hash(wallet, l2_public)` → `POST https://api.starknet.sepolia.extended.exchange/auth/onboard` with `{l1Signature, l2Key, l2Signature{r,s}, accountCreation, referralCode}`. Returns default account: `id, account_index, l2_key, l2_vault`.
3. **API key** (`account.create_api_key(account_id=..., description=...)`): L1 personal-sign of `"/api/v1/user/account/api-key@<UTC ISO time>"` in headers (`L1_SIGNATURE`, `L1_MESSAGE_TIME`, `X-X10-ACTIVE-ACCOUNT`) → `POST /api/v1/user/account/api-key`. Returns key string. Store API key + Stark private key + vault encrypted on VM (0600), never in chat/git. Stark private key is re-derivable from burner signature anytime, so loss is recoverable.
4. **Claim** (`RestApiClient(TESTNET_CONFIG, stark_account).testnet.claim_testing_funds()`):
   `POST https://api.starknet.sepolia.extended.exchange/api/v1/user/claim` body `{}` with `X-Api-Key`; SDK then polls asset operations until COMPLETED/REJECTED (10s). $1,000 test USDC, 1/hour/wallet per docs.
5. **Trade** (`create_order_object` + `rest_client.orders.place_order`):
   `POST /api/v1/user/order`, Stark-signed settlement. Market = IOC limit with crossing price (UI uses ±1.5% buffer; SDK example uses `get_price_with_slippage`, default slippage 0.75%). Verified live testnet: 44 markets, BTC-USD active, min order 0.0001 BTC, tick 0.1, max leverage 50x.
   Small test: BUY 0.0001 BTC-USD MARKET IOC → check `account.get_positions()` → close with SELL same size, `reduce_only=True`, MARKET IOC → verify position flat + balance delta.

## Blockers / caveats

1. **VM proxy:** SDK creates `aiohttp.ClientSession` without `trust_env`, so direct calls fail on this VM (`SSL: WRONG_VERSION_NUMBER` — proxy env ignored). Fix verified: monkeypatch/wrap `aiohttp.ClientSession(..., trust_env=True)` before constructing clients; markets call then succeeds. Apply to both onboarding and REST clients (same pattern in both base modules).
2. **TOS acceptance is baked in:** derivation + registration structs hardcode `tosAccepted: true`. Creating the account = accepting Extended Terms/Privacy (docs state API use = agreement). Needs deco's explicit go before we run onboarding with the burner — research only so far.
3. **Docs onboarding example link 404s** (`examples/onboarding_example.py` on starknet branch); current SDK structure is `x10/clients/onboarding/` + `examples/cases/`. Use installed 2.7.0 source as truth, pin version.
4. UI `https://starknet.sepolia.extended.exchange/` 403 from VM — irrelevant, API path avoids UI entirely.
5. Testnet ≠ Arc mainnet: this is the Sepolia/Starknet-domain testnet; mainnet settled on Arc since 2026-10-22. No mainnet action, no real funds. Region restrictions apply to mainnet perps/spot — testnet only here.
6. If burner already onboarded (it has not, to our knowledge), `onboard_client` may conflict; then use subaccount flow (`/auth/onboard/subaccount`) or recover API key via signed request. Handle on first run: catch conflict, do not blind-retry.
7. Claim cadence: respect 1/hour/wallet; schedule hourly claim only if deco wants the drip (balance is test-only, no value).

## Proposed execution (awaiting deco go)

1. Install SDK in persistent venv under `~/workspace/` (pin 2.7.0), proxy `trust_env` wrapper.
2. Sign callback from burner keystore (in-memory only), `TESTNET_CONFIG` hard-asserted (fail if domain != starknet.sepolia...).
3. Onboard → create API key → save credentials encrypted 0600 → claim $1,000 → verify balance.
4. Min-size BTC-USD round trip (open + reduce-only close), report order IDs, fills, fees, balance.
5. Optional: hourly claim cron (quiet success), GitHub/website record per standing rules (no secrets).

## Sources

- https://api.docs.extended.exchange/ (testnet, claim, auth, account creation, order endpoint)
- https://github.com/x10xchange/python_sdk (README: install, onboarding derivation, testnet module)
- Installed SDK 2.7.0 source: `x10/config.py`, `x10/signing/onboarding.py`, `x10/clients/onboarding/modules/{auth,account}_module.py`, `x10/clients/rest/modules/{testnet,order_management}_module.py`
- Live check 2026-12-13: `GET /api/v1/info/markets` via SDK (proxy-fixed) → 44 markets, BTC-USD min 0.0001

## EXECUTED 2026-12-13 (deco Go)
- Onboarded burner EVM testnet only: main account **8832** index 0 vault 505870; subaccount **8833** index 1. Credentials encrypted ~/workspace/extended/credentials.enc.json 0600 (AES-GCM VM key), scripts ~/workspace/extended/{onboard,claim,check,trade,subtrade,close}.py, venv SDK 2.7.0.
- Claim: **+$1,000 test USDC** id 2131899850362130432, balance 1000 verified. Hourly cron `extended-testnet-hourly-claim` quiet.
- BTC-USD book empty (order 2131899942159540224 CANCELLED NO_LIQUIDITY); testnet has no MM liquidity (only stale ETH bid). Round trip via main/sub cross ETH-USD 0.001: main SELL limit 1442.19 order 2131900310067105792 FILLED vs sub BUY 2131900791120207872, trade 2131900791357706241 fee sub 0.000721; close sub SELL reduce 1440 order 2131900886184165376 vs main BUY reduce 2131900904035127296, trade 2131900904247398400 fee main 0.00072. Positions flat both.
- Balances final: main **900.001470** (100 transferred to sub), sub **99.997089**, total 999.998559 test USD. No mainnet/payment.
