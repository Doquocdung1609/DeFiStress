# V4.3 presentation checkpoint

Base: f5ccbfe955a65a8381bf6ca63c067b4cc4d64a99.
Preview: localhost:3103, API8103 with isolated database. V4.2 remains on 3101/8101.

- Canonical block 26045352: e8b376f72d49, dedd0d098e47 and a586240b4488 have positive other_debt_usd of 0.08995257, 0.01691999 and 0.02170777. Their USDC debt is zero. API matches the raw snapshot. Integer-USD rounding caused the original display. Fifteen portfolios below HF 1.20 had positive total debt below USD 0.50; none of those returned zero debt.
- The exact grid_-40_90 configuration from V4.2, including null overrides, runs against the pinned snapshot. Browser run 43dd8677-2e56-4352-b864-1dbc30b42827 verified depth 2 and 38434.7734755 USDC liquidated; stepped through both graph frames.
- Browser screenshots: DeFiStress-product-v41-QA/v43-cascade-1366.png and v43-graph-1920.png.
- Compare now places history in a searchable accordion and separates chart units. Guide has opt-in progression and retains the Aave run for graph playback.

Pending: finish guided Warning/Exit state and saved-run controls, compare depth controls, network layout and full localization, final visual coverage, Source ZIP and delivery artifacts. Do not mark presentation ready yet.
