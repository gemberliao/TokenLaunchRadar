# Vector · Token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
<!-- repository badges -->
[![rank](https://make.fun/badge/token-radar-01/gemberliao/TokenLaunchRadar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![reward](https://make.fun/badge/token-radar-01/gemberliao/TokenLaunchRadar/reward.svg)](https://make.fun/bounty/token-radar-01)

Explore the sealed [make.fun Token Launch Radar](https://make.fun/bounty/token-radar-01) snapshot offline. Vector ranks 143 protocols by conditional market cap. All 40 official watchlist names are included, plus 103 smaller discoveries. Every row opens an estimate breakdown, a TVL stress test, priced sector peers where available and a timed simulation plan.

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
2. Inspect the estimate. Scale comes from the median pairwise log slope across 128 priced protocols. Sector evidence is shrunk toward the global curve. Bounded weekly momentum and tracking history adjust it. Stress the TVL input without changing the ranking.
3. Check the primary documentation for access, parent tokens, restrictions and qualifying activity. The plan is a simulation with assumed spending ceilings. No rights to rewards, trading actions or live fee quotes are implied.
4. Combine list, chain, sector, direction and search filters. Export the matching rows or save names locally. Universe explains the disposition of all 758 records. Methodology computes a leave-one-out benchmark and discloses the error.

![Protocol detail and simulation plan](screenshots/2-detail.png)

![Discovery candidates on Solana sorted by weekly TVL change](screenshots/3-filtered.png)

## Reproducibility and limits

The input was fetched by make.fun from DefiLlama on 14 November 2026. The snapshot SHA-256 is `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`. The program and browser both use `dashboard/engine.js`. Estimates are in USD, conditional on the observed record persisting. Tracking age measures time since listing. Missing token metadata cannot rule out a trading token.

The public checks in `verify.ts` reflect this entry's flat dashboard and PNG captures. The competition's sealed scorer and AI judge run on the server. The included make.fun dossier builder is unchanged. The MIT license covers code. Input data is supplied separately by the competition.
