// Restricted browser profiles may deny persistent storage. Keep controls usable in memory.
function preferences206(){
 const memory=new Map()
 let persistent=true
 function access(op,key,value){
  if(persistent)try{
   const storage=window.localStorage
   if(op==='getItem')return storage.getItem(key)
   if(op==='setItem')storage.setItem(key,value)
   else storage.removeItem(key)
  }catch{persistent=false}
  if(op==='getItem')return memory.get(key)??null
  if(op==='setItem')memory.set(key,String(value))
  else memory.delete(key)
 }
 return {getItem:k=>access('getItem',k),setItem:(k,v)=>access('setItem',k,v),removeItem:k=>access('removeItem',k)}
}
const prefs206=preferences206()
const $=id=>document.getElementById(id), nodes=s=>[...document.querySelectorAll(s)]
const clock=t=>new Date(t*1000).toLocaleTimeString('en-GB'),mint='#78dcb0',blue='#ff925b'
let data,tab=0,page=0,alerts=false,seen=null,timer,request=0
const span=()=>tab>=3&&tab<=6?600:+$('range').value
function row(parent,values){
 const r=document.createElement('div');r.className='row'
 for(const v of values){const s=document.createElement('span');s.textContent=v;r.append(s)}
 parent.append(r);return r
}
function graph(c,list,series,axes=false,maximum=0,duration=span(),maxGap=0){
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,window.devicePixelRatio||1)
 if(!w)return
 const cw=Math.round(w*d),ch=Math.round(h*d)
 if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
 const ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 const left=axes?52:0,base=h-(axes?24:2),top=axes?10:2,end=data.last[0]
 const peak=maximum||Math.max(1,...series.flatMap(([i])=>list.map(r=>r[i])))
 const x=t=>left+(w-left-2)*(1+(t-end)/duration),y=n=>base-(base-top)*n/peak
 if(axes){
  ctx.font='11px Segoe UI'
  for(let i=0;i<=4;i++){
   const level=i*peak/4;ctx.fillStyle=document.body.dataset.theme==='light'?'#dddeda':'#333439';ctx.fillRect(left,y(level),w-left,1)
   ctx.fillStyle=document.body.dataset.theme==='light'?'#465868':'#adb5c0';ctx.fillText(level>=1000?(level/1000).toFixed(1)+'k':level.toFixed(1),0,y(level)+4)
  }
  const steps=w<420?2:4
  for(let i=0;i<=steps;i++){const t=end-duration*(1-i/steps);ctx.fillText(clock(t),Math.min(w-45,x(t)-12),h-3)}
 }
 for(const [i,color] of series){
  const fill=ctx.createLinearGradient(0,0,0,base);fill.addColorStop(0,color+'45');fill.addColorStop(1,color+'02')
  let previous,first
  function finish(){
   if(!previous)return
   ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.stroke()
   ctx.lineTo(x(previous),base);ctx.lineTo(x(first),base);ctx.closePath();ctx.fillStyle=fill;ctx.fill()
  }
  for(const r of list){
   if(!previous||r[0]-previous>(maxGap||Math.max(7,duration/(c.id==="decisions"?30:350)))){finish();ctx.beginPath();first=r[0]}
   ctx.lineTo(x(r[0]),y(r[i]));previous=r[0]
  }
  finish()
 }
}
function overview(){
 ;['nApps15','nPeers15','nTCP15','nReview15'].forEach((id,i)=>{
  const v=String(i===3?data.extra.reviews:(data.extra.sockets?.[i]??'—'))
  if($(id).textContent!==v){
   $(id).textContent=v
   if(!reduced.matches)$(id).animate([{opacity:.35,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:260})
  }
 })
 $('nReview15').title='Retained model alerts in the selected window'
 const r=data.last
 if(!$('cards').children.length){
  for(const name of ['↓ Download','↑ Upload','CPU usage','Memory',data.drive+' disk used']){
   const card=document.createElement('article');card.innerHTML='<small></small><strong></strong><canvas></canvas>'
   card.firstChild.textContent=name;$('cards').append(card)
  }
 }
 nodes('#cards article').forEach((card,i)=>{
  const v=r[i+1]
  card.children[1].innerHTML=v.toFixed(i<2?2:1)+' <small>'+(i<2?'KiB/s':'%')+'</small>'
  graph(card.lastChild,data.samples,[[i+1,[mint,blue,'#6fcfff','#cf9aff','#f6b673'][i]]],false,i>=2?100:0)
 })
 animatePlot20()
 $('peak').textContent='Peak ↓ '+Math.max(0,...data.samples.map(s=>s[1])).toFixed(1)+' KiB/s'
 $('score').textContent=r[6]===null?data.learning+' / 60':r[6].toFixed(3)
 $('bar').style.width=(r[6]??data.learning/60)*100+'%'
 $('bar').style.background=r[6]>=.65?'#ffb668':mint
 $('explain').textContent=r[6]===null?'Learning the baseline from live traffic, CPU and memory.':(r[6]>=.65?'Above threshold. ':'Below threshold. ')+(data.stats[1]||0)+' of '+data.stats[0]+' scored samples reached the threshold in this window.'
}
$('plot').onmousemove=e=>{
 if(!data?.samples.length)return
 const t=data.last[0]-span()*(1-(e.offsetX-52)/(e.target.clientWidth-54))
 const r=data.samples.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a)
 $('point').textContent=Math.abs(r[0]-t)>Math.max(5,span()/450)?'No sample':clock(r[0])+' ↓ '+r[1].toFixed(1)+' ↑ '+r[2].toFixed(1)+' KiB/s'
}
$('plot').onmouseleave=()=>$('point').textContent='Hover to inspect'
async function decide(e,record){
 const [id,t]=record
 try{
  const response=await fetch('/decision',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,t,decision:e.target.value||null})})
  if(!response.ok)throw Error(response.status===403?'Operator session required.':'Could not save. Refresh and try again.')
  $('feedback').textContent='Saved locally at '+clock(Date.now()/1000)
 }catch(err){$('feedback').textContent=err.message}
 e.target.blur();tick()
}
function ledger(){
 if($('log').contains(document.activeElement))return
 const k=$('kind').value,query=$('search').value.toLowerCase()
 const list=data.events.filter(r=>(k==='All events'||r[2]===k||(k==='Open'&&!r[5]))&&r.slice(2).join(' ').toLowerCase().includes(query))
 const size=tab?12:4
 page=Math.min(page,Math.max(0,Math.ceil(list.length/size)-1))
 $('log').replaceChildren()
 $('count').textContent=(tab?'Event history':'Recent events')+' · '+list.length
 for(const event of list.slice(page*size,page*size+size)){
  const [,t,kind,msg,src,state]=event
  const r=row($('log'),[clock(t)+' · '+src,kind,msg,state||'Open'])
  if(kind==='Allowed')r.children[1].style.color=mint
  if(tab&&data.role==='Operator'){
   const s=document.createElement('select');s.setAttribute('aria-label','Decision '+clock(t))
   for(const v of ['','Acknowledged','Expected','Investigate'])s.add(new Option(v||'Open',v,false,(state||'')===v))
   s.onchange=e=>decide(e,event);const tools=document.createElement('div'),create=document.createElement('button')
   create.textContent='New incident';create.onclick=()=>edit(event)
   tools.append(s,create);r.lastChild.replaceWith(tools)
  }
 }
 $('page').textContent=list.length?'Page '+(page+1)+' of '+Math.ceil(list.length/size):'No matching events in this window.'
 $('prev').disabled=!page;$('next').disabled=(page+1)*size>=list.length
}
function sources(){
 $('adapters').replaceChildren();$('feeds').replaceChildren()
 for(const [name,up,speed,rx,tx] of data.interfaces)row($('adapters'),[name,up?'Up':'Down','↓ '+rx+' MiB　↑ '+tx+' MiB',speed>0?speed+' Mbps':'—'])
 for(const [name,value] of [...Object.entries(data.status),...data.devices])row($('feeds'),[name,'',value,''])
 const events=data.events.filter(r=>r[4]==='Firewall'),allowed=events.filter(r=>r[2]==='Allowed').length
 $('fire').textContent=events.length?allowed+' allowed (green) · '+(events.length-allowed)+' blocked (orange) · 60 time buckets':'No firewall records in this window. Collector: '+data.status.Firewall
 $('decisions').hidden=!events.length
 const end=data.last[0],bins=Array.from({length:61},(_,i)=>[end-span()+i*span()/60,0,0])
 for(const r of events)bins[Math.max(0,Math.min(60,60-Math.floor((end-r[1])*60/span())))][r[2]==='Allowed'?1:2]++
 graph($('decisions'),bins,[[1,mint],[2,'#ffb668']],true)
}
const views=['overview','events','sources','firewall','incidents','apps','topology','analysis','timeline','resources','evaluation','trends','database','validation','reports']
function render(){
 if(!data?.last||data.view!==views[tab])return
 $('host').textContent=data.host+(location.port==='8770'?'  /  V20 PREVIEW':'  /  LOCAL HOST')
 $('stamp').textContent='Updated '+clock(data.last[0])+' · '+(span()>1800?'Bucket averages':'2 s sampling')
 $('repair20').hidden=!['Cannot read log','Read permission required'].includes(data.status?.Firewall)
 const signal=$('signal20'),state=data.signal20
 signal.hidden=tab!==0||!state?.total
 if(!signal.hidden){
  const title=state.priority?'Priority review':state.active?'Repeated anomaly':state.hits?'Isolated spike':'No recent spikes'
  const changed=signal.firstChild.textContent!==title
  signal.firstChild.textContent=title
  signal.classList.toggle('repeat',state.active)
  signal.children[1].textContent=state.hits+' of '+state.total+' recent scores ≥ 0.65'+(state.priority?' · At least two ≥ 0.70':'')
  signal.lastChild.onclick=()=>switchTo(8)
  if(changed&&!reduced.matches)signal.animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:360,easing:'cubic-bezier(.2,.8,.2,1)'})
 }
 $('role').textContent=data.role+' session'
 $('exit').textContent=data.role+' · Sign out'
 if($('inspector').open)describeIP()
 notices10()
 if(tab===14)return reports13()
 if(tab>=11)return render12()
 if(tab===10)return evaluation10()
 if(tab===0||tab===9)health9()
 if(tab===8)return drawTrail()
 if(tab===9)return drawUsage()
 if(tab===7)return breakdown()
 if(tab===5){appHistory20();return applications()}
 if(tab===6)return topology()
 if(tab===4)return tickets()
 if(tab===3){
  if(frozen&&!scene)setupFlow(pausedAt)
  return traffic()
 }
 if(tab===0)explain()
 if(tab===0){overview();scores18();mix20()}
 if(tab===2)sources();else ledger()
}
function switchTo(i){
 if(i!==0)stop202()
 if(tab===3&&i!==3&&frozen)resume()
 if(tab===6&&i!==6){stopPlay();if($('topology').classList.contains('tracing'))leave14()}
 $('view202').value=String(i)
 $('menu202').setAttribute('aria-expanded','false')
 tab=i;page=0
 $('reports13').hidden=i!==14
 $('v12').hidden=i<11||i===14
 $('trends12').hidden=i!==11
 $('db12').hidden=i!==12
 $('validate12').hidden=i!==13
 $('evaluation').hidden=i!==10
 $('save').hidden=i>2&&i!==7
 $('queue').hidden=i!==0
 $('trailView').hidden=i!==8
 $('resources').hidden=i!==9
 held=null;$('hold').textContent='Pause updates'
 $('breakdown').hidden=i!==7
 if(i===6)loadHistory()
 $('apps').hidden=i!==5
 $('topology').hidden=i!==6
 $('tickets').hidden=i!==4
 $('insights').hidden=i!==0
 $('range').parentElement.hidden=(i>=4&&i<=6)||i===9||i>=11
 $('traffic').hidden=i!==3
 document.querySelector('main > section').hidden=i===3
 nodes('nav button').forEach((b,n)=>{b.classList.toggle('active',i===n);b.setAttribute('aria-current',i===n?'page':'false')})
 $('save').disabled=true
 document.querySelector('main > section h1').textContent=['Network overview','Event investigation','Data sources','Firewall','Incidents','Applications','Network topology','Traffic analysis','Investigation timeline','Service resources','AI evaluation','Traffic trends','Database management','Model validation','Activity reports'][i]
 $('overview').hidden=i!==0;$('ledger').hidden=i>=2;$('sources').hidden=i!==2;$('operations').hidden=i!==1
 render();tick();if(data)appear(document.querySelector("main"))
}
nodes('nav button').forEach((b,i)=>b.onclick=()=>switchTo(i))
$('review').onclick=()=>{$('kind').value='Review';$('search').value='';switchTo(1)}
$('search').oninput=$('kind').onchange=()=>{page=0;if(data)ledger()}
$('prev').onclick=()=>{page--;ledger()};$('next').onclick=()=>{page++;ledger()}
$('notify').onclick=async()=>{
 if(!('Notification' in window)||(!alerts&&await Notification.requestPermission()!=='granted')){$('feedback').textContent='Desktop notifications unavailable in this browser.';return}
 alerts=!alerts;$('notify').textContent='Desktop alerts '+(alerts?'on':'off')
}
$('save').onclick=()=>{
 if(!data)return
 const a=document.createElement('a')
 const lines=tab===7?['category,label,records',...['protocols','directions','ports','peers','blocked'].flatMap(k=>data.traffic[k].map(([v,n])=>[k,'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"',n].join(',')))]:['unix,rx_KiBs,tx_KiBs,cpu_pct,ram_pct,disk_pct,max_score',...data.samples]
 a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}))
 a.download=(tab===7?'traffic-':'labcurrent-')+span()+'s.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const timing205=[]
let retries205=0,offline205=false
function p95205(values){
 const sorted=[...values].sort((a,b)=>a-b)
 return sorted[Math.ceil(sorted.length*.95)-1]
}
function update205(network,ui){
 timing205.push([network,ui])
 if(timing205.length>60)timing205.shift()
 if(tab!==9)return
 $('samples205').textContent=timing205.length+' / 60 recent updates'
 $('net205').textContent=p95205(timing205.map(r=>r[0])).toFixed(1)+' ms'
 $('paint205').textContent=p95205(timing205.map(r=>r[1])).toFixed(1)+' ms'
 $('retries205').textContent=String(retries205)
 $('mode205').textContent=(reduced.matches?'Reduced motion':eco203()?'Battery saver':'Standard motion')+' · '+(eco203()?4:2)+' s display refresh · '+(data.last?'Latest sample '+clock(data.last[0]):'Collecting')
}
let failures205=0,flight205,signing206=false
function recover205(kind){
 const box=$('link205')
 box.hidden=!kind
 $('retry205').hidden=!kind
 if(!kind){failures205=0;return}
 $('linkText205').textContent=kind==='render'?'Display interrupted. Retry or reload the dashboard.':
   'Monitor unavailable. '+(data?'Showing last received data. ':'')+'Retrying automatically.'
 $('live').classList.remove('fresh')
 $('live').textContent=kind==='render'?'○ Display error':'○ Disconnected'
}
$('retry205').onclick=()=>tick()
function notify211(newest){
 if(alerts&&seen&&newest&&newest>seen){
  try{new Notification('LabCurrent',{body:'An unusual sample needs review.'})}
  catch{alerts=false;$('notify').textContent='Desktop alerts unavailable'}
 }
 if(newest)seen=Math.max(seen||0,newest)
}
async function tick(){
 const background=!!(document.hidden&&data&&!signing206)
 if(background&&!alerts){clearTimeout(timer);return}
 clearTimeout(timer);const id=++request
 flight205?.abort()
 const controller=flight205=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),8000)
 const started205=performance.now()
 let phase='network'
 try{
  const res=await fetch(background?'/data?view=heartbeat':'/data?span='+span()+'&view='+views[tab]+($('inspector').open?'&inspect=1':''),{signal:controller.signal})
  if(id!==request)return
  if(res.status===401){
   recover205(null)
   if(data){location.reload();return}
   visible(false)
   if(signing206)$('error').textContent='Key accepted, but this tab did not retain the session. Allow local cookies and retry.'
   signing206=false
   return
  }
  if(!res.ok)throw Error('Unavailable')
  const next=await res.json();if(id!==request)return
  if(background){
   if(!document.hidden){wake208();return}
   notify211(next.review)
   timer=setTimeout(tick,5000)
   return
  }
  const got205=performance.now()
  if(offline205){retries205++;offline205=false}
  signing206=false
  phase='render'
  visible(true)
  data=next
  $('save').disabled=false
  $('live').textContent=!data.last?'Starting':Date.now()/1000-data.last[0]<8?(eco203()?'● Live · 4 s':'● Live · 2 s'):'○ Stale'
  $('live').classList.toggle('fresh',$('live').textContent.startsWith('●'))
  document.body.classList.toggle('eco203',eco203())
  $('budget203').textContent=eco203()?'Saver · 15 fps limit · 4 s display':'Standard · 30 fps limit · 2 s display'
  if(!document.hidden){render();update205(got205-started205,performance.now()-got205)}
  recover205(null)
  if(!document.hidden)ready207('dashboard-ready')

  notify211(data.review)
  seen=Math.max(seen||0,data.last?.[0]||0)
 }catch(e){
  if(id!==request)return
  if(phase==='network')offline205=true
  failures205=Math.min(4,failures205+1)
  recover205(phase)
  if(phase==='render')console.error(e)
 }finally{
  clearTimeout(timeout)
  if(id===request)flight205=null
 }
 if(id===request)timer=setTimeout(tick,document.hidden?(alerts?5000:30000):failures205?1000*2**failures205:eco203()?4000:2000)
}
let wakeTimer208,wall208=Date.now()
function wake208(){
 clearTimeout(wakeTimer208)
 wakeTimer208=setTimeout(()=>{
  wall208=Date.now()
  if(!data&&!failures205)return
  stop207();stop202();stopPlay()
  if(replayEnd)resume()
  if(!frozen){paths=[];scene=null}
  lastMap='';old20=null
  if(!document.hidden)tick()
 },180)
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){wake208();return}
 if(!data||signing206)return
 clearTimeout(timer);request++;flight205?.abort()
 if(alerts)timer=setTimeout(tick,5000)
})
window.addEventListener('pageshow',e=>{if(e.persisted)wake208()})
window.addEventListener('online',wake208)
window.chrome?.webview?.addEventListener('message',e=>{if(e.data==='resume')wake208()})
setInterval(()=>{
 const now=Date.now(),gap=now-wall208
 wall208=now
 if(!document.hidden&&(gap>15000||gap<0))wake208()
},5000)
window.onresize=render;$('range').onchange=()=>{page=0;tick()};window.addEventListener("load",()=>switchTo(0))

async function post(path,body){
 const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)throw Error(String(res.status))
 return res.json()
}
function visible(on){
 const entering=on?document.querySelector('main').hidden:$('login').hidden
 $('login').hidden=on
 document.querySelector('main').hidden=!on
 document.querySelector('body > header').hidden=!on
 if(entering){if(on)appear(document.querySelector('main'));else splash()}
 if(!on){$('center').close();$('desk').close();$('editor').close();data=null;paths=[];packets=[];lastId=0;frozen=false}
}
$('login').onsubmit=async e=>{
 e.preventDefault()
 $('enter').disabled=true
 $('enter').firstChild.textContent='Signing in '
 try{
  await post('/login',{key:$('secret').value.trim()})
  $('secret').value='';$('secret').type='password';$('reveal').textContent='Show'
  $('error').textContent=''
  signing206=true
  await tick()
  $('enter').disabled=false;$('enter').firstChild.textContent='Sign in '
 }
 catch(err){$('secret').value='';$('secret').type='password';$('reveal').textContent='Show';$('error').textContent=err.message==='429'?'Too many attempts. Wait 30 seconds before trying again.':'Sign-in failed. Check your key and connection.'; $('enter').disabled=false;$('enter').firstChild.textContent='Sign in ';if(!reduced.matches)anime({targets:'.field',translateX:[-5,5,-3,3,0],duration:350,easing:'easeOutQuad'})}
}
$('exit').onclick=async()=>{await post('/logout',{});location.reload()}
let selected={}
function edit(record,ticket){
 selected=ticket?{case:ticket.id}:{id:record[0],t:record[1]}
 $('evidence').textContent=ticket?ticket.detail:record[3]
 $('severity').value=ticket?.severity||'Medium';$('state').value=ticket?.state||'Open'
 $('note').value='';$('failure').textContent='';$('editor').showModal()
}
$('cancel').onclick=()=>$('editor').close()
$('caseForm').onsubmit=async e=>{
 e.preventDefault()
 try{
  await post('/incident',{...selected,severity:$('severity').value,state:$('state').value,note:$('note').value})
  $('editor').close();switchTo(4)
 }catch{$('failure').textContent='Could not save. Check the session, event and note.'}
}
function tickets(){
 const parent=$('tickets')
 const key=JSON.stringify([data.incidents,data.extra.groups,data.extra.evidence])
 if(parent.dataset.version===key)return
 parent.dataset.version=key;parent.replaceChildren()
 if(!data.incidents.length)parent.textContent='No incidents yet. Operators can open a case from Events.'
 for(const [idx,[driver,events]] of (data.extra.groups||[]).entries()){
  const panel=make('article','')
  panel.append(make('h2',driver+' · '+events.length+' related alerts'),make('p','Same strongest score reduction, no more than five minutes apart. Verify before opening an incident.'))
  panel.append(evidence20(data.extra.evidence[idx]))
  for(const [id,t,v] of events){
   const b=make('button','#'+id+' · '+clock(t)+' · '+v.toFixed(3))
   b.onclick=()=>{switchTo(0);open18(t)}
   panel.append(b)
  }
  parent.append(panel)
 }
 for(const ticket of data.incidents){
  const box=document.createElement('article'),title=document.createElement('h2'),detail=document.createElement('p')
  title.textContent='#'+ticket.id+' · '+ticket.severity+' · '+ticket.state;detail.textContent=ticket.detail;box.append(title,detail)
  for(const [t,sev,state,note] of ticket.history)row(box,[new Date(t*1000).toLocaleString(),sev,note,state])
  const reportBtn=make('button','Incident report');reportBtn.onclick=()=>report(ticket);box.append(reportBtn)
  if(data.role==='Operator'){const b=document.createElement('button');b.textContent='Update incident' ;b.onclick=()=>edit(null,ticket);box.append(b)}
  parent.append(box)
 }
}
function explain(){
 const list=$('baseline'), summary=$('driver16')
 const key=JSON.stringify(data.analysis)
 if(summary.dataset.key===key)return
 summary.dataset.key=key;list.replaceChildren()
 const first=data.analysis[0]
 if(first){
  const triggered=data.analysis.filter(f=>f.limit!=null&&f.value>=f.limit)
  const best=[...data.analysis].sort((a,b)=>b.delta-a.delta)[0]
  summary.textContent='Isolation Forest '+first.raw.toFixed(3)+'  →  Final '+first.score.toFixed(3)+'  /  Review at 0.650'
  summary.append(make('p',triggered.length?'Threshold reached · '+triggered.map(f=>f.label+' ≥ '+f.limit).join(', '):'No threshold adjustment.'),
    make('strong',best.delta>0?'Largest decrease at baseline · '+best.label+' → '+best.alternative.toFixed(3):'No individual reset lowers the score.'))
 }else summary.textContent=''
 for(const f of [...data.analysis].sort((a,b)=>b.delta-a.delta)){
  row(list,[f.label,'Now '+f.value,'Median '+f.baseline,'Score change '+(-f.delta).toFixed(3)])
  const track=make('div','');track.className='impact16'
  const bar=make('i','');bar.className=f.delta<0?'raise16':'lower16'
  bar.style.width=Math.min(50,Math.abs(f.delta)*50)+'%';track.append(bar);list.append(track)
 }
 if(!data.analysis.length)list.textContent='Waiting for 60 baseline samples.'
}
const osMotion=matchMedia('(prefers-reduced-motion: reduce)')
const reduced={get matches(){return osMotion.matches||prefs206.getItem('lc20.motion')==='off'},addEventListener:(...args)=>osMotion.addEventListener(...args)}
function appear(target){
 if(reduced.matches)return
 if(!target)return
 target.getAnimations().filter(a=>a.id==='lc-page').forEach(a=>a.cancel())
 target.animate([{opacity:.52,translate:'0 7px'},{opacity:1,translate:'0 0'}],{id:'lc-page',duration:320,easing:'cubic-bezier(.2,.75,.2,1)'})
}
$('reveal').onclick=()=>{
 const hide=$('secret').type==='text'
 $('secret').type=hide?'password':'text'
 $('reveal').textContent=hide?'Show':'Hide'
}
function splash(){
 if(!reduced.matches)nodes('.access>*').forEach((el,i)=>el.animate([{translate:'0 12px',opacity:0},{translate:'0 0',opacity:1}],{duration:480,delay:i*45,fill:'backwards',easing:'cubic-bezier(.215,.61,.355,1)'}))
 const c=$('ribbon'),ctx=c.getContext('2d')
 let last=-100
 function draw(ms){
  if($('login').hidden)return
  if(!reduced.matches)requestAnimationFrame(draw)
  if(document.hidden&&!reduced.matches)return
  if(ms-last<48)return
  last=ms
  const w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio,1.6)
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
  const t=ms*.00048
  for(let i=0;i<64;i++){
   const f=i/63
   ctx.beginPath()
   for(let x=0;x<=w+5;x+=5){
    const u=x/w
    const y=h*(.57-.18*u+.16*Math.sin(6*u+f*2.7+.4*Math.sin(t))+.075*Math.cos(10*u-3*f+t*.7)+.23*f)
    ctx.lineTo(x,y)
   }
   ctx.strokeStyle='hsla('+(8+f*30)+',100%,'+(55+23*f)+'%,'+(.24+.66*Math.pow(Math.cos(f*5+t),4))+')'
   ctx.lineWidth=1.3;ctx.stroke()
  }
 }
 draw(0)
 ready207('login-ready')
}
let held=null,minute204=null
$('hold').onclick=()=>{
 held=held?null:data.trail
 $('hold').textContent=held?'Resume live':'Pause updates'
 drawTrail()
}
$('needle').oninput=$('channel').onchange=drawTrail
function drawTrail(){
 const term=$('needle').value.trim().toLowerCase(),source=$('channel').value
 const matches204=(held||data.trail||[]).filter(r=>(!source||source===r[1])&&r.join(' ').toLowerCase().includes(term))
 const counts=new Map()
 for(const [t] of matches204){
  const key=t-t%60
  counts.set(key,(counts.get(key)||0)+1)
 }
 if(!counts.has(minute204))minute204=null
 const rows=minute204===null?matches204:matches204.filter(([t])=>t>=minute204&&t<minute204+60)
 const strip=$('bins204')
 const selected=[...counts].slice(0,10)
 if(minute204!==null&&!selected.some(([t])=>t===minute204))selected.push([minute204,counts.get(minute204)])
 const sig=JSON.stringify([selected,minute204,matches204.length])
 if(strip.dataset.sig!==sig){
  strip.dataset.sig=sig
  const max=Math.max(1,...counts.values())
  strip.replaceChildren(...[[null,matches204.length],...selected].map(([t,n])=>{
   const b=make('button',t===null?'All':new Date(t*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))
   b.append(make('strong',String(n)))
   b.style.setProperty('--part',(t===null?1:n/max)*100+'%')
   b.setAttribute('aria-pressed',String(t===minute204))
   b.onclick=()=>{minute204=t;drawTrail();$('rail').scrollTop=0}
   return b
  }))
 }
 if($('desk').open)return
 $('total').textContent=(held?'Paused':'Live')+'   /   '+rows.length+' matching entries'
 const rail=$('rail'),old=rail.firstElementChild?.textContent
 const focused=rail.contains(document.activeElement)?document.activeElement.textContent:null
 const signature=JSON.stringify(rows)
 if(rail._rows204===signature)return
 rail._rows204=signature
 rail.replaceChildren(...rows.map(([t,k,title,body,ident])=>{
  const line=document.createElement('div')
  line.className='trace '+k;line.dataset.event=title
  for(const value of [new Date(t*1000).toLocaleString(),k,title,body]){
   const part=document.createElement('span');part.textContent=value;line.append(part)
  }
  const open=()=>inspect9(t,body,ident,data.alerts?.find(a=>a[0]===ident&&a[1]===t))
  line.tabIndex=0;line.setAttribute('role','button');line.onclick=open
  line.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}}
  return line
 }))
 if(focused)[...rail.children].find(e=>e.textContent===focused)?.focus({preventScroll:true})
 if(!rows.length)rail.textContent='No matching evidence. Try a wider time window or clear the filter.'
 else if(old!==rail.firstElementChild.textContent)rail.firstElementChild.classList.add('fresh')
}
function drawUsage(){
 study19(data.extra.study)
 const rec=data.recovery208||{},study=data.extra.study
 $('gap208').textContent=rec.resumed?'Last sampling interruption · '+rec.last_gap+' s · '+clock(rec.resumed)+' · '+(data.learning<60?'Rebuilding baseline':'Sampling resumed'):'No long sampling interruptions since collector start.'
 $('rotation208').textContent='Firewall · '+data.status.Firewall+' · '+(rec.rotations||0)+' rotations this session'+(rec.restored?' · Readable again at '+clock(rec.restored):'')
 $('window208').textContent=study?'Study coverage · '+(100*study.checks/Math.max(1,study.expected)).toFixed(1)+'% of expected checks · '+Math.round(study.missing_seconds/60)+' minutes without observation. Gaps remain excluded.':'No active study in this installation.'
 const list=data.usage
 if(!list.length){$('usageTime').textContent='Waiting for the first service reading…';return}
 const last=list.at(-1)
 $('usageTime').textContent=clock(last[0])+'   /   '+list.length+' samples · Charts use independent scales from zero to the displayed peak.'
 const grid=$('gauges')
 ;['CPU · host share','Resident memory','Service threads','Database on disk'].forEach((label,i)=>{
 let card=grid.children[i]
 if(!card){
 card=document.createElement('article')
 card.innerHTML='<h2></h2><strong></strong><svg viewBox="0 0 400 68" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2"/></svg><small></small>'
 grid.append(card)
 }
 const values=list.map(r=>r[i+1]),peak=Math.max(...values),unit=['%',' MiB','',' MiB'][i]
 card.querySelector('h2').textContent=label
 card.querySelector('strong').textContent=last[i+1]+unit
 card.querySelector('small').textContent='Peak   '+peak+unit
 card.querySelector('polyline').setAttribute('points',values.map((v,j)=>[400*j/Math.max(1,list.length-1),65-v*61/(peak||1)].join(',')).join(' '))
 })
}
let focus9,queueKey=''
$('openHealth').onclick=()=>switchTo(9)
$('openTrail').onclick=()=>switchTo(8)
$('done').onclick=()=>$('desk').close()
function health9(){
 const checks=Object.entries(data.health),issues=checks.filter(([,s])=>!/^(Current|Listening|Available)/.test(s))
 if(tab===9){
 $('times11').replaceChildren(...(data.profile||[]).map(row=>{
 const tr=document.createElement('tr')
 row.forEach(v=>tr.append(item10('td',v)))
 return tr
 }))
 $('checks').replaceChildren(...checks.map(([name,value])=>{
 const box=document.createElement('div'),v=document.createElement('strong')
 box.textContent=name;v.textContent=value;box.append(v)
 box.classList.toggle('warn',issues.some(([k])=>k===name))
 return box
 }))
 $('advice').textContent=issues.length?'Check '+issues.map(([k])=>k).join(', ')+'. Verify source access, storage and collector status. Bandwidth is optional.':'All checks passed at the latest refresh.'
 return
 }
 $('summary9').textContent=issues.length?issues.length+(issues.length===1?' check to review · ':' checks to review · ')+issues.map(([k])=>k).join(', '):'All system checks passed'
 $('labels').textContent=['Expected','Suspicious','Unsure'].map(k=>k+' '+(data.counts[k]||0)).join('  /  ')
 const key=JSON.stringify(data.alerts)
 if(key===queueKey)return
 queueKey=key
 $('alerts').replaceChildren(...data.alerts.map(a=>{
 const b=document.createElement('button')
 b.textContent=new Date(a[1]*1000).toLocaleString()+'   ·   '+a[2]+'   /   '+(a[3]||'Unreviewed')+' →'
 b.onclick=()=>inspect9(a[1],a[2],a[0],a)
 return b
 }))
 if(!data.alerts.length)$('alerts').textContent='No model alerts retained yet.'
}
function evidence9(id,lines){
 const el=$(id)
 el.replaceChildren(...lines.map(line=>{const p=document.createElement('p');p.textContent=line;return p}))
 if(!lines.length)el.textContent='No retained observations in this interval.'
}
async function inspect9(t,body,id,alert){
 stop207();$('play207').hidden=true
 const current=focus9={id,t}
 $('focus9').textContent=new Date(t*1000).toLocaleString()+' · '+body
 $('annotation').hidden=!alert||data.role!=='Operator'
 $('escalate').hidden=!id||data.role!=='Operator'
 $('verdict').value=alert?.[3]||'Unsure'
 $('reason').value=alert?.[4]||''
 $('saved9').textContent=alert?.[3]?'Saved verdict · '+alert[3]+' '+(alert[4]||''):''
 $('links10').replaceChildren();$('app10').replaceChildren();$('relation').textContent='';$('edge10').textContent=''
 $('nearby').textContent='Loading nearby evidence…'
 $('peers9').textContent='';$('peerTitle').textContent='Socket snapshot'
 $('role204').textContent=data.role!=='Operator'?'Viewer session · Sign in as an operator to record a decision.':alert?'Record a verdict for this model alert.':id?'This event can be escalated to an incident.':'No review action for this entry.'
 $('app10').hidden=true
 $('desk').showModal()
 $('scores206').replaceChildren();$('time206').textContent='';$('factors206').textContent='Loading score history…'
 panel204(alert?'ai206':'graph204')
 try{
 const r=await fetch('/context?t='+t)
 if(!r.ok)throw Error()
 const d=await r.json()
 if(current!==focus9)return
 graph10(d,t)
 if(!d.peers.length&&d.events.length&&$('desk').open&&!$('graph204').hidden)panel204('events204')
 evidence9('nearby',d.events.map(([time,src,k,msg])=>clock(time)+' · '+src+' / '+k+' · '+msg))
 $('peerTitle').textContent='Socket snapshot'+(d.at?' · '+clock(d.at):' · none within 20 seconds')
 evidence9('peers9',d.peers.map(row=>row[0]+' · TCP · '+row[2]+':'+row[3]+' → '+row[4]+':'+row[5]))
 }catch{if(current===focus9)for(const key of ['nearby','relation','peers9'])$(key).textContent='Evidence unavailable. Reopen to retry.'}
}
$('annotation').onsubmit=async e=>{
 e.preventDefault()
 const current=focus9,label=$('verdict').value
 try{
 await post('/label',{...current,label,note:$('reason').value})
 if(current===focus9)$('saved9').textContent='Saved locally · '+label
 tick()
 }catch{if(current===focus9)$('saved9').textContent='Unable to save. Check session and event retention.'}
}
$('escalate').onclick=()=>{
 const choice=focus9
 $('desk').close()
 edit([choice.id,choice.t,null,$('focus9').textContent])
}
function item10(tag,text,cls){
 const el=document.createElement(tag)
 el.textContent=text
 if(cls)el.className=cls
 return el
}
function percent10(n,d){return d?(100*n/d).toFixed(1)+'%':'—'}
function bars10(id,entries,total){
 $(id).replaceChildren(...entries.map(([label,num])=>{
 const line=item10('div','','line10'),bar=document.createElement('meter')
 bar.min=0;bar.max=total||1;bar.value=num;bar.setAttribute('aria-label',label)
 line.append(item10('span',label),bar,item10('b',num+' · '+percent10(num,total)))
 return line
 }))
}
function evaluation10(){
 const {scored,crossings,counts}=data.evaluation
 const total=Object.values(counts).reduce((a,b)=>a+b,0),reviewed=total-(counts.Pending||0)
 const confirmed=counts.Suspicious||0,decisive=confirmed+(counts.Expected||0)
 const cards=[['Scored samples',scored],['Flag rate',percent10(crossings[1],scored)],['Reviewed alerts',reviewed+' / '+total],['Suspicious share',percent10(confirmed,decisive)]]
 $('metrics10').replaceChildren(...cards.map(([title,value])=>{
 const box=item10('article',title)
 box.append(item10('strong',value));return box
 }))
 bars10('levels',['0.60','0.65 live','0.70'].map((k,i)=>[k,crossings[i]]),scored)
 bars10('decisions10',['Suspicious','Expected','Unsure','Pending'].map(k=>[k,counts[k]||0]),total)
 $('limits10').textContent=(scored?'':'Waiting for scored readings. ')+(total?'':'No retained alerts in this window. ')+'Suspicious share excludes unsure and pending alerts. A dash means there is no denominator. Alert reviews alone cannot measure missed incidents or accuracy.'
}
$('review10').onclick=()=>{switchTo(0);$('queue').scrollIntoView({block:'start'})}
const seen10=new Set()
try{JSON.parse(prefs206.getItem('lc-read11')||'[]').forEach(k=>seen10.add(k))}catch{}
function persist11(){try{prefs206.setItem('lc-read11',JSON.stringify([...seen10]))}catch{}}
let unread10=false,feed10=[],last10=''
function notices10(){
 const next=[]
 for(const [k,v] of Object.entries(data.health)){
 if(!/^(Current|Listening|Available)/.test(v))next.push(['health'+k+v.split(' ·')[0],v.startsWith('Low')?'High':'Status',k+' · '+v,()=>switchTo(9)])
 }
 for(const [id,sev,state] of data.urgent)next.push(['case'+id+state+sev,sev,'Incident #'+id+' · '+state,()=>switchTo(4)])
 for(const a of data.pending)next.push(['alert'+a[0]+'-'+a[1],'Review',clock(a[1])+' · '+a[2],()=>inspect9(a[1],a[2],a[0],a)])
 for(const key of seen10)if(!next.some(n=>n[0]===key))seen10.delete(key)
 feed10=next
 draw10()
}
function draw10(){
 const unread=feed10.filter(n=>!seen10.has(n[0]))
 $('inbox').textContent='Notifications · '+unread.length
 $('inbox').classList.toggle('attention',!!unread.length)
 if(!$('center').open)return
 const rows=unread10?unread:feed10
 const key=JSON.stringify([rows,Array.from(seen10),unread10])
 if(last10===key)return
 last10=key
 $('messages').replaceChildren(...rows.map(([k,level,text,action])=>{
 const b=item10('button','',seen10.has(k)?'seen10':'')
 b.append(item10('b',level),item10('span',text))
 b.onclick=()=>{seen10.add(k);persist11();$('center').close();draw10();action()}
 return b
 }))
 if(!rows.length)$('messages').textContent=unread10?'No unread notifications.':'No active notifications.'
}
$('inbox').onclick=()=>{showPast11(false);$('center').showModal();draw10()}
$('close10').onclick=()=>$('center').close()
$('read10').onclick=()=>{feed10.forEach(n=>seen10.add(n[0]));persist11();draw10()}
$('unread10').onclick=()=>{unread10=!unread10;$('unread10').textContent=unread10?'Show all':'Unread only';draw10()}
function graph10(d,t){
 const apps=[...new Set(d.peers.map(r=>r[0]))],select=$('app10')
 select.replaceChildren(...apps.map(a=>new Option(a,a)))
 select.hidden=!apps.length
 $('relation').textContent=apps.length?'Closest snapshot · '+(d.at-t)+' s from event · up to 30 connections. A shared time does not establish cause.':'No connections in the nearby snapshot. Try another timeline event.'
 function paint(){
 const buckets=new Map()
 for(const r of d.peers.filter(r=>r[0]===select.value)){
  const k=JSON.stringify([r[4],r[5]])
  if(!buckets.has(k))buckets.set(k,[])
  buckets.get(k).push(r)
 }
 const rows=[...buckets.values()].map(group=>group[0])
 $('edge10').textContent=''
 $('links10').replaceChildren(...rows.map(r=>{
 const line=item10('button','','edgeRow')
 line.append(item10('span',r[0]),item10('i','→'),item10('span',r[4]),item10('b',':'+r[5]+(buckets.get(JSON.stringify([r[4],r[5]])).length>1?' ×'+buckets.get(JSON.stringify([r[4],r[5]])).length:'')))
 line.onclick=()=>{
 const group=buckets.get(JSON.stringify([r[4],r[5]]))
 $('edge10').textContent=r[0]+' → '+r[4]+':'+r[5]+' · TCP · '+group.map(v=>'PID '+v[1]+' / local port '+v[3]).join(' · ')
 $('edge10').scrollIntoView({block:'nearest'})
 }
 return line
 }))
 branches10(rows)
 }
 select.onchange=paint;paint()
}
function branches10(rows){
 const root=$('links10')
 if(!rows.length)return
 const graph=item10('div','','tree10'),hub=item10('strong',rows[0][0]),leaves=item10('div','')
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none')
 svg.setAttribute('aria-hidden','true')
 const children=[...root.children]
 children.forEach((b,i)=>{
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('d','M0 50 C50 50 50 '+(100*(i+.5)/rows.length)+' 100 '+(100*(i+.5)/rows.length))
 path.setAttribute('vector-effect','non-scaling-stroke')
 svg.append(path)
 b.firstChild.remove();b.firstChild.remove();b.setAttribute('aria-pressed','false')
 b.addEventListener('click',()=>{
 children.forEach((node,j)=>{node.setAttribute('aria-pressed',String(i===j));svg.children[j].classList.toggle('chosen',i===j)})
 })
 leaves.append(b)
 })
 graph.append(hub,svg,leaves);root.append(graph)
}
async function showPast11(show){
 $('past11').hidden=!show
 $('messages').hidden=show
 $('read10').hidden=$('unread10').hidden=show
 $('archive11').textContent=show?'Back to active':'View history'
 if(!show)return
 $('past11').textContent='Reading local history…'
 try{
 const res=await fetch('/archive')
 if(!res.ok)throw Error()
 const rows=await res.json()
 $('past11').replaceChildren(item10('small',rows.length+' stored notifications · latest 500'),...rows.map(([,t,k,msg])=>{
 const box=item10('div','')
 box.append(item10('small',new Date(t*1000).toLocaleString()+'  /  '+k),item10('p',msg))
 return box
 }))
 }catch{$('past11').textContent='Unable to read history. Reopen to retry.'}
}
$('archive11').onclick=()=>showPast11($('past11').hidden)
function tiles12(id,values){
 $(id).replaceChildren(...values.map(([name,value])=>{
 const box=item10('article',name)
 box.append(item10('strong',value));return box
 }))
}
function pairs12(id,values){
 $(id).replaceChildren(...values.map(([name,value])=>{
 const row=item10('div','','pair12')
 row.append(item10('span',name),item10('b',value));return row
 }))
}
function render12(){
 const x=data.extra,viewer=data.role!=='Operator'
 if(tab===11){
 const from=new Date();from.setDate(from.getDate()-Number($('period12').value)+1)
 const start=[from.getFullYear(),String(from.getMonth()+1).padStart(2,'0'),String(from.getDate()).padStart(2,'0')].join('-')
 const rows=x.filter(r=>r[0]>=start),sum=i=>rows.reduce((n,r)=>n+r[i],0),mean=i=>rows.reduce((n,r)=>n+r[i]*r[1],0)/(sum(1)||1)
 tiles12('summary12',[['Days observed',rows.length],['Average down',mean(2).toFixed(1)+' KiB/s'],['Average up',mean(3).toFixed(1)+' KiB/s'],['Flag rate',percent10(sum(7),sum(6))]])
 const max=Math.max(1,...rows.map(r=>r[2]+r[3]))
 $('days12').replaceChildren(...rows.map(([date,n,rx,tx,peak,cpu,total,flags])=>{
 const row=item10('div','','day12'),bar=item10('div','','stack12')
 for(const v of [rx,tx]){const seg=item10('i','');seg.style.width=v*100/max+'%';bar.append(seg)}
 row.append(item10('b',date),bar,item10('span','↓ '+rx.toFixed(1)+'   ↑ '+tx.toFixed(1)),item10('span','Peak '+peak.toFixed(1)),item10('span','CPU '+cpu.toFixed(1)+'%'),item10('span',flags+' / '+total))
 return row
 }))
 if(!rows.length)$('days12').textContent='No samples in this period.'
 }else if(tab===12){
 tiles12('capacity12',[['Database size',(x.size/1048576).toFixed(2)+' MiB'],['Reusable pages',(x.free/1048576).toFixed(2)+' MiB'],['Daily summaries',x.counts.daily],['Retained alerts',x.counts.notices]])
 pairs12('rows12',Object.entries(x.counts))
 $('copies12').textContent=x.backups.join('\n')||'No backups saved.'
 nodes('[data-task]').forEach(b=>b.disabled=viewer||busy12)
 if(viewer)$('dbmsg12').textContent='Operator access required.'
 }else{
 const {tp,tn,fp,fn,unsure}=x.matrix,n=tp+tn+fp+fn
 tiles12('quality12',[['Decisive reviews',n],['Accuracy',percent10(tp+tn,n)],['Precision',percent10(tp,tp+fp)],['Recall',percent10(tp,tp+fn)]])
 pairs12('matrix12',[['True positives',tp],['True negatives',tn],['False positives',fp],['False negatives',fn],['Unsure',unsure]])
 const s=x.sample
 if(s)pairs12('sample12',[['Observed',new Date(s[0]*1000).toLocaleString()],['Download',s[1]+' KiB/s'],['Upload',s[2]+' KiB/s'],['CPU',s[3]+'%'],['Memory',s[4]+'%']])
 else $('sample12').textContent='Waiting for unreviewed scored samples.'
 nodes('[data-judge]').forEach(b=>b.disabled=viewer||busy12||!s)
 if(viewer)$('result12').textContent='Operator access required.'
 }
}
let busy12=false
$('period12').onchange=()=>{if(data.view==='trends')render12()}
nodes('[data-task],[data-judge]').forEach(b=>b.onclick=async()=>{
 if(busy12||data?.view!==views[tab])return
 const action=b.dataset.task,msg=$(action?'dbmsg12':'result12')
 busy12=true;render12();msg.textContent='Working…'
 try{
 const r=await post(action?'/maintain':'/validate',action?{action}:{t:data.extra.sample[0],verdict:b.dataset.judge})
 msg.textContent=action?r.result:'Saved '+b.dataset.judge+' · Model predicted '+r.predicted+' ('+r.score+')'
 }catch{msg.textContent='Could not complete. Check access and refresh.'}
 finally{busy12=false;tick()}
})
const marks12=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 6h18M3 12h14M3 18h10','M4 5h16v5H4zM4 14h16v5H4z','M12 2l8 4v6q0 6-8 10-8-4-8-10V6z','M3 6h7l2 3h9v11H3z','M3 4h18v16H3zM3 9h18','M12 5L5 18h14zM9 2h6v6H9zM2 15h6v6H2zM16 15h6v6h-6z','M3 20V9m6 11V3m6 17v-8m6 8V6','M5 3v18M2 6h6M2 16h6M11 6h10M11 16h8','M2 12h5l3-8 4 16 3-8h5','M4 20V4m0 16h17M7 15l5-6 4 3 5-7','M2 18l7-8 4 4 8-10m-6 0h6v6','M4 5c0-4 16-4 16 0v14c0 4-16 4-16 0zM4 5c0 4 16 4 16 0M4 12c0 4 16 4 16 0','M3 12l6 6L21 5','M5 2h10l4 4v16H5zM8 10h8M8 14h8M8 18h5']
nodes('nav button').forEach((b,i)=>{
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
 icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true')
 const p=document.createElementNS(icon.namespaceURI,'path');p.setAttribute('d',marks12[i]);icon.append(p);b.prepend(icon)
})
function reports13(){
 const x=data.extra,r=x.periods[$('span13').selectedIndex]
 for(const id of ['auto13','export13'])$(id).disabled=data.role!=='Operator'||saving13
 $('auto13').textContent=x.enabled?'Daily export on':'Daily export off'
 $('auto13').setAttribute('aria-pressed',String(!!x.enabled))
 const fmt=(n,s='')=>n==null?'—':n.toLocaleString()+s
 tiles12('summary13',[['Observed days',r.rows.length],['Samples',fmt(r.metrics[0])],['Peak KiB/s',fmt(r.metrics[3])],['Flag rate',fmt(r.metrics[5],'%')]])
 $('coverage13').textContent=r.start+' → '+r.end+' · '+r.priorDays+' prior days observed. Partial periods may differ in coverage.'
 pairs12('compare13',[['Metric','Current  /  Previous'],...['Samples','Down KiB/s','Up KiB/s','Peak KiB/s','CPU %','Flag rate %'].map((k,i)=>[k,fmt(r.metrics[i])+'  /  '+fmt(r.prior[i])])])
 pairs12('cases13',['Opened','Currently resolved','High or critical'].map((k,i)=>[k,r.cases[i]]))
 $('files13').textContent=x.error||x.files.join('\n')||'No saved reports yet.'
}
let saving13=false
$('weekly13').onclick=()=>{$('span13').selectedIndex=1;switchTo(14)}
$('span13').onchange=()=>{if(data.view==='reports')reports13()}
async function write13(auto){
 if(saving13||data.view!=='reports')return
 saving13=true;reports13()
 try{
 const r=await post('/reports',auto?{enabled:!data.extra.enabled}:{days:[1,7,30][$('span13').selectedIndex]})
 $('out13').textContent=r.saved?'Saved reports/'+r.saved+' (.html and .csv)':'Daily export setting saved.'
 }catch{$('out13').textContent='Could not save. Check operator access and available storage.'}
 finally{saving13=false;tick()}
}
$('auto13').onclick=()=>write13(true)
$('export13').onclick=()=>write13(false)
const compact13=item10('button','Collapse sidebar')
compact13.id='compact13'
document.querySelector('header nav').before(compact13)
nodes('nav button').forEach(b=>{b.title=b.textContent;b.setAttribute('aria-label',b.textContent)})
compact13.onclick=()=>{
 const narrow=document.body.classList.toggle('narrow13')
 compact13.textContent=narrow?'→':'Collapse sidebar'
 compact13.title=narrow?'Expand sidebar':'Collapse sidebar'
 compact13.setAttribute('aria-label',compact13.title)
 window.dispatchEvent(new Event('resize'))
}


let before17=0,request17=0
async function archive17(stamp=0){
 $('case203').hidden=true
 $('evidence20').replaceChildren()
 const seq=++request17,why=$('why17'),list=$('times17')
 why.textContent='Loading saved readings…'
 if(!stamp){list.replaceChildren();$('older17').disabled=true}
 try{
  const res=await fetch('/history17?review='+$('mode17').value+(stamp?'&t='+stamp:before17?'&before='+before17:''))
  if(!res.ok)throw Error()
  const rows=await res.json()
  if(seq!==request17)return
  if(stamp){
   fetch('/evidence20?t='+stamp).then(r=>r.ok?r.json():null).then(x=>{if(seq===request17&&x)$('evidence20').append(evidence20(x))}).catch(()=>{})
   why.replaceChildren(make('h3',new Date(stamp*1000).toLocaleString()))
   if(!rows.length){why.append(make('p','No explanation was saved for this reading. Recording began with V17.'));return}
   compare203(stamp,rows)
   why.append(make('p','Model '+rows[0].raw.toFixed(3)+' → Final '+rows[0].score.toFixed(3)))
   for(const f of rows.sort((a,b)=>b.delta-a.delta)){
    const line=make('div','')
    line.append(make('strong',f.label+' · '+f.value),make('p','At median '+f.baseline+' → score '+f.alternative.toFixed(3)+(f.limit!==null&&f.value>=f.limit?' · Threshold reached at '+f.limit:'')))
    why.append(line)
   }
   why.append(make('small','Each comparison changes one input. It cannot establish cause.'))
   return
  }
  if(!rows.length){why.textContent='No matching readings. Choose Latest or change the filter.';return}
  before17=rows.at(-1)[0];$('older17').disabled=rows.length<60
  for(const [t,v] of rows){
   const b=make('button',new Date(t*1000).toLocaleTimeString()+'   /   '+v.toFixed(3))
   b.classList.toggle('high17',v>=.65)
   b.onclick=()=>{for(const el of list.children)el.setAttribute('aria-pressed',String(el===b));archive17(t)}
   list.append(b)
  }
  list.scrollTop=0;list.firstChild.click()
 }catch{if(seq===request17)why.textContent='History unavailable. Check the local session and retry.'}
}
$('mode17').onchange=$('latest17').onclick=()=>{before17=0;archive17()}
$('older17').onclick=()=>archive17()
$('past17').onclick=()=>{$('archive17').hidden=false;$('latest17').click();$('archive17').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'})}
$('close17').onclick=()=>{stop202();request17++;$('archive17').hidden=true;$('past17').focus()}


const widgets18=[['Protocol mix','#mix20'],['Connections','#brief15'],['Traffic and score','#overview .grid'],['Resources','#cards'],['Timeline','#timeline18']]
function layout18(){
 const order=sort203()
 const host=$('overview')
 const anchor=$('archive17')
 for(const i of order){
  const el=document.querySelector(widgets18[i][1])
  if(el.parentElement!==host)continue
  if(i===3)host.insertBefore(host.querySelector('.strip14'),anchor)
  host.insertBefore(el,anchor)
 }
 const wide=prefs206.getItem('lc18.wide')==='yes'
 $('overview').classList.toggle('wide18',wide)
 const choices=$('choices18');choices.replaceChildren()
 for(const [name,sel] of [...order.map(i=>widgets18[i]),['Stack charts','wide']]){
  const lab=make('label',''),check=make('input','')
  check.type='checkbox';check.checked=sel==='wide'?wide:prefs206.getItem('lc18.'+sel)!=='off'
  if(sel==='#cards')host.querySelector('.strip14').classList.toggle('off18',!check.checked)
  if(sel!=='wide')document.querySelector(sel).classList.toggle('off18',!check.checked)
  check.onchange=()=>{
   prefs206.setItem('lc18.'+sel,check.checked?'yes':'off')
   layout18();if(data&&tab===0){overview();scores18()}
  }
  lab.append(check,document.createTextNode(' '+name));const wrap=make('div',undefined,'widget203')
  wrap.append(lab);choices.append(wrap)
  if(sel==='wide')continue
  const k=order.findIndex(i=>widgets18[i][1]===sel)
  for(const step of [-1,1]){
   const btn=make('button',step<0?'↑':'↓')
   btn.setAttribute('aria-label','Move '+name+(step<0?' up':' down'))
   btn.disabled=order[k+step]===undefined
   btn.onclick=()=>{
    const old=new Map(widgets18.map(([,q])=>{const el=document.querySelector(q);return [el,el.getBoundingClientRect().top]}))
    move204(order,k,step)
    prefs206.setItem('order203',order.join(','));layout18()
    if(!reduced.matches&&!eco203())for(const [item,y] of old){
     const dy=y-item.getBoundingClientRect().top
     item.getAnimations().forEach(a=>a.cancel())
     if(dy)item.animate([{translate:'0 '+dy+'px'},{translate:'0 0'}],{duration:280,easing:'ease-out'})
    }
   }
   wrap.append(btn)
  }
 }
}
$('layout18').onclick=()=>{$('prefs18').hidden=!$('prefs18').hidden}
$('reset18').onclick=()=>{prefs206.removeItem('order203');for(const [,k] of [...widgets18,['','wide']])prefs206.removeItem('lc18.'+k);layout18();overview();scores18()}
document.addEventListener('DOMContentLoaded',layout18)
function open18(t,auto=false){
 if(!auto)stop202()
 selected20=t
 $('cursor20').textContent='Selected '+clock(t)
 for(const b of $('spark18').children)b.setAttribute('aria-pressed',String(+b.dataset.t===t))
 $('archive17').hidden=false;$('times17').replaceChildren();before17=t
 $('older17').disabled=false;archive17(t)
 if(!auto)$('archive17').scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'})
}
function scores18(){
 const rows=reel202||data.extra.peaks||[],box=$('spark18')
 if(box.dataset.key===JSON.stringify(rows))return
 box.dataset.key=JSON.stringify(rows)
 const existing=new Map(Array.from(box.children,b=>[b.dataset.t,b]))
 const keep=new Set(rows.map(r=>String(r[0])))
 for(const [t,b] of existing)if(!keep.has(t))b.remove()
 for(const [t,v] of rows){
  if(existing.has(String(t)))continue
  const b=make('button','');b.dataset.t=t
  b.title=new Date(t*1000).toLocaleString()+' · '+v.toFixed(3)
  b.setAttribute('aria-label','Inspect '+b.title)
  b.className=v>=.65?'hot18':''
  const bar=make('i','');bar.style.height=(100*v)+'%';b.append(bar)
  b.setAttribute('aria-pressed',String(t===selected20));b.onclick=()=>open18(t);box.append(b)
 }
 $('caption18').textContent=rows.length?clock(rows[0][0])+' — '+clock(rows.at(-1)[0])+'   /   '+rows.filter(r=>r[1]>=.65).length+' intervals above threshold · Select a bar to inspect its peak.':'Waiting for scored readings.'
}
$('bench18').onclick=()=>{
 const b=$('bench18'),out=$('result18'),start=performance.now(),frames=[]
 b.disabled=true;out.textContent='Measuring frame intervals…'
 let previous=start
 function sample(t){
  if(document.hidden||tab!==9){b.disabled=false;out.textContent='Interrupted. Keep this view visible.';return}
  if(t>previous)frames.push(t-previous)
  previous=t
  if(t-start<5000)return requestAnimationFrame(sample)
  frames.sort((a,b)=>a-b)
  const records=data.usage.slice(-3)
  out.textContent=(1000*frames.length/(t-start)).toFixed(1)+' browser callbacks/s · p95 '+frames[Math.floor(.95*frames.length)].toFixed(1)+' ms'+(records.length?' · Service CPU '+(records.reduce((a,r)=>a+r[1],0)/records.length).toFixed(2)+'% · RAM '+records.at(-1)[2]+' MiB':'')
  b.disabled=false
 }
 requestAnimationFrame(sample)
}



$('studyJump19').onclick=()=>switchTo(9)
function study19(s){
 const panel=$('study19')
 panel.hidden=!s
 if(!s)return
 const last=s.last,late=Date.now()/1000-last.t>75
 const due=1+Math.floor((Math.min(Date.now()/1000-3,s.end)-s.start)/30)
 const expected=Math.max(s.expected,due)
 const state=s.complete?(s.checks<expected?'Finished with missing checks':'Finished'):late?'Observer overdue':last.fresh?'Recording':'Collector delayed'
 $('state19').textContent=state
 panel.classList.toggle('record19',state==='Recording')
 if(panel.dataset.t===String(last.t)&&panel.dataset.end===String(s.complete)&&panel.dataset.expected===String(expected))return
 panel.dataset.t=last.t;panel.dataset.end=s.complete;panel.dataset.expected=expected
 const stamp=t=>new Date(t*1000).toLocaleString()
 $('window19').textContent=stamp(s.start)+' — '+stamp(s.end)+' · Last check '+clock(last.t)
 $('progress19').firstChild.style.width=(s.complete?100:100*(last.t-s.start)/(s.end-s.start))+'%'
 const unit=(x,u)=>x==null?'—':x+u
 const tiles=[
 ['Service CPU',unit(s.cpu[0],'%'),'Peak '+unit(s.cpu[2],'%')],
 ['Service RAM',unit(last.ram,' MiB'),'Peak '+unit(s.ram[2],' MiB')],
 ['Battery',unit(last.battery,'%'),last.ac==null?'Unavailable':last.ac?'On AC power':'On battery'],
 ['Checks',s.checks+' / '+expected,s.stale+' stale · '+s.gaps+' gaps']]
 $('metrics19').replaceChildren(...tiles.map(([name,value,detail])=>{
  const tile=make('div','')
  tile.append(make('small',name),make('strong',value),make('small',detail));return tile
 }))
 $('power19').textContent='Mean host CPU '+unit(s.host[0],'%')+' · Mean memory '+unit(s.memory[0],'%')+' · '+Math.round(s.discharge_seconds/60)+' min on battery · '+(s.discharge_seconds?'Net drop '+s.drop+' percentage points':'No discharge interval yet')
 $('quality19').textContent=s.flags+' of '+s.scored+' observed scores crossed the review threshold · '+Math.round(s.missing_seconds/60)+' min of extra time between checks · '+(s.sample_delays??0)+' sample intervals over 5 s · Longest '+(s.longest_sample_gap??'—')+' s · '+(s.intervals_missing??0)+' database read errors'+(s.complete&&s.scores_through<s.end?' · Last interval unavailable':'')
}


let selected20=0
function pick20(direction){
 const times=(data?.extra?.peaks||[]).filter(([t,v])=>direction!==0||v>=.65)
 const item=direction===0?times.at(-1):direction<0?times.filter(([t])=>!selected20||t<selected20).at(-1):times.find(([t])=>t>selected20)
 if(item)open18(item[0])
 else $('cursor20').textContent=direction?'End of selected window':'No threshold crossings in this window'
}
$('prev20').onclick=()=>pick20(-1)
$('next20').onclick=()=>pick20(1)
$('alert20').onclick=()=>pick20(0)
function evidence20(x){
 const div=make('aside','','context20')
 div.append(make('strong','Within one minute of this sample'),make('p',x.alerts+' model alerts · '+x.blocks+' recorded blocks · Firewall feed now '+(data?.status?.Firewall||'unavailable')))
 for(const [name,peak] of x.apps)div.append(make('p',name+' · peak '+peak.toFixed(2)+' KiB/s'))
 div.append(make('small',x.apps.length?'Timing is a lead. Verify the application log.':'No recorded application rates in this interval.'))
 return div
}
function rate20(n){return n>=1024?(n/1024).toFixed(2)+' MiB/s':n.toFixed(2)+' KiB/s'}
function mix20(){
 const x=data.rates,fresh=x.at&&Date.now()/1000-x.at<9
 const sum=i=>x.apps.reduce((a,r)=>a+r[i],0)
 const tcp=fresh?sum(3):0,udp=fresh?sum(4):0,total=tcp+udp
 $('mixStamp20').textContent=fresh?clock(x.at)+' · non-loopback':x.at?'No fresh measurement':x.status
 for(const [i,n] of [tcp,udp].entries()){
  const el=i?$('udp20rate'):$('tcp20')
  el.textContent=(i?'UDP  ':'TCP  ')+(fresh?rate20(n):'—')
  $('mix20').querySelectorAll('i')[i].style.width=(total?100*n/total:0)+'%'
 }
}
function appHistory20(){
 const rows=data.extra.history||[],pick=$('app20'),names=[...new Set(rows.map(r=>r[1]))].sort()
 const key=JSON.stringify(names)
 if(pick.dataset.names!==key){
  const chosen=pick.value;pick.dataset.names=key
  pick.replaceChildren(...names.map(n=>new Option(n,n)))
  if(names.includes(chosen))pick.value=chosen
 }
 const appRows=rows.filter(r=>r[1]===pick.value)
 const duration=+$('histSpan20').value
 const series=appRows.filter(r=>r[0]>=data.last[0]-duration)
 const columns=$('protocol20').checked?[[4,mint],[5,blue]]:[[2,mint],[3,blue]]
 $('legend20').textContent=($('protocol20').checked?'TCP in teal · UDP in orange':'Download in teal · Upload in orange')+' · Up to 2,000 recent app observations. Blank intervals have no measurements.'
 $('rateSummary20').textContent=series.length?series.length+' samples · Peak '+rate20(Math.max(...series.map(r=>r[2]+r[3])))+' · '+clock(series.at(-1)[0]):'Waiting for application rate samples'
 graph($('ratesChart20'),series,columns,true,0,duration,14)
}
$('histSpan20').onchange=$('protocol20').onchange=$('app20').onchange=appHistory20
function settings20(){
 const theme=prefs206.getItem('lc20.theme')||'dark'
 document.body.dataset.theme=theme;$('theme20').value=theme
 document.body.classList.toggle('reduced20',reduced.matches)
 $('motion20').textContent=osMotion.matches?'System motion reduced':reduced.matches?'Enable motion':'Reduce motion'
 $('motion20').disabled=osMotion.matches
 $('motion20').setAttribute('aria-pressed',String(reduced.matches))
 motion16()
 syncMotion205()
 if(data)render()
}
$('theme20').onchange=e=>{prefs206.setItem('lc20.theme',e.target.value);settings20()}
$('motion20').onclick=()=>{prefs206.setItem('lc20.motion',reduced.matches?'on':'off');settings20()}
osMotion.addEventListener('change',settings20)
document.addEventListener('DOMContentLoaded',settings20)

// D3 ease 3.0.1, cubic.js. BSD-3-Clause, see THIRD-PARTY.txt
function cubicIn(t) {
  return t * t * t;
}

function cubicOut(t) {
  return --t * t * t + 1;
}

function cubicInOut(t) {
  return ((t *= 2) <= 1 ? t * t * t : (t -= 2) * t * t + 2) / 2;
}



let frame20=0,old20=null
function animatePlot20(){
 const c=$('plot'),list=data.samples,series=[[1,mint],[2,blue]],draw=rows=>graph(c,rows,series,true)
 cancelAnimationFrame(frame20)
 const before=old20;old20={end:data.last[0],span:span(),rows:list}
 const step=before?old20.end-before.end:0
 if(!before||before.span!==span()||step<=0||step>6||reduced.matches||document.hidden||eco203()||list.length>420||span()>600)return draw(list)
 const start=performance.now(),prior=before.rows.at(-1)
 if(!prior||!list.length)return draw(list)
 const current=list.at(-1)
 function paint(now){
  if(tab!==0||document.hidden)return
  const u=Math.min(1,(now-start)/560)
  if(u>=1||reduced.matches)return draw(list)
  const k=cubicInOut(u),end=prior[0]+(current[0]-prior[0])*k
  const points=list.slice(0,-1).map(r=>[r[0]+step*(1-k),r[1],r[2]])
  points.push([end+step*(1-k),prior[1]+(current[1]-prior[1])*k,prior[2]+(current[2]-prior[2])*k])
  draw(points);frame20=requestAnimationFrame(paint)
 }
 frame20=requestAnimationFrame(paint)
}


let reel202=null,timer202=0
function stop202(){
 clearTimeout(timer202);reel202=null
 $('replay202').textContent='▶ Replay scores';$('replay202').setAttribute('aria-pressed','false')
}
$('replay202').onclick=()=>{
 if(reel202){stop202();return}
 reel202=(data.extra.peaks||[]).slice()
 if(!reel202.length){stop202();$('cursor20').textContent='Waiting for scored samples';return}
 let i=reel202.findIndex(r=>r[0]===selected20)+1
 if(i>=reel202.length)i=0
 $('replay202').textContent='Ⅱ Pause';$('replay202').setAttribute('aria-pressed','true')
 function step(){
  if(!reel202||tab!==0||document.hidden||i>=reel202.length){stop202();return}
  const [t,v]=reel202[i++]
  open18(t,true)
  $('cursor20').textContent=i+' / '+reel202.length+' · '+clock(t)+' · '+v.toFixed(3)+(v>=.65?' · Review':'')
  timer202=setTimeout(step,Number($('speed202').value))
 }
 step()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop202()})
$('range').addEventListener('change',stop202)

nodes('nav button').forEach((b,i)=>$('view202').add(new Option(b.getAttribute('aria-label')||b.textContent,String(i))))
$('view202').onchange=e=>switchTo(Number(e.target.value))
$('menu202').onclick=e=>e.currentTarget.setAttribute('aria-expanded',String(e.currentTarget.getAttribute('aria-expanded')!=='true'))

function sort203(){
 const a=(prefs206.getItem('order203')||'').split(',').map(Number)
 return a.length===widgets18.length&&new Set(a).size===a.length&&a.every(i=>widgets18[i])?a:widgets18.map((_,i)=>i)
}
function eco203(){
 const mode=$('power203').value
 return mode==='eco'||(mode==='auto'&&data?.battery203===true)
}
$('power203').value=prefs206.getItem('power203')||'auto'
$('power203').onchange=()=>{prefs206.setItem('power203',$('power203').value);tick()}
let baseline203=null
function compare203(t,rows){
 const top=rows.reduce((a,b)=>a.delta>b.delta?a:b)
 const score=top.score
 $('case203').hidden=false
 $('reason203').textContent=clock(t)+' · '+score.toFixed(3)+' · '+(top.delta>0?'Largest score decrease at median: '+top.label+' (−'+top.delta.toFixed(3)+')':'No positive feature contribution')
 const delta=score-(baseline203?.score||0)
 $('diff203').textContent=baseline203?'vs '+clock(baseline203.t)+' · '+(delta>=0?'+':'')+delta.toFixed(3):'Select a reading to compare'
 $('pin203').textContent=baseline203?'Clear baseline':'Pin baseline'
 $('pin203').onclick=()=>{stop202();baseline203=baseline203?null:{score,t};compare203(t,rows)}
}
function parse203(text){
 let fields=[],stats=new Map()
 for(const line of text.split(/\r?\n/)){
  if(line.startsWith('#Fields:')){fields=line.trim().toLowerCase().split(/\s+/).slice(1);continue}
  if(!line||line.startsWith('#'))continue
  const a=line.trim().split(/\s+/)
  const method=a[fields.indexOf('cs-method')],code=a[fields.indexOf('sc-status')],port=a[fields.indexOf('s-port')]
  if(a.length!==fields.length||!method||!/^[A-Z-]{1,24}$/.test(method)||!code||! /^[1-5]\d\d$/.test(code))continue
  const k=method+' · '+code+' · '+(/^\d{1,5}$/.test(port)&&Number(port)<=65535?'port '+port:'port unavailable')
  stats.set(k,(stats.get(k)||0)+1)
 }
 return [...stats].sort((a,b)=>b[1]-a[1])
}
let import203=0
$('clear203').onclick=()=>{import203++;$('w3c203').value='';$('rows203').replaceChildren()}
$('w3c203').onchange=async e=>{
 const f=e.target.files[0],seq=++import203,box=$('rows203')
 if(!f)return
 box.textContent='Reading locally…'
 try{
  const size=1048576
  const text=await f.slice(-size).text()
  const header=f.size>size?(await f.slice(0,8192).text()).split('\n').find(l=>l.startsWith('#Fields:')):''
  const rows=parse203(f.size>size?(header||'')+'\n'+text.slice(text.indexOf('\n')+1):text)
  if(seq!==import203)return
  box.textContent=rows.length?'Local sample · top 20 combinations':'No W3C rows with method and status found'
  for(const [k,n] of rows.slice(0,20)){
   const [method,code,port]=k.split(' · ')
   const family=['','Informational','Success','Redirect','Client error','Server error'][Number(code[0])]
   const line=make('div',undefined,'http204')
   line.dataset.family=code[0]
   line.append(make('strong',method),make('b',code+' · '+family),make('span',port),make('span',n+(n===1?' request':' requests')))
   box.append(line)
  }
 }catch{if(seq===import203)box.textContent='Unable to read file'}
}

function panel204(id){
 if(id!=='ai206')stop207()
 if(id==='ai206'&&focus9&&!focus9.started){
  focus9.started=true
  investigate206(focus9)
 }
 for(const b of $('tabs204').children){
  const key=b.getAttribute('aria-controls')
  $(key).hidden=key!==id
  b.setAttribute('aria-pressed',String(key===id))
 }
 $('body204').scrollTop=0
 appear($(id))
}
for(const b of $('tabs204').children)b.onclick=()=>panel204(b.getAttribute('aria-controls'))
$('desk').addEventListener('close',()=>{if(!$('desk').open){stop207();focus9=null}})
// Adapted from d3-ease 3.0.1 backOut, with a smaller overshoot.
function back204(t){return --t*t*((t+1)*.85+t)+1}
document.addEventListener('click',e=>{
 const b=e.target.closest('main button,dialog button,header button')
 if(!b||b.disabled||reduced.matches)return
 b.getAnimations().filter(a=>a.id==='tap204').forEach(a=>a.cancel())
 b.animate([0,.25,.5,.75,1].map(t=>({scale:String(.96+.04*back204(t))})),{id:'tap204',duration:eco203()?120:230})
},true)


function move204(order,k,step){
 if(k>=0&&k<order.length&&k+step>=0&&k+step<order.length)order.splice(k+step,0,order.splice(k,1)[0])
}

function nearest206(list,t){
 return list.reduce((a,b)=>!a||Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a,null)
}
async function investigate206(item){
 const t=item.t,box=$('scores206'),result=$('factors206')
 async function get(url){
  const r=await fetch(url)
  if(!r.ok)throw Error()
  return r.json()
 }
 try{
  const list=(await get('/history17?before='+(t+31))).filter(([time])=>Math.abs(time-t)<=30).reverse()
  if(item!==focus9)return
  if(!list.length){result.textContent='No scored samples within 30 seconds of this event.';return}
  const nearest=nearest206(list,t)
  async function select(stamp,score){
   item.selected=stamp
   const idx=list.findIndex(row=>row[0]===stamp)
   $('step207').textContent=(idx+1)+' / '+list.length
   $('back207').disabled=idx===0
   $('forward207').disabled=idx===list.length-1
   for(const b of box.children)b.setAttribute('aria-pressed',String(+b.dataset.time===stamp))
   const offset=stamp-t
   $('time206').textContent=clock(stamp)+' · '+(offset===0?'Event time':(offset>0?'+':'')+offset+' s from event')
   result.textContent='Loading explanation…'
   try{
    const factors=await get('/history17?t='+stamp)
    if(item!==focus9||item.selected!==stamp)return
    result.replaceChildren(make('h3',score.toFixed(3)+(score>=.65?' · Review threshold reached':' · Below review threshold')))
    if(!factors.length)result.append(make('p','No saved explanation for this sample.'))
    for(const f of factors.sort((a,b)=>b.delta-a.delta)){
     const row=make('div',undefined,'factor206')
     row.append(make('strong',f.label),make('span',f.value+' observed · '+f.baseline+' median'),make('b','At median '+f.alternative.toFixed(3)))
     const meter=make('i');meter.style.width=Math.min(100,Math.abs(f.delta)*100)+'%'
     row.append(meter);result.append(row)
    }
    appear(result)
   }catch{if(item===focus9&&item.selected===stamp)result.textContent='Explanation unavailable. Select a sample to retry.'}
  }
  for(const [time,score] of list){
   const b=make('button','')
   b.dataset.time=time;b.title=clock(time)+' · '+score.toFixed(3)
   b.setAttribute('aria-label',b.title)
   b.className=score>=.65?'high206':''
   const bar=make('i');bar.style.height=Math.round(score*100)+'%'
   b.append(bar);b.onclick=()=>{stop207();select(time,score)};box.append(b)
  }
  $('play207').hidden=false
  const index=()=>list.findIndex(r=>r[0]===item.selected)
  const seek=i=>{stop207();if(list[i])select(...list[i])}
  $('back207').onclick=()=>seek(index()-1)
  $('forward207').onclick=()=>seek(index()+1)
  $('event207').onclick=()=>seek(list.indexOf(nearest))
  $('toggle207').disabled=list.length<2
  $('toggle207').onclick=()=>{
   if(playing207){stop207();return}
   const run=++epoch207
   playing207=true;$('toggle207').textContent='Pause'
   async function advance(i){
    if(run!==epoch207)return
    if(item!==focus9||document.hidden||$('ai206').hidden||!list[i]){stop207();return}
    await select(...list[i])
    if(run!==epoch207)return
    if(i===list.length-1){stop207();return}
    timer207=setTimeout(()=>advance(i+1),Number($('speed207').value))
   }
   advance((index()+1)%list.length)
  }
  await select(...nearest)
 }catch{if(item===focus9){item.started=false;result.textContent='Score history unavailable. Reopen this panel to retry.'}}
}

let timer207=0,playing207=false,epoch207=0,display207=''
function stop207(){
 clearTimeout(timer207);playing207=false;epoch207++
 $('toggle207').textContent='Play samples'
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop207()})
function ready207(state){
 if(display207===state||!window.chrome?.webview)return
 display207=state
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(display207===state)window.chrome.webview.postMessage(state)
 }))
}
