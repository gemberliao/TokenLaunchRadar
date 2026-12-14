import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { buildDossier } from './vendor/makefun-board.ts'
import './dashboard/engine.js'
import './dashboard/stats.js'

const root = fileURLToPath(new URL('.', import.meta.url))
function option(name: string, fallback: string) {
  const i = process.argv.indexOf('--' + name)
  return i >= 0 ? process.argv[i + 1] : fallback
}
const input = option('input', process.env.MAKEFUN_INPUT_DIR || '/input')
const out = resolve(option('output', process.env.MAKEFUN_OUTPUT_DIR || '/output'))
const raw = readFileSync(input.endsWith('.json') ? input : join(input, 'snapshot.json'), 'utf8')
const snapshot = JSON.parse(raw)
const { rows, peers, excluded, test } = (globalThis as any).buildRadar(snapshot)

// Refuse incomplete runs. Validate the input identity of every row.
const eligible = new Set(snapshot.protocols.filter(
  p => p.symbol === null && p.gecko_id === null && !p.mcap_usd
).map(p => p.slug))
const ranked = new Set<string>()
assert(rows.length >= 100 && rows.length <= 4000)
for (const [i, r] of rows.entries()) {
  assert(eligible.has(r.slug) && !ranked.has(r.slug) && r.name.trim())
  ranked.add(r.slug)
  assert(r.rank === i + 1 && Number.isSafeInteger(r.implied_value_usd))
  assert(r.implied_value_usd > 0 && r.implied_value_usd <= 1e14)
  if (i) assert(rows[i-1].implied_value_usd >= r.implied_value_usd)
  assert(r.farm_steps.length >= 3 && r.farm_steps.length <= 12)
  for (const step of r.farm_steps) assert(step.trim().length >= 20 && step.trim().length <= 600)
}
assert(rows[0].implied_value_usd > rows.at(-1).implied_value_usd)
for (const slug of snapshot.watchlist) assert(ranked.has(slug), 'Missing ' + slug)

// Both consumers run exactly the same code on the same snapshot. No browser fetch.
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'board.json'), JSON.stringify({ rows }) + '\n')
const reference = rows.map(r=>[r.slug,r.rank,r.implied_value_usd,r.farm_steps])
writeFileSync(join(out, 'data.js'), 'Object.assign(window,'+JSON.stringify({snapshot,validation:test,reference})+');\n')
for (const dir of ['dashboard', 'screenshots']) {
  mkdirSync(join(out, dir), { recursive: true })
  for (const name of readdirSync(join(root, dir))) {
    if (!name.startsWith('.')) copyFileSync(join(root, dir, name), join(out, dir, name))
  }
}
console.log(rows.length, 'ranked,', peers.length, 'priced peers,', excluded.length, 'screened out')
if (!process.argv.includes('--preview')) {
  const shots = readdirSync(join(out, 'screenshots'))
  assert(shots.length >= 3 && shots.length <= 4)
  const dossier = buildDossier(out, {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 524288 },
    dashboard: { max_files: 400, max_bytes: 4194304 }
  })
  if (dossier.length > 1572864) throw Error('Dossier exceeds 1.5 MiB')
  writeFileSync(join(out, 'dossier.json'), dossier)
}
