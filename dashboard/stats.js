// Stable ordering, no ambient randomness. Prices are conditional on issuance.
(() => {
  const {log,exp,abs,max,min}=Math
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
  const q=(a,f)=>a.slice().sort((x,y)=>x-y)[Math.floor(f*(a.length-1))]
  const limit=(x,b)=>min(b,max(-b,x))
  const byDate=(a,b)=>a.listed_at<b.listed_at?-1:a.listed_at>b.listed_at?1:0
  const hash=s=>[...s].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,17)
  function features(p,date){
    const days=p.listed_at?(Date.parse(date)-Date.parse(p.listed_at))/86400000:null
    return {...p,days, y:log(p.mcap_usd/1e6), x:[1,log(p.tvl_usd/1e8),
      log(p.chains.length),limit((p.change_7d||0)/20,2),days==null?0:log((days+90)/455)]}
  }
  // Penalized Huber regression via weighted coordinate descent.
  // Update the sparse sector intercepts together, shrinking small groups harder.
  function train(a,d=5,sector=true,robust=true){
    const b=[avg(a.map(p=>p.y)),.5,0,0,0], c=new Map()
    const predict=p=>b.reduce((v,k,j)=>v+k*p.x[j],c.get(p.category)||0)
    for(let t=0;t<24;t++){
      const w=a.map(p=>robust?min(1,1/max(.001,abs(p.y-predict(p)))):1)
      for(let j=0;j<d;j++){
        let u=0,v=[0,1,10,32,18][j]
        a.forEach((p,i)=>{
          const x=p.x[j]
          u+=w[i]*x*(p.y-predict(p)+b[j]*x)
          v+=w[i]*x*x
        })
        b[j]=j===1?max(.05,min(1,u/v)):u/v
      }
      if(sector){
        const g=new Map()
        a.forEach((p,i)=>{
          const k=p.category,[u,v]=g.get(k)||[0,6]
          g.set(k,[u+w[i]*(p.y-predict(p)+(c.get(k)||0)),v+w[i]])
        })
        for(const [k,[u,v]] of g)c.set(k,u/v)
      }
    }
    return {predict,b,c}
  }

  // A nowcast of persistent scale. Discount reversals by averaging today's
  // log TVL with last week's. Newer series give the prior week more weight.
  function smooth(p){
    const lag=.20+.30*180/((p.days??180)+180)
    return -lag*log(1+limit(p.change_7d||0,50)/100)
  }
  function production(a){
    const m=train(a.map(p=>({...p,x:[1,p.x[1]+smooth(p),0,0,0]})),2,false,false)
    return {...m,predict:p=>m.b[0]+m.b[1]*(p.x[1]+smooth(p))}
  }
  // Out-of-fold record similarity, NOT a future launch probability.
  function recordScore(all){
    const tests=[]
    for(let k=0;k<5;k++){
      const train=all.filter(p=>p.fold!==k)
      const prior=avg(train.map(p=>p.label))
      for(const p of all.filter(p=>p.fold===k)){
        const neighbors=train.map(r=>[r, (r.category===p.category?0:2)+
          ((r.x[1]-p.x[1])/2)**2+((r.x[2]-p.x[2])/2)**2+
          ((r.x[3]-p.x[3])/2)**2+(r.x[4]-p.x[4])**2+Number((r.days===null)!==(p.days===null))])
        neighbors.sort((x,y)=>x[1]-y[1])
        const sample=neighbors.slice(0,25)
        p.matches=sample.filter(([r])=>r.label).length
        p.score=p.matches/25
        tests.push([(p.score-p.label)**2,(prior-p.label)**2])
      }
    }
    const yes=all.filter(p=>p.label),no=all.filter(p=>!p.label)
    return {auc:avg(yes.map(p=>avg(no.map(r=>p.score===r.score?.5:+(p.score>r.score))))),
      brier:avg(tests.map(t=>t[0])),nullBrier:avg(tests.map(t=>t[1])),n:all.length}
  }
  function audit(peers,date,v1){
    const dated=peers.filter(p=>p.listed_at).sort(byDate)
    const cut=dated[Math.floor(dated.length*2/3)].listed_at
    const past=dated.filter(p=>p.listed_at<cut), recent=dated.filter(p=>p.listed_at>=cut)
    const names=['Flat cap / TVL','Vector V1','Ridge · raw TVL','Huber · scale','+ networks','+ sector','+ flow & age','Ridge · full','Ridge · no sector','Ridge · age + flow','Vector V2']
    const run=(a,test)=>{
      const anchor=v1.median(a.map(p=>p.mcap_usd/p.tvl_usd)),old=v1.fit(a)
      const models=[train(a,2,false,false),train(a,2,false),train(a,3,false),train(a,3),train(a),train(a,5,true,false),train(a,5,false,false),train(a.map(p=>({...p,x:p.x.map((x,j)=>j===2?0:x)})),5,false,false)]
      models.push(production(a))
      return test.map(p=>[log(anchor*p.tvl_usd/1e6),log(v1.estimate(p,old,date).implied_value_usd/1e6),
        ...models.map(m=>m.predict(p))].map(z=>p.y-z))
    }
    const errors=peers.flatMap(p=>run(peers.filter(t=>t!==p),[p]))
    const forward=run(past,recent)
    const stats=names.map((name,j)=>{
      const e=errors.map(row=>abs(row[j]))
      return {name,miss:exp(v1.median(e)),mean:avg(e),hits:e.filter(x=>x<=log(2)).length,
        forward:exp(v1.median(forward.map(row=>abs(row[j]))))}
    })
    const width=q(past.map(p=>abs(p.y-production(past.filter(r=>r!==p)).predict(p))),.8)
    const covered=forward.filter(e=>abs(e.at(-1))<=width).length
    return {stats,errors,cut,past:past.length,recent:recent.length,width,covered}
  }
  globalThis.quantify=(groups,date,v1)=>{
    const data=groups.map(p=>({...features(p,date),label:+(p.group==='Token record'),fold:hash(p.slug)%5}))
    const record=recordScore(data)
    const peers=data.filter(p=>p.mcap_usd>0), test=globalThis.validation||audit(peers,date,v1)
    const rows=data.filter(p=>['Watchlist','Discovery','Review'].includes(p.group))
    const model=production(peers)
    const order=(a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)
    const value=(m,p)=>Math.round(exp(m.predict(p))*1e6)
    let seed=20261114
    const draw=()=>peers[Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*peers.length)]
    const ranks=new Map(rows.map(r=>[r.slug,[]]))
    for(let i=0;i<160;i++){
      const a=peers.map(draw)
      const refit=[production, t=>train(t,3,false), t=>train(t,3), t=>train(t)][i%4](a)
      rows.map(p=>[p.slug,value(refit,p)]).sort(order).forEach(([s],j)=>ranks.get(s).push(j+1))
    }
    for(const r of rows){
      const a=ranks.get(r.slug)
      r.low=q(a,.1);r.high=q(a,.9);r.top=a.filter(x=>x<=10).length
      r.implied_value_usd=value(model,r)
      r.n=peers.filter(p=>p.category===r.category).length
      r.lag=.20+.30*180/((r.days??180)+180)
      r.smoothTVL=Math.round(r.tvl_usd*exp(smooth(r)))
      r.rawCap=Math.round(exp(model.b[0]+model.b[1]*r.x[1])*1e6)
      delete r.x;delete r.y;delete r.fold;delete r.label
    }
    return {rows,model,record,test}
  }
})()
