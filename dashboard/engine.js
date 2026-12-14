// Shared by Node and file://. Each row can be rebuilt from the sealed observations alone.
(() => {
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
  function median(xs) {
    const a = xs.slice().sort((x,y) => x-y), mid = Math.floor(a.length/2)
    return a.length % 2 ? a[mid] : (a[mid-1]+a[mid])/2
  }

  // Robust power law. A fixed cap/TVL multiple would give giants the same
  // multiple as thin pools. Pair slopes need no market-cap outlier cutoff.
  function fit(peers) {
    const slopes = []
    for (const [i,a] of peers.entries()) {
      for (const b of peers.slice(i+1)) {
        if (a.tvl_usd !== b.tvl_usd)
          slopes.push(Math.log(a.mcap_usd/b.mcap_usd)/Math.log(a.tvl_usd/b.tvl_usd))
      }
    }
    const beta = clamp(median(slopes),0,1)
    const base = median(peers.map(p => p.mcap_usd / (p.tvl_usd/1e8)**beta))
    const size = tvl => base * (tvl/1e8)**beta
    const residual = p => Math.log(p.mcap_usd / size(p.tvl_usd))
    function sector(category) {
      const sample = peers.filter(p => p.category===category)
      const n = sample.length
      // Eight pseudo-observations at the global trend. Bound sparse sector bets.
      const shift = n ? median(sample.map(residual)) * n/(n+8) : 0
      return { n, multiple: +clamp(Math.exp(shift),0.5,2).toFixed(10) }
    }
    return { beta,base,size,sector }
  }

  function classify(p,s) {
    if (p.symbol!==null || p.gecko_id!==null || p.mcap_usd>0) return 'Token record'
    if (s.watchlist.includes(p.slug)) return 'Watchlist'
    if (/bridge|staking|restaked|wrapper|anchor btc|decentralized btc|^cex$/i.test(p.category)) return 'Product or venue'
    if (/\b(wrapped|staked|staking|restaking|validator|lst|bridge)\b|^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)|(?:v\d+(?:\.\d+)?|\s\d+\.\d+)$/i.test(p.name)) return 'Wrapper or version'
    // Parent links are absent. Screen likely sub-products by shared leading brand.
    const first = p.name.split(' ')[0].toLowerCase()
    if (first.length>=3 && s.protocols.some(q => q!==p && q.name.split(' ')[0].toLowerCase()===first))
      return 'Review'
    if (p.tvl_usd>=s.floor_usd || p.chains.includes(p.name)) return 'Review'
    return 'Discovery'
  }

  function estimate(p,fit,asOf) {
    const days = p.listed_at ? Math.max(0,(Date.parse(asOf)-Date.parse(p.listed_at))/86400000) : null
    // Normalize sub-cent and libm differences across Chrome and Node.
    const size = +fit.size(p.tvl_usd).toFixed(4)
    const {n,multiple} = fit.sector(p.category)
    // A quarter of the weekly move, capped at +/-10%. Tracking history
    // earns a bounded persistence premium, neutral at 180 days or missing.
    const momentum = 1 + clamp(p.change_7d ?? 0,-40,40)/400
    const history = days===null ? 1 : 1 + 0.12*(days-180)/(days+180)
    const implied_value_usd = Math.round(size * multiple * momentum * history)
    return {days,size,n,multiple,momentum,history,implied_value_usd}
  }

  // Hypothetical participation recipes, not claims of an active points campaign.
  // [activity, minutes, test principal, fee ceiling, interaction, exit test]
  const vault = ['Vault route',30,25,3,
    'Find one open vault. Note its underlying, manager fee and redemption delay. Simulate a deposit and record the shares quoted.',
    'Preview redeeming half the shares. Compare net assets with the deposit and check the exit queue.']
  const stake = ['Delegation',35,25,3,
    'Identify a supported asset and operator. Read slashing and unbonding terms before simulating a minimum delegation.',
    'Test an undelegation in the simulator. Record unlock date and slashing exposure. Never count a pending exit as liquid.']
  const plans = {
    'OTC Marketplace':['Quote check',25,0,0,'Compare two indicative quotes at the same size and expiry. Verify who escrows each leg.','Trace cancellation and failed settlement. Reject unprotected delivery.'],
    'CDP Manager':['Debt review',30,0,0,'Model a collateral top-up in a read-only position. Compare liquidation buffers and automation fees.','Simulate repayment and revoking management permissions. Verify the debt falls to zero.'],
    'Crypto Card Issuer':['Card audit',20,0,0,'Verify regions, funding rails and exclusions. Price one hypothetical local purchase including FX.','Trace a refund and fee reversal. Do not register or fund a card.'],
    Farm:['LP staking',35,20,3,'Check pool tokens and emissions expiry. Model staking a small balanced LP share.','Preview unstaking and removing both assets. Compare against holding them separately.'],
    'Collateral Markets':['Collateral test',30,20,2,'Inspect a collateral listing and its haircut. Simulate posting one asset without taking debt.','Check unlock conditions. Preview releasing the collateral and verify the returned units.'],
    'Risk Curators':['Vault supply',35,25,3,
      'Find a vault naming this curator. Verify its manager address, collateral caps and idle liquidity. Simulate supplying one accepted asset without borrowing.',
      'Preview redeeming the shares. Compare idle assets with your exit, check the largest borrower exposure and log any queue.'],
    Lending:['Supply only',25,20,2,
      'Inspect utilization and available liquidity on one reserve. Simulate a supply with collateral disabled. Skip any borrow or loop.',
      'Preview a full withdrawal. Compare cash available with the receipt balance and log the supply rate net of fees.'],
    CDP:['Mint & close',35,30,3,
      'Check collateral, oracle, debt minimum and liquidation ratio. Model a small mint at twice the required coverage. Skip if below minimum.',
      'Stress collateral down 20%, include accrued debt and simulate full repayment and collateral release.'],
    RWA:['Access check',40,0,0,
      'Read issuer restrictions, investor eligibility, minimums and identity rules. If restricted, stop. Otherwise trace a hypothetical subscription in the terms.',
      'Map the redemption calendar, fee schedule and settlement currency. Note the earliest exit. Do not submit identity documents.'],
    Dexs:['Swap route',20,10,1,
      'Choose a liquid pair. Quote a small exact-input swap. Record price impact and fee tier. Discard routes above 0.5% impact.',
      'Quote the reverse path without signing. Compare the returned amount net of both fees. Avoid repetitive volume.'],
    Derivatives:['Paper trade',30,0,0,
      'Open a paper market only. Record mark, index, funding interval and spread for one contract. Model a single unlevered fill.',
      'Mark a close after one funding interval. Log the spread, funding and both fees. Do not open a live position.'],
    'Basis Trading':['Carry audit',30,0,0,
      'Identify the spot asset and hedge venue. Paper-match their notional values and record the funding sign and rollover cadence.',
      'Stress a funding reversal and model closing both legs. Reject if custody, fees or redemption terms are unclear.'],
    Chain:['Network trial',25,0,0,
      'Check for an official testnet and free faucet. If available, send a test unit to a second address you control. Never use mainnet funds.',
      'Verify finality and gas in the test explorer. Log the transaction ID and repeat only if a documented milestone calls for it.'],
    Payments:['Payment test',20,0,0,
      'On a test network only, create a small test invoice between endpoints you control. Inspect route capacity, fee limit and expiry.',
      'Inspect the settled test receipt or failure reason. Record total routing cost. Never send a real payment.'],
    'Stablecoin Wrapper':['Wrapper audit',25,0,0,
      'Check the underlying and whether incentives accrue to it instead. Preview one wrap without approval. Skip if only the underlying qualifies.',
      'Compare the reverse quote with par and inspect reserve access. Reject a depeg or unclear redemption.'],
    'Governance Incentives':['Vote review',25,0,0,
      'Locate a public proposal. Read quorum, snapshot height and voting rights. Draft a reasoned vote only if eligible.',
      'Compare the final tally with quorum and check the published incentive rules. Avoid buying or locking voting power.'],
    Insurance:['Cover quote',30,0,0,
      'Identify the insured risk and request a read-only cover quote. List exclusions, waiting period and premium.',
      'Walk through a hypothetical loss and check evidence requirements, payout caps and expiry. Do not buy cover.'],
    'Prediction Market':['Market review',20,0,0,
      'Read the resolution rules and cutoff. Record both sides of the book and a hypothetical fill without wagering.',
      'Check the resolution source, dispute window and exit spread. Skip ambiguous settlement.'],
    'Liquidity Manager':['LP simulation',35,25,3,
      'Inspect a managed pool and its range. Simulate depositing balanced assets. Record the manager fee and issued shares.',
      'Shift the price by 10% in a calculator. Compare a simulated exit with holding both assets directly.'],
    'Uncollateralized Lending':['Credit review',40,0,0,
      'Read the borrower terms, default protection and lender access rules. Model a small loan in a worksheet only.',
      'Stress a missed payment. Check recovery seniority and withdrawal restrictions. Never extend credit.'],
    'Staking Pool':stake, Restaking:stake,
    'Yield Aggregator':vault, 'Onchain Capital Allocator':vault, Yield:vault,
    'Leveraged Farming':['Loop review',25,0,0,'Inspect the base pool and debt rates. Model only the unlevered deposit in a worksheet.','Compare an immediate unwind with a seven-day exit including fees. Avoid borrowing.'],
    'Interest Rate Derivatives':['Rate review',30,0,0,'Find the rate index and expiry. Compare a fixed quote with a floating scenario on paper.','Stress rates in both directions. Include settlement cost and check early exit terms.'],
    Indexes:['Basket check',25,10,2,'Inspect basket weights and rebalance policy. Preview minting shares from the listed components.','Preview redeeming shares. Compare the component values with the mint cost including spreads.'],
    CeDeFi:['Custody audit',30,0,0,'Map the custodian and transfer path. Check access rules, asset backing and withdrawal limits.','Trace a hypothetical redemption through each intermediary. Stop if custody cannot be verified.']
  }
  plans['Dual-Token Stablecoin']=plans.CDP

  function farm(r) {
    const [activity,minutes,capital,fees,action,exit] = plans[r.category] || vault
    const route = r.chains[0]
    const caution = r.group!=='Watchlist' ? 'Rule out a parent token first.' :
      r.category==='Risk Curators' ? 'Distinguish vault rewards from curator credit.' :
      'Verify the eligible entity, not just its asset.'
    const checkpoint = r.change_7d===null ? 'Recheck missing TVL history' :
      r.change_7d < -10 ? 'Investigate the '+Math.abs(r.change_7d).toFixed(1)+'% TVL drop before continuing' :
      r.change_7d > 25 ? 'Check if the '+r.change_7d.toFixed(1)+'% TVL spike persisted after incentives' :
      r.days===null || r.days<90 ? 'Confirm contract age and incident history' :
      r.chains.length>1 ? 'Check whether '+route+' and '+r.chains[1]+' share the same eligibility rules' :
      'Compare liquidity against the $'+(r.tvl_usd/1e6).toFixed(1)+'M protocol snapshot'
    const farm_steps = [
      'Day 0 · 5 min · $0 — Find '+r.name+' in primary docs and confirm the '+route+' route. '+caution+' Stop if no official activity qualifies.',
      'Day 0 · 5 min · $0 — '+checkpoint+'. Record the rule URL, eligible action and cutoff date. Reject any route requiring a live signature.',
      'Day 1 · '+(minutes-15)+' min — '+action+' '+(capital?'Paper limit $'+capital+', round-trip fee cap $'+fees+'. Skip if exceeded.':'$0 budget. No signatures.'),
      'Day 7 · 5 min · '+(fees?'within $'+fees+' total':'$0')+' — '+exit+' Save the simulation receipt and exit cost.',
      'If launched · 5 min · $0 — Recheck '+r.name+' eligibility and the published snapshot cutoff. Match receipts to the official checker. Ignore unsolicited claims and requests for keys.'
    ]
    return {activity,minutes,capital,fees,route,farm_steps}
  }

  globalThis.buildRadar = function buildRadar(snapshot) {
    const groups = snapshot.protocols.map(p => ({...p,group:classify(p,snapshot)}))
    const tokens = groups.filter(p => p.group==='Token record')
    const peers = tokens.filter(p => p.mcap_usd>0)
    const {rows,model,record,test}=quantify(groups,snapshot.as_of,globalThis.radarModel)
    const excluded=groups.filter(p=>p.group!=='Token record'&&!rows.some(r=>r.slug===p.slug))
    for(const r of rows) Object.assign(r,farm(r))
    rows.sort((a,b) => b.implied_value_usd-a.implied_value_usd || (a.slug<b.slug?-1:1))
    rows.forEach((r,i) => r.rank=i+1)
    return {rows,peers,tokens,excluded,fit:model,groups,record,test}
  }
  globalThis.radarModel = {fit,estimate,median}
})()
