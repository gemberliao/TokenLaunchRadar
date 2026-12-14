'use strict'
const $ = sel => document.querySelector(sel)
const {rows,peers,fit,groups,tokens,excluded,test,record} = buildRadar(snapshot)
const byId = new Map(rows.map(r=>[r.slug,r]))
const watch = rows.filter(r=>r.group==='Watchlist')
const best=test.stats.at(-1),[intercept,beta]=fit.b,base=Math.exp(intercept)*1e6,band=Math.exp(test.width)
const verified=rows.filter((r,i)=>JSON.stringify([r.slug,r.rank,r.implied_value_usd,r.farm_steps])===JSON.stringify(reference[i])).length
const stat=(title,v,sub)=>'<div><small>'+title+'</small><strong>'+v+'</strong><small>'+sub+'</small></div>'
const tint=r=>r.group==='Watchlist'?'mint':r.group==='Review'?'amber':'purple'
const reviews=rows.filter(r=>r.group==='Review').length
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const number = x => x.toLocaleString('en-US')
function usd(n,d=2) {
  if (n==null) return '—'
  const unit = n>=1e9?9:n>=1e6?6:n>=1e3?3:0
  return '$'+(n/10**unit).toFixed(d)+({9:'B',6:'M',3:'K',0:''})[unit]
}
const pct = v => v==null?'—':(v>0?'+':'')+v.toFixed(2)+'%'
const move = v => '<span class="'+(v==null?'muted':v<0?'down':'up')+'">'+pct(v)+'</span>'
const days = r => r.days==null?'—':number(r.days)+'d'
const mult = x => x.toFixed(3)+'×'
const date = new Date(snapshot.as_of).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const paths = {
  save:'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z',
  lock:'M7 10V7a5 5 0 0 1 10 0v3 M5 10H19V21H5Z M12 14v3',
  download:'M12 3V15M7 10L12 15L17 10M4 16V20H20V16',
  search:'M16 16L21 21M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0',
  arrow:'M10 6L16 12L10 18', back:'M20 12H4M10 6L4 12L10 18',
  close:'M6 6L18 18M6 18L18 6', check:'M4 13L9 18L20 6',
  info:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 11V16M12 8V8.1',
  caret:'M7 10L12 15L17 10', clock:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V12L16 14',
  filter:'M3 7H10M14 7H21M10 4V10M3 17H14M18 17H21M18 14V20'
}
const icon = (key,size=16) => '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+paths[key]+'"/></svg>'
const readSet = name => {try{return new Set(JSON.parse(localStorage.getItem('vector.'+name)||'[]'))}catch{return new Set()}}
const saves=readSet('saved'), tasks=readSet('tasks')
function toggle(set,key,name) {
  if(set.has(key)) set.delete(key)
  else set.add(key)
  try{localStorage.setItem('vector.'+name,JSON.stringify([...set]))}catch{notice('Stored in this tab only')}
}
let timer
function notice(text) {
  $('#notice').textContent=text
  clearTimeout(timer)
  timer=setTimeout(()=>$('#notice').textContent='',2200)
}
function badge(r) {
  const hue = [...r.slug].reduce((x,c)=> (x*17+c.charCodeAt(0))%360,0)
  const letters = r.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()
  return '<i class="avatar" style="--h:'+hue+'">'+esc(letters)+'</i>'
}
function flag(r) {
  return '<span class="tag '+(r.group==='Discovery'?'violet':tint(r))+'">'+esc(r.group)+'</span>'
}
function bookmark(r) {
  return '<button data-save="'+esc(r.slug)+'" aria-label="Save '+esc(r.name)+'" aria-pressed="'+saves.has(r.slug)+'">'+icon('save',17)+'</button>'
}
function savedCount() {
  $('#saved').innerHTML=icon('save')+'Saved <span>'+saves.size+'</span>'
  $('#saved').classList.toggle('active',state.saved)
}
$('.stamp').innerHTML=icon('lock',14)+' Snapshot &nbsp;'+date
const head = (title,desc,action='') => '<div class="heading"><div><h1>'+title+'</h1><p>'+desc+'</p></div>'+action+'</div>'
const exportBtn = '<button class="outline" id="export">'+icon('download')+'Export CSV</button>'
const defaults = {q:'',category:'',chain:'',plan:'',trend:'',group:'',saved:false}
const state = {...defaults}
let sort='implied_value_usd', dir=-1, page=0, displayed=[], scrollBack=0, origin='radar'
const batch=25
const sectors=[...new Set(rows.map(x=>x.category))].sort()
const chains=[...new Set(rows.flatMap(x=>x.chains))].sort()
function select(key,label,opts) {
  return '<label class="choice">'+icon('caret',15)+'<select aria-label="'+label+'" id="'+key+'"><option value="">'+label+'</option>'+
    opts.map(v=>'<option '+(state[key]===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
}
const search = (value,placeholder) => '<label class="search">'+icon('search',17)+'<input id="search" type="search" aria-label="Search protocols" placeholder="'+placeholder+'" value="'+esc(value)+'"></label>'
function radar() {
  $('main').innerHTML=head('Token launch radar <em>V2</em>','Conditional market cap at issuance · DefiLlama snapshot · No token identifier recorded',exportBtn)+
    '<article class="stats strip">'+stat('Ranked protocols',rows.length,watch.length+' official · '+reviews+' to review')+
    stat('Board parity',verified+' / '+rows.length,'Rank, value & plan')+stat('Median miss',mult(best.miss),peers.length+' held-out caps')+
    stat('Stable leaders',rows.slice(0,10).filter(r=>r.top>=144).length+' / 10','Top 10 in ≥90% of refits')+
    stat('Record AUC',record.auc.toFixed(3),'<a href="#model">Inspect validation ↗</a>')+'</article>'+
    '<section class="insights"><article id="map"></article><article id="mix"></article></section>'+
    '<section class="panel"><div class="toolbar"><h2>Rankings <b id="count"></b></h2>'+
    search(state.q,'Search protocols')+select('group','All lists',['Watchlist','Discovery','Review'])+select('category','All sectors',sectors)+
    select('chain','All chains',chains)+select('plan','All plans',['$0 review','≤ $2 fees','≤ 25 min','Top 10 ≥90%'])+select('trend','7D change',['Gaining','Declining','Above +5%','Below −10%','Unreported'])+
    '</div><div id="applied"></div><div id="grid"></div></section>'+
    '<footer>Conditional estimates only. No launch, eligibility or payout is implied. <a href="#model">Inspect assumptions →</a></footer>'
  $('#search').oninput=e=>{state.q=e.target.value;refresh()}
  for (const key of ['category','chain','trend','group','plan']) {
    const el=$('#'+key)
    el.onchange=()=>{state[key]=el.value;refresh()}
    el.classList.toggle('on',!!state[key])
  }
  $('#export').onclick=()=>csv(displayed,['rank','name','group','category','chains','tvl_usd','change_7d','days','implied_value_usd','low','high','top','matches','activity','minutes','capital','fees','farm_steps'])
  refresh(false)
}
function matches(r) {
  const {q,category,chain,trend,group,saved}=state, v=r.change_7d
  return (!saved||saves.has(r.slug)) && (!category||r.category===category)
    && (!chain||r.chains.includes(chain)) && (!group||r.group===group)
    && (r.name+' '+r.slug).toLowerCase().includes(q.trim().toLowerCase())
    && (!state.plan||({'$0 review':!r.capital,'≤ $2 fees':r.fees<=2,'≤ 25 min':r.minutes<=25,'Top 10 ≥90%':r.top>=144})[state.plan])
    && (!trend||({'Gaining':v>0,'Declining':v<0,'Above +5%':v>5,'Below −10%':v< -10,'Unreported':v==null})[trend])
}
function refresh(reset=true) {
  displayed=rows.filter(matches)
  if(reset) page=0
  savedCount()
  $('#count').textContent=displayed.length
  const chips=Object.entries(state).filter(([k,v])=>v)
  $('#applied').innerHTML=chips.length?'<div class="chips">'+chips.map(([key,v])=>'<button data-clear="'+key+'">'+(key==='saved'?'Saved':esc(v))+icon('close',13)+'</button>').join('')+
    '<button data-clear="all">Clear all</button><small>'+displayed.length+' of '+rows.length+' protocols</small></div>':''
  drawMap(displayed)
  mix(chips.length>0)
  table()
}
function mix(filtered) {
  const n=filtered?displayed.length:groups.length
  const entries=filtered?[
    ['Gaining',displayed.filter(x=>x.change_7d>0).length,'var(--mint)'],
    ['Declining',displayed.filter(x=>x.change_7d<0).length,'var(--red)'],
    ['Flat or missing',displayed.filter(x=>!x.change_7d).length,'#51637d']
  ]:[['Watchlist',watch.length,'var(--mint)'],['Discovery',rows.length-watch.length-reviews,'var(--purple)'],['Review',reviews,'#ffc274'],['Token recorded',tokens.length,'#527798'],['Screened out',excluded.length,'#35425a']]
  let start=0
  const arcs=entries.map(([label,count,color])=>{
    const len=100*count/(n||1), gap=Math.min(len/4,0.85)
    const circle='<circle cx="80" cy="80" r="66" fill="none" stroke="'+color+'" stroke-width="13" pathLength="100" stroke-dasharray="'+(len-gap)+' 100" stroke-dashoffset="'+(-start)+'" transform="rotate(-90 80 80)"/>'
    start+=len
    return circle
  }).join('')
  $('#mix').innerHTML='<div class="row"><h2>'+(filtered?'7D breadth':'Protocol universe')+'</h2><a href="#universe">Explore ↗</a></div>'+
    '<div class="breakdown"><div class="donut"><svg viewBox="0 0 160 160">'+arcs+'</svg><div><strong>'+n+'</strong><small>'+(filtered?'Matches':'Protocols')+'</small></div></div><div class="legend">'+
    entries.map(([label,count,color])=>'<div><i style="background:'+color+'"></i>'+label+'<b>'+count+'</b></div>').join('')+'</div></div>'+
    '<div class="footline">'+(filtered?'Median implied value <b>'+(n?usd(radarModel.median(displayed.map(x=>x.implied_value_usd))):'—')+'</b>':
    'Official watchlist coverage <b class="up">'+watch.length+' / '+snapshot.watchlist.length+' '+icon('check',15)+'</b>')+'</div>'
}

// Logarithmic TVL axis, continuous signed log growth axis. No synthetic time series.
function drawMap(list) {
  const valid=list.filter(x=>x.change_7d!=null)
  const W=Math.max(300,$('#map').clientWidth-40), H=181, top=14, bottom=152
  const small=W<550
  const xMin=5e6, max=Math.max(...valid.map(r=>r.tvl_usd),1e7)*1.24
  const X=r=>48+(W-80)*Math.log(r.tvl_usd/xMin)/Math.log(max/xMin)
  const scale=y=>Math.sign(y)*Math.log1p(Math.abs(y)/1.5)
  const lo=Math.min(-12,...valid.map(r=>r.change_7d)), hi=Math.max(12,...valid.map(r=>r.change_7d))
  const Y=y=>bottom-(bottom-top)*(scale(y)-scale(lo))/(scale(hi)-scale(lo))
  const dotSize=r=>3+10*Math.sqrt(r.implied_value_usd/rows[0].implied_value_usd)
  let svg=''
  const ticks=hi>100||lo< -25?[-50,-10,-2,0,2,10,100,500,4000]:[-20,-10,-5,-2,0,2,5,10,20,50,100]
  let lastTick=Infinity
  for(const tick of ticks) {
    if(tick<lo||tick>hi)continue
    const y=Y(tick)
    if(tick!==0 && (Math.abs(y-Y(0))<13 || lastTick-y<13))continue
    lastTick=y
    svg+='<path d="M45 '+y+'H'+(W-8)+'" class="'+(tick===0?'zero':'line')+'"/><text x="35" y="'+(y+4)+'" text-anchor="end">'+(tick>0?'+':'')+tick+'%</text>'
  }
  for(const tick of [5,10,20,50,100,200,500,1000,2000,5000]) {
    if(tick*1e6>max || (small&&max>1e8&&![5,50,500,2000].includes(tick))) continue
    const x=X({tvl_usd:tick*1e6})
    svg+='<path class="line" stroke-dasharray="3 5" d="M'+x+' 6V158"/><text text-anchor="middle" x="'+x+'" y="177">'+usd(tick*1e6,0)+'</text>'
  }
  for(const r of valid.slice().reverse()){
    svg+='<circle data-dot="'+esc(r.slug)+'" cx="'+X(r)+'" cy="'+Y(r.change_7d)+'" r="'+dotSize(r)+'" class="'+tint(r)+'"/>'
  }
  const placed=[]
  if(!small) for(const r of valid) {
    const x=X(r), y=Y(r.change_7d)-(r.rank===1?-32:r.rank===2?35:0), len=r.name.length*6+12
    if(y<6||y>159)continue
    const right=x<W*.5, tx=x+(right?1:-1)*(dotSize(r)+6), left=right?tx:tx-len
    if(left<40||left+len>W||placed.some(a=>Math.abs(y-a.y)<19 && left<a.end+4&&left+len>a.left-4))continue
    if(valid.some(o=>o!==r&&Math.abs(Y(o.change_7d)-y)<9+dotSize(o)&&X(o)>left-3&&X(o)<left+len+3))continue
    placed.push({y,left,end:left+len})
    if(r.rank<=2)svg+='<path d="M'+x+' '+(Y(r.change_7d)+(y>Y(r.change_7d)?1:-1)*(dotSize(r)+2))+'V'+y+'H'+tx+'" stroke="#7e99ad" fill="none" pointer-events="none"/>'
    svg+='<text class="annotation" x="'+tx+'" y="'+(y+4)+'" text-anchor="'+(right?'start':'end')+'">'+esc(r.name)+'</text>'
    if(placed.length>=3) break
  }
  $('#map').innerHTML='<div class="row"><h2>Launch landscape</h2><div class="keys"><i></i>Watchlist<i></i>Discovery<i class="amber"></i>Review</div></div>'+
    '<div class="axes">7D TVL change (symlog) ↑ <span>Bubble size = implied value</span></div>'+
    (valid.length?'<svg class="plot" width="100%" height="'+H+'" viewBox="0 0 '+W+' '+H+'" aria-label="TVL versus seven-day TVL change">'+svg+'</svg>':'<div class="empty">No reported changes in this selection</div>')+
    '<div class="axes"><span>'+valid.length+' plotted'+(list.length>valid.length?' · '+(list.length-valid.length)+' missing 7D':'')+'</span>TVL (log scale) →</div>'
}

function table() {
  displayed.sort((a,b)=>{
    if(a[sort]==null || b[sort]==null) return Number(a[sort]==null)-Number(b[sort]==null) || a.rank-b.rank
    const d=typeof a[sort]==='string'?a[sort].localeCompare(b[sort]):a[sort]-b[sort]
    return d*dir||a.rank-b.rank
  })
  const cols=[['rank','#'],['name','Protocol'],['category','Sector'],['tvl_usd','TVL'],['change_7d','7D TVL'],['days','Tracked'],['implied_value_usd','Implied value'],['top','Top 10'],['minutes','Farm plan']]
  const headings=cols.map(([k,label])=>'<th aria-sort="'+(sort===k?dir>0?'ascending':'descending':'none')+'"><button data-sort="'+k+'">'+label+' <span>'+(sort===k?dir>0?'↑':'↓':'↕')+'</span></button></th>').join('')
  const start=page*batch,end=Math.min(displayed.length,start+batch)
  const body=displayed.slice(start,end).map(r=>'<tr data-open="'+esc(r.slug)+'"><td>'+bookmark(r)+'</td><td>'+r.rank+'</td>'+
    '<td><a href="#p/'+esc(r.slug)+'">'+badge(r)+'<div>'+esc(r.name)+'<small><i class="'+tint(r)+'"></i>'+r.group+' · '+esc(state.chain||r.route)+(r.chains.length>1?' +'+(r.chains.length-1):'')+'</small></div></a></td>'+
    '<td>'+esc(r.category)+'</td><td>'+usd(r.tvl_usd)+'</td><td>'+move(r.change_7d)+'</td><td>'+days(r)+'</td>'+
    '<td class="value">'+usd(r.implied_value_usd)+'<div><i style="width:'+100*r.implied_value_usd/rows[0].implied_value_usd+'%"></i></div></td>'+
    '<td title="Top 10 across 160 refits">'+(r.top/1.6).toFixed(0)+'%<small>#'+r.low+'–'+r.high+'</small></td><td>'+esc(r.activity)+'<small>'+r.minutes+' min · $'+r.fees+' max fee</small></td><td>'+icon('arrow')+'</td></tr>').join('')
  const compactSort='<div class="compact"><select aria-label="Sort results" id="order">'+cols.map(([k,v])=>'<option value="'+k+'" '+(sort===k?'selected':'')+'>Sort by '+(v==='#'?'rank':v)+'</option>').join('')+'</select><button data-sort="'+sort+'">'+(dir===1?'Ascending ↑':'Descending ↓')+'</button></div>'
  $('#grid').innerHTML=displayed.length?compactSort+'<div class="scroll"><table class="ranks"><thead><tr><th></th>'+headings+'<th></th></tr></thead><tbody>'+body+'</tbody></table></div>'+
    '<div class="pager"><span>'+(start+1)+'–'+end+' of '+displayed.length+'</span><button data-page="-1" '+(page?'':'disabled')+'>Previous</button><button data-page="1" '+(end===displayed.length?'disabled':'')+'>Next</button></div>':
    '<div class="empty">No matches. <button data-clear="all">Reset filters</button></div>'
  if($('#order')) $('#order').onchange=e=>$('.ranks [data-sort="'+e.target.value+'"]').click()
}

function csv(data,keys) {
  if(!data.length) return notice('No matching rows to export')
  const cell=x=>{
    let s=Array.isArray(x)?x.join(' | '):String(x??'')
    if(typeof x!=='number' && /^[=+@\-\t\r]/.test(s)) s="'"+s
    return '"'+s.replaceAll('"','""')+'"'
  }
  const file=[keys.join(','),...data.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([file],{type:'text/csv;charset=utf-8'}))
  a.download='vector-'+snapshot.as_of+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
let universeText='', universeGroup=''
function universe() {
  $('main').innerHTML=head('Protocol universe','Trace every record to its inclusion decision. Token identifiers do not prove liquidity.',exportBtn)+
    '<section class="panel"><div class="toolbar"><h2>Snapshot <b id="count"></b></h2>'+search(universeText,'Name, slug or token')+
    select('decision','All decisions',[...new Set(groups.map(g=>g.group))])+'</div><div class="scroll" id="all"></div></section>'
  $('#decision').value=universeGroup
  function filterAll() {
    const matches=groups.filter(g=>(!universeGroup||g.group===universeGroup)&&[g.name,g.slug,g.symbol,g.gecko_id].join(' ').toLowerCase().includes(universeText.trim().toLowerCase()))
    $('#count').textContent=matches.length
    $('#export').onclick=()=>csv(matches,['slug','name','category','group','symbol','gecko_id','tvl_usd','mcap_usd'])
    $('#all').innerHTML='<table><thead><tr><th>Protocol</th><th>Sector</th><th>TVL</th><th>Symbol / Gecko ID</th><th>Market cap</th><th>Decision</th></tr></thead><tbody>'+
      matches.map(g=>'<tr><td>'+esc(g.name)+'</td><td>'+esc(g.category)+'</td><td>'+usd(g.tvl_usd)+'</td><td>'+esc([g.symbol,g.gecko_id].filter(Boolean).join(' / ')||'—')+'</td><td>'+usd(g.mcap_usd)+'</td><td>'+
        (byId.has(g.slug)?'<a href="#p/'+esc(g.slug)+'">'+g.group+' #'+byId.get(g.slug).rank+' →</a>':esc(g.group))+'</td></tr>').join('')+'</tbody></table>'+(matches.length?'':'<div class="empty">No matches</div>')
  }
  $('#search').oninput=e=>{universeText=e.target.value;filterAll()}
  $('#decision').onchange=e=>{universeGroup=e.target.value;filterAll()}
  filterAll()
}

function model(){
  const E=test.errors, n=peers.length
  const series=[0,1,test.stats.length-1],colors=['#7890ad','var(--purple)','var(--mint)']
  const X=v=>46+495*Math.log(v)/Math.log(32),Y=v=>200-175*v
  let svg=''
  for(const v of [0,.25,.5,.75,1])svg+='<path class="line" d="M46 '+Y(v)+'h495"/><text x="6" y="'+(Y(v)+4)+'">'+v*100+'%</text>'
  for(const v of [1,2,4,8,16,32])svg+='<text x="'+X(v)+'" text-anchor="middle" y="221">'+v+'×</text>'
  series.forEach((j,k)=>{
    const a=E.map(e=>Math.exp(Math.abs(e[j]))).sort((x,y)=>x-y).filter(v=>v<=32)
    const path=a.map((v,i)=>'H'+X(v)+'V'+Y((i+1)/n)).join('')
    svg+='<path d="M46 200'+path+'H541" stroke="'+colors[k]+'" stroke-width="2.4" fill="none"/>'
  })
  $('main').innerHTML=head('Model validation','Each priced protocol is held out once. All estimates use the same sealed snapshot.', '<button id="errors" class="outline">Export predictions ↓</button>')+
    '<article class="stats">'+stat('Median miss',mult(best.miss),'V1 · '+mult(test.stats[1].miss))+stat('Within 2×',best.hits+' / '+n,'Leave-one-out')+
    stat('Cohort miss',mult(best.forward),test.past+' earlier → '+test.recent+' newer')+stat('Band coverage',test.covered+' / '+test.recent,'80% target · newer cohort')+
    stat('Token record AUC',record.auc.toFixed(3),'5 folds · '+record.n+' records')+'</article>'+
    '<div class="columns notes"><div class="stack"><article><h2>Share within each error multiple</h2><p>Lower thresholds are stricter. Higher curves are better.</p>'+
    '<svg class="plot" viewBox="0 0 560 236">'+svg+'</svg><div class="row">'+series.map((j,k)=>'<b style="color:'+colors[k]+'">━ '+test.stats[j].name+'</b>').join('')+'</div></article>'+
    '<article><h2>How the ranking works</h2><p class="formula">Cap = '+usd(base)+' × (smoothed TVL / $100M) ^ '+beta.toFixed(4)+'</p>'+
    '<p>Fit log market cap by ridge regression. Blend log TVL with the prior week inferred from growth clipped to ±50%. Lag weight = 20% + 30% × 180 / (180 + days tracked). Missing growth uses zero and missing age uses 180 days.</p>'+
    '<p>Rank bands span the 10th–90th percentiles of 160 seeded resamples, 40 each for V2 and Huber with networks, then sector, then flow and age. Top 10 counts measure sensitivity to model choice.</p></article></div>'+
    '<div class="stack"><article class="scroll"><h2>Model comparison</h2><table><thead><tr><th>Specification</th><th>Miss ↓</th><th>Mean |log|</th><th>≤2×</th><th>Newer ↓</th></tr></thead><tbody>'+
    test.stats.map(o=>'<tr class="'+(o===best?'winner':'')+'"><td>'+o.name+'</td><td>'+mult(o.miss)+'</td><td>'+o.mean.toFixed(3)+'</td><td>'+o.hits+'</td><td>'+mult(o.forward)+'</td></tr>').join('')+
    '</tbody></table><p>Miss = exp(median absolute log error). Raw TVL edges V2 here. We use smoothing to temper one-week shocks. These diagnostics informed model choice.</p>'+
    '<small>Newer cohort tracked from '+test.cut+' · '+(n-test.past-test.recent)+' undated omitted. Earlier leave-one-out errors set the 80th percentile band (÷ or × '+band.toFixed(2)+'). This split tests cohort transfer at one date.</small></article>'+
    '<article><h2>Token records · separate from valuation</h2><p>Each slug is held out by fold. Count token records among 25 neighbors by sector, size, networks, growth and tracking age. Brier loss '+record.brier.toFixed(3)+' vs '+record.nullBrier.toFixed(3)+' for the training prevalence. Future issuance is unobserved.</p>'+
    '<small>Review flags possible brand overlap or names above the floor outside the official list. Parent links and distribution rules are unavailable. Priced peers may differ systematically from candidates.</small></article></div></div>'
  $('#errors').onclick=()=>csv(peers.map((p,i)=>({slug:p.slug,observed:p.mcap_usd,...Object.fromEntries(test.stats.map((s,j)=>['model_'+s.name,Math.round(p.mcap_usd/Math.exp(E[i][j]))]))})),['slug','observed',...test.stats.map(s=>'model_'+s.name)])
}
function detail(r) {
  const {slug,category,implied_value_usd:value}=r
  const near=peers.filter(p=>p.category===category).sort((a,b)=>Math.abs(Math.log(a.tvl_usd/r.tvl_usd))-Math.abs(Math.log(b.tvl_usd/r.tvl_usd)))
  const parts=[
    ['Raw scale',usd(base)+' × ('+usd(r.tvl_usd)+' / $100M) ^ '+beta.toFixed(3),usd(r.rawCap)],
    ['Lag weight',days(r)+' tracked · '+pct(r.change_7d)+' weekly', (100*r.lag).toFixed(1)+'%'],
    ['Smoothed TVL','Geometric blend with prior week',usd(r.smoothTVL)],
    ['Rank P10–90',r.top+' / 160 refits inside top 10','#'+r.low+' – '+r.high],
    ['Token records','Similar peers · no future odds',r.matches+' of 25']
  ]
  const link=d=>rows[r.rank-1+d]?'<a href="#p/'+rows[r.rank-1+d].slug+'">'+(d<0?'← Previous':'Next →')+'</a>':''
  const chains=r.chains.map(esc).join(' · ')
  const rival=rows[r.rank===1?1:r.rank-2]
  const gap=100*((rival.implied_value_usd/value)**(1/beta)-1)
  $('main').innerHTML='<div class="crumb"><a href="#'+origin+'">'+icon('back')+'Back to '+origin+'</a><span>'+link(-1)+link(1)+'</span></div>'+
    '<div class="identity">'+badge(r)+'<div><div class="name"><h1>'+esc(r.name)+'</h1>'+flag(r)+'</div><p>Rank #'+r.rank+' of '+rows.length+' &nbsp;·&nbsp; '+esc(category)+' &nbsp;·&nbsp; No token recorded'+(r.group==='Review'?' · Check brand or watchlist omission':'')+'</p></div>'+bookmark(r)+'</div>'+
    '<article class="stats">'+stat('Implied market cap',usd(value),'$'+number(value)+' USD')+
    stat('Total value locked',usd(r.tvl_usd),r.chains.length+(r.chains.length===1?' network':' networks'))+stat('7D TVL change',move(r.change_7d),r.change_7d==null?'Not reported':'As of '+date)+stat('Tracking age',days(r),r.listed_at?'Since '+r.listed_at:'Unknown')+
    stat('Implied cap / TVL',mult(value/r.tvl_usd),r.n<3?'Thin peer set':r.n+' sector peers')+'</article>'+
    '<div class="columns"><div class="stack"><article><div class="row"><h2>Valuation bridge</h2><a href="#model">Validation ↗</a></div>'+
    '<div class="factors">'+parts.map(([label,sub,v])=>'<div><b>'+label+'</b><small>'+sub+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+
    '<div class="scenario"><div class="row"><b>TVL stress test <span id="shock"></span></b><strong id="result"></strong></div><input type="range" id="stress" min="-50" max="50" step="5" value="0" aria-label="TVL shock in percent"><div class="row"><small>−50%</small><small>Other protocols fixed</small><small>+50%</small></div></div>'+
    '<p class="caveat">'+icon('info',18)+'<span>Earlier error band · '+usd(value/band)+' – '+usd(value*band)+' at baseline. '+test.covered+' of '+test.recent+' newer priced peers fell inside. Issuance remains uncertain.</span></p></article>'+
    '<article><div class="row"><h2>Rank crossover</h2><a href="#p/'+esc(rival.slug)+'">#'+rival.rank+' '+esc(rival.name)+' →</a></div>'+
    '<p class="caveat">A '+pct(gap)+' TVL shock would tie '+usd(rival.implied_value_usd)+' at fixed weekly growth. '+(Math.abs(gap)<5?'A small change can reverse this ordering.':'Hold the peer constant.')+'</p></article>'+
    '<article class="peers"><div class="row"><h2>Sector comparables</h2><small>Closest by TVL</small></div>'+
    (r.n?'<table><thead><tr><th>Protocol</th><th>TVL</th><th>Cap</th><th>Cap / TVL</th></tr></thead><tbody>'+near.slice(0,3).map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+usd(p.tvl_usd)+'</td><td>'+usd(p.mcap_usd)+'</td><td>'+mult(p.mcap_usd/p.tvl_usd)+'</td></tr>').join('')+'</tbody></table>':'<p>No priced sector peer. Global scale only.</p>')+'</article></div>'+
    '<div class="stack"><article class="farm"><div class="row"><h2>Farm plan · '+r.activity+'</h2><b class="up" id="progress"></b></div>'+
    '<div class="budgets"><span>'+icon('clock')+r.minutes+' min / 7 days</span><span>$'+r.capital+' paper principal</span><span>$'+r.fees+' fee cap</span></div>'+
    '<ol>'+r.farm_steps.map((s,i)=>{
      const [time,step]=s.split(' — ')
      return '<li><label><input type="checkbox" data-task="'+slug+':v2:'+i+'" '+(tasks.has(slug+':v2:'+i)?'checked':'')+'><span><b>'+time+'</b>'+esc(step)+'</span></label></li>'
    }).join('')+'</ol><p class="caveat">'+icon('info',18)+'<span>Simulation only. Limits are assumptions, not quotes. No confirmed campaign. The launch check is optional and adds 5 min.</span></p></article>'+
    '<article><div class="row"><h2>Break-even lab</h2><small>Hypothetical · one week</small></div>'+
    '<div class="inputs"><label>Time $/h<input id="hour" type="number" step="any" min="0" max="1000" value="15"></label><label>Carry %/yr<input id="rate" type="number" step="any" min="0" max="100" value="5"></label><label>Pool % of cap<input id="pool" type="number" step="any" min="0" max="100" value="5"></label></div>'+
    '<div id="net"></div><small>Fee ceiling + time + carry. Principal assumed returned. Pro rata by paper size / TVL, no dilution or slippage. No reward guaranteed.</small></article>'+
    '<article class="networks"><h2>Reported networks</h2><p>'+chains+'</p><small>Verify the route separately. TVL by network is unavailable.</small></article></div></div>'
  const stress=$('#stress')
  function lab(){
    const val=id=>+$(id).value
    if($('.inputs :invalid')||[...document.querySelectorAll('.inputs input')].some(x=>!x.value))return $('#net').textContent='Check inputs'
    const cost=r.fees+r.minutes/60*val('#hour')+r.capital*val('#rate')/5200
    const unit=value*(1+Number(stress.value)/100)**(beta-1)*r.capital/r.tvl_usd/100
    const net=unit*val('#pool')-cost
    $('#net').innerHTML='<div class="row"><b>Zero reward −'+usd(cost)+'</b>'+(unit?'<b>Break-even '+(cost/unit>100?'above 100':(cost/unit).toFixed(1))+'%</b><strong class="'+(net<0?'down':'up')+'">Net '+(net<0?'−':'')+usd(Math.abs(net))+'</strong>':'Research only')+'</div>'
  }
  $('.inputs').oninput=lab
  stress.oninput=()=>{
    lab()
    const n=Number(stress.value)
    $('#shock').textContent=(n>0?'+':'')+n+'%'
    const cap=value*(1+n/100)**beta
    $('#result').textContent=usd(cap)+' · #'+(1+rows.filter(p=>p!==r&&p.implied_value_usd>cap).length)
  }
  stress.oninput()
  progress()
}
function progress() {
  $('#progress').textContent=document.querySelectorAll('[data-task]:checked').length+' / '+document.querySelectorAll('[data-task]').length+' done'
}
function route() {
  const key=location.hash.slice(1)||'radar'
  $('#tip').hidden=true
  const detailRow=key.startsWith('p/')&&byId.get(key.slice(2))
  const current=detailRow?origin:key
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+current))
  savedCount()
  if(detailRow) detail(detailRow)
  else if(key==='universe') universe()
  else if(key==='model') model()
  else radar()
  window.scrollTo(0,current===origin&&!detailRow?scrollBack:0)
  if(!detailRow){origin=key;scrollBack=0}
}
function openRow(slug) {
  if(!location.hash.startsWith('#p/')) scrollBack=window.scrollY
  location.hash='p/'+slug
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button,a,[data-open],[data-dot]')
  if(!el) return
  const d=el.dataset
  if(d.save){
    toggle(saves,d.save,'saved')
    el.setAttribute('aria-pressed',String(saves.has(d.save)))
    savedCount()
    if(state.saved&&$('#grid')) refresh()
  } else if(el.id==='saved'){
    Object.assign(state,defaults,{saved:!state.saved})
    scrollBack=page=0
    if(location.hash==='#radar') {radar();scrollTo(0,0)}
    else location.hash='radar'
  } else if(d.clear){
    if(d.clear==='all') Object.assign(state,defaults)
    else state[d.clear]=defaults[d.clear]
    page=0
    radar()
  } else if(d.sort){
    dir=sort===d.sort?-dir:['name','category','rank','minutes'].includes(d.sort)?1:-1
    sort=d.sort
    page=0
    table()
  } else if(d.page){
    page+=Number(d.page)
    table()
    $('.panel').scrollIntoView()
  } else if(d.open||d.dot) openRow(d.open||d.dot)
  else if(el.hash?.startsWith('#p/')&&!location.hash.startsWith('#p/')) scrollBack=window.scrollY
})
document.addEventListener('change',e=>{
  if(e.target.dataset.task){toggle(tasks,e.target.dataset.task,'tasks');progress()}
})
document.addEventListener('pointermove',e=>{
  const tip=$('#tip'), r=byId.get(e.target.dataset.dot)
  tip.hidden=!r
  if(!r)return
  tip.innerHTML='<b>#'+r.rank+' '+esc(r.name)+'</b><br>'+usd(r.implied_value_usd)+' implied · '+move(r.change_7d)+'<br>'+usd(r.tvl_usd)+' locked'
  tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,e.clientX+15)+'px'
  tip.style.top=Math.max(6,e.clientY-tip.offsetHeight-8)+'px'
})
window.onhashchange=route
window.onresize=()=>{if($('#map')) drawMap(displayed)}
route()
