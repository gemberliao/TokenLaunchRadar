# Vector V2 · Token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
<!-- repository badges -->
[![rank](https://make.fun/badge/token-radar-01/gemberliao/TokenLaunchRadar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![reward](https://make.fun/badge/token-radar-01/gemberliao/TokenLaunchRadar/reward.svg)](https://make.fun/bounty/token-radar-01)

Explore the sealed [make.fun Token Launch Radar](https://make.fun/bounty/token-radar-01) snapshot offline. Vector ranks 188 protocols by conditional market cap. All 40 official watchlist names are included, plus 103 smaller discoveries and 45 review cases with possible overlap or unclear eligibility. Every row opens an estimate breakdown, a TVL stress test, priced sector peers where available and a timed simulation plan.

![Radar with all eligible candidates](screenshots/1-board.png)

## Run locally

Use Node 22.18 or newer. Download the [official kit](https://make.fun/c/token-radar-01/kit) and unpack it next to this repository. No package installation, wallet, network access or credentials are needed to run the program.

```sh
node main.ts --input ../token-radar-01-kit/input --output out
node verify.ts ../token-radar-01-kit/input/snapshot.json out
```

Open `out/dashboard/index.html` from disk. Keep `out/data.js` next to the dashboard directory. In the grader, run `node main.ts` with the supplied /input and /output mounts. The CLI also accepts MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR.

## Investigate a candidate

1. Start with the ranking. Select a bubble or protocol. The landscape uses logarithmic TVL and signed log growth to retain extreme observations. Two missing growth observations stay in the table.
2. Open an estimate. Check sensitivity across models and the shock needed to tie the neighboring protocol. The slider changes only the selected TVL at fixed weekly growth. The paper cost calculator updates the stressed TVL denominator as well as the cap.
3. Check the primary documentation for access, parent tokens, restrictions and qualifying activity. The plan is a simulation with assumed spending ceilings. No rights to rewards, trading actions or live fee quotes are implied.
4. Combine list, chain, sector, direction and search filters. Export the matching rows or save names locally. Universe explains the disposition of all 758 records. Validation shows all 11 specifications. Export held-out predictions to inspect individual errors.

![Protocol detail and simulation plan](screenshots/2-detail.png)

![Discovery candidates on Solana sorted by weekly TVL change](screenshots/3-filtered.png)

![Model diagnostics](screenshots/4-validation.png)

## Reading the evidence

The ranking uses a ridge fit on the 128 positive market caps in the snapshot. Both axes are logarithmic. The slope has a unit penalty and bounds of 0.05 and 1. The intercept is unpenalized. Smoothed TVL is current TVL divided by (1 + clipped weekly return) raised to a weight that falls from 50% toward 20% as tracking history lengthens. Missing age uses 180 days, missing return zero. These are design assumptions.

On leave-one-out validation V2 has a median multiplicative miss of 3.417× versus V1 at 3.818×. Raw TVL alone reaches 3.398×. V2 retains some prior-week information to temper recent spikes. Only 41 of 128 estimates land within a factor of two. The newer cohort splits by tracking start within one cross section. It cannot validate future launches. Model selection used these diagnostics.

Rank sensitivity uses 160 deterministic resamples across four specifications. An independent five-fold neighbor diagnostic measures existing token metadata across 758 records. Neither statistic estimates launch odds. Review covers shared names, chain-name matches and non-watchlist names above the floor after product screens. Token identifiers take priority over inclusion.

Each five-step plan includes a conditional five-minute launch check outside the seven-day time budget. The calculator subtracts time, fee ceiling and a week of simple carry from an illustrative pro rata allocation. A zero reward is possible. No campaign has been verified.

## Reproducibility and limits

The input was fetched by make.fun from DefiLlama on 14 November 2026. The snapshot SHA-256 is `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`. The program and browser share `dashboard/engine.js` and `dashboard/stats.js`. Node precomputes held-out diagnostics in `data.js`. The browser rebuilds the ranks and plans from the snapshot and checks against the exported reference. Estimates are in USD, conditional on the observed record persisting. Tracking age measures time since listing. Missing token metadata cannot rule out a trading token.

The public checks in `verify.ts` reflect this entry's flat dashboard and PNG captures. The competition's sealed scorer and AI judge run on the server. The included make.fun dossier builder is unchanged. The MIT license covers code. Input data is supplied separately by the competition.
