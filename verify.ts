// Independent local checks for this entry. The official scorer is server-side.
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { buildDossier } from './vendor/makefun-board.ts'
const [source, root='out'] = process.argv.slice(2)
const input = readFileSync(source)
assert.equal(createHash('sha256').update(input).digest('hex'),'42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393')
const data = JSON.parse(input.toString())
const read = (...parts:string[]) => readFileSync(join(root,...parts))
const list = (folder:string) => {
  const items = readdirSync(join(root,folder))
  for (const f of items) {
    assert.match(f,/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/)
    assert(lstatSync(join(root,folder,f)).isFile())
  }
  return items
}
const files = list('dashboard')
assert(files.length<=400 && files.includes('index.html') && files.some(f=>f.endsWith('.css')) && files.some(f=>f.endsWith('.js')))
const total = files.reduce((n,f)=>{
  const buf=read('dashboard',f)
  assert(!/https?:\/\//i.test(buf.toString()))
  return n+buf.length
},0)
assert(total<=4194304)
console.log('PASS dashboard_files',files.length,total)
const board = read('board.json')
assert(board.length<=8388608)
const {rows}=JSON.parse(board.toString())
assert(rows.length>=100 && rows.length<=4000)
const ids = new Set<string>()
for (const r of rows) {
  assert(!ids.has(r.slug) && /^\S{1,128}$/.test(r.slug))
  ids.add(r.slug)
  const p=data.protocols.find(p=>p.slug===r.slug)
  assert(p && p.name===r.name && p.symbol===null && p.gecko_id===null)
  assert(Number.isSafeInteger(r.implied_value_usd) && r.implied_value_usd>0 && r.implied_value_usd<=1e14)
}
console.log('PASS board_file',rows.length,board.length)
assert(rows.every((r,i)=>r.rank===i+1 && (!i || r.implied_value_usd<=rows[i-1].implied_value_usd)))
assert(rows.at(-1).implied_value_usd<rows[0].implied_value_usd)
console.log('PASS sorted_by_value')
assert(data.watchlist.every(slug=>ids.has(slug)))
console.log('PASS coverage',data.watchlist.length,'of',data.watchlist.length)
for (const {farm_steps:steps} of rows){
  assert(Array.isArray(steps) && steps.length>=3 && steps.length<=12)
  assert(steps.every(s=>typeof s==='string' && s.trim().length>=20 && s.trim().length<=600))
}
console.log('PASS farm_steps',rows.reduce((n,r)=>n+r.farm_steps.length,0))
const photos=list('screenshots')
assert.equal(photos.length,4)
for(const name of photos){
  const png=read('screenshots',name)
  assert(png.length<=524288 && png.subarray(0,8).toString('hex')==='89504e470d0a1a0a')
  assert(png.subarray(-12).toString('hex')==='0000000049454e44ae426082')
  const w=png.readUInt32BE(16),h=png.readUInt32BE(20)
  assert(Math.min(w,h)>=800 && Math.max(w,h)<=1440)
  console.log(' ',name,w,h,png.length)
}
console.log('PASS screenshots')
const dossier=read('dossier.json')
assert(dossier.length<=1572864)
assert(dossier.equals(buildDossier(root,{text_max_bytes:65536})))
const doc=JSON.parse(dossier.toString())
assert(!doc.text.includes('[Cut at ') && doc.images.length===4)
for(const file of files) assert(doc.text.includes(read('dashboard',file).toString().trimEnd()))
console.log('PASS dossier_matches',dossier.length,'bytes, full source',Buffer.byteLength(doc.text))
