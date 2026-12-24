let frozen=false,packets=[],paths=[],lastId=0,frame=0
const colors={TCP:'#ff965d',UDP:'#74c8ff',ICMP:'#c6a1ff',ICMPv6:'#99ddff',GRE:'#ffce6b',ESP:'#6be0bc',AH:'#f49acc',SCTP:'#e4cf7f',Other:'#df94ff'}
function decisionOrder211(a,b){
 return b.t-a.t||b.id-a.id
}
function traffic(reset=false){
 if(!data?.last||frozen||data.view!=='firewall')return
 const end=data.last[0],query=$('find').value.toLowerCase()
 packets=[]
 const exact=$('port204').value
 const bins202=new Map(),ports207=new Map()
 for(const [id,t,action,text,source] of data.events){
  if(source!=='Firewall'||end-t>300||!text.toLowerCase().includes(query))continue
  const [proto,a,,b,dir='Unknown']=text.split(/\s+/)
  if(!b||b==='127.0.0.1:8765')continue
  if(query.includes('.')&&query===selectedIP.toLowerCase()&&![a,b].some(v=>v.slice(0,v.lastIndexOf(':')).toLowerCase()===query))continue
  const ip=x=>x.slice(0,x.lastIndexOf(':')),port=b.split(':').pop()
  const portMatch=!exact||[a.split(':').pop(),port].includes(exact)
  const protocol=resolve203(proto)
  if(!known203.has(protocol)){known203.add(protocol);$('proto').add(new Option(protocol,protocol))}
  if(portMatch&&($('mode').selectedIndex===0||$('mode').value===action)&&($('direction').selectedIndex===0||$('direction').value===dir))bins202.set(protocol,(bins202.get(protocol)||0)+1)
  if([['proto',protocol],['mode',action],['direction',dir]].some(([name,v])=>$(name).selectedIndex&&$(name).value!==v))continue
  if(/^\d+$/.test(port)){
   const bucket=ports207.get(port)||[0,0]
   bucket[action==='Blocked'?1:0]++
   ports207.set(port,bucket)
  }
  if(!portMatch)continue
  packets.push({id,t,action,text,src:ip(a),dst:ip(b),port,protocol,sport:a.split(":").pop(),color:colors[protocol]||colors.Other})
 }
 // A rotated log can arrive late. Order the display by event time, not insert order.
 packets.sort(decisionOrder211)
 paintPorts207(ports207,exact)
 bands202($('protocol202'),[...bins202].sort((a,b)=>b[1]-a[1]),true)
 const recent=packets.filter(p=>end-p.t<60),ports=new Map()
 for(const p of packets)if(/^\d+$/.test(p.port))ports.set(p.port,(ports.get(p.port)||0)+1)
 const top=[...ports].sort((a,b)=>b[1]-a[1])[0]
 let cardIndex=0
 for(const [title,v,color] of [['Blocked · 1 min',recent.filter(p=>p.action==='Blocked').length,'#ff7b8b'],['Allowed · 1 min',recent.filter(p=>p.action==='Allowed').length,mint],['Sources · 5 min',new Set(packets.map(p=>p.src)).size,'#ff965d'],['Top port · 5 min',top?.[0]||'—','#74c8ff']]){
  const box=$('totals').children[cardIndex++]||make('article')
  if(!box.children.length){
   box.style.setProperty('--tone',color);box.append(make('strong'),make('small',title));$('totals').append(box)
  }
  if(box.firstChild.textContent!==String(v)){
   box.firstChild.textContent=v
   if(!reduced.matches)box.firstChild.animate([{opacity:.5,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:280})
  }
 }
 $('coverage').textContent=data.status.Firewall+' · '+packets.length+' retained records in 5 min · New connections only'+(data.capped?' · History capped':'')
 const bars=Array.from({length:30},()=>[0,0])
 for(const r of recent){const i=Math.max(0,Math.min(29,29-Math.floor((end-r.t)/2)));bars[i][r.action==='Blocked'?1:0]++}
 const peak=Math.max(1,...bars.map(a=>a[0]+a[1]))
 for(const [i,[pass,drop]] of bars.entries()){
  const bar=$('pulse').children[i]||make('i')
  bar.style.height=(pass+drop?Math.max(8,100*(pass+drop)/peak):4)+'%'
  bar.style.background=pass+drop?'linear-gradient(to bottom,#ff778a '+100*drop/(pass+drop)+'%,#68d9bb 0)':'#45444e'
  bar.title=clock(end-(29-i)*2)+' · '+pass+' allowed · '+drop+' blocked'
  if(!bar.isConnected)$('pulse').append(bar)
 }
 $('stream').replaceChildren()
 for(const p of packets.slice(0,5)){
  const line=make('div',undefined,'stream204')
  line.style.setProperty('--protocol',p.color)
  line.append(make('time',clock(p.t)),make('strong',p.protocol),make('b',p.action,p.action==='Blocked'?'drop204':'pass204'))
  for(const [host,port] of [[p.src,p.sport],[p.dst,p.port]]){
   const end=make('span');end.append(ipButton(host),make('em',port==='-'?'':':'+port));line.append(end)
  }
  line.append(make('small',p.text.split(' ').at(-1)))
  const watch=make('button',reduced.matches?'Inspect':'Trace')
  watch.setAttribute('aria-label','Trace '+p.protocol+' at '+clock(p.t))
  watch.onclick=()=>{
   if(frozen)return
   if(reduced.matches){inspect9(p.t,p.text,p.id);return}
   freeze()
   const now=performance.now()
   paths=[{...p,start:now}]
   replayEnd=now+duration
   $('replay206').hidden=false
   $('packet206').textContent=p.protocol+' · '+clock(p.t)+' · '+p.sport+' → '+p.port
   $('decision206').textContent=p.action
   $('decision206').className=p.action==='Blocked'?'drop204':'pass204'
   $('again').textContent='Return to live'
   $('coverage').textContent='Single decision replay · live collection continues'
   setupFlow(now)
  }
  line.append(watch);$('stream').append(line)
 }
 const now=performance.now()
 if(reset){paths=[];slots=[[],[]]}
 const high=data.events[0]?.[0]||0
 if(high&&high<lastId)lastId=0
 const fresh=packets.filter(p=>p.id>lastId&&end-p.t<=6&&p.t<=end+5).slice(0,eco203()?24:60).reverse()
 lastId=Math.max(lastId,high)
 fresh.forEach((p,i)=>paths.push({...p,start:now+i*1650/fresh.length}))
 setupFlow(now)
}
let slots=[[],[]],scene,pausedAt=0,replayEnd=0
const duration=2600
const link=d3.linkHorizontal()
function layout(values,old,n){
 const tally=new Map()
 for(const k of values)tally.set(k,(tally.get(k)||0)+1)
 const keys=[...tally.keys()].sort((a,b)=>tally.get(b)-tally.get(a))
 const overflow=keys.length>n,chosen=keys.slice(0,overflow?n-1:n)
 const stable=old.slice(0,chosen.length).map(k=>chosen.includes(k)?k:null)
 for(const k of chosen)if(!stable.includes(k)){const slot=stable.indexOf(null);if(slot<0)stable.push(k);else stable[slot]=k}
 if(overflow)stable.push('+'+(keys.length-n+1)+' others')
 return stable
}
function setupFlow(now){
 wakeFlow()
 const c=$('flow'),w=c.clientWidth,h=c.clientHeight
 if(!w||h<56)return
 const d=Math.min(devicePixelRatio,eco203()?1:2),ctx=c.getContext('2d')
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0)
 const mid=w/2,x=Math.min(156,w*.28),n=2*Math.floor((h-56)/62)+1,cy=(h+24)/2
 const source=replayEnd&&!$('replay206').hidden?paths.slice():packets.slice(0,400)
 const ids=new Set(source.map(p=>p.id))
 for(const p of paths)if(!ids.has(p.id))source.push(p)
 slots=['src','dst'].map((k,i)=>layout(source.map(p=>p[k]),slots[i],n))
 const y=(i,j)=>cy+((j%2?1:-1)*Math.ceil(j/2))*31
 const anchors=(k,i)=>y(i,slots[i].includes(k)?slots[i].indexOf(k):slots[i].length-1)
 const cache=new Map()
 function route(p){
  const a=anchors(p.src,0),b=anchors(p.dst,1),blocked=p.action==='Blocked'
  const key=[a,blocked?0:b,blocked].join('/')
  if(cache.has(key))return cache.get(key)
  const gate=cy+(blocked?22:-22)
  const left=link({source:[x,a],target:[mid,gate]})
  const right=link({source:[mid,gate],target:[w-x,b]})
  const path=left+(blocked?'':right)
  const obj={path:new Path2D(path),gate,blocked,a,b}
  cache.set(key,obj);return obj
 }
 for(const p of source)route(p)
 const layoutKey=JSON.stringify([w,h,d,slots,[...cache.keys()].sort()])
 if(scene?.layoutKey===layoutKey){paint(now);return}
 const base=document.createElement('canvas');base.width=c.width;base.height=c.height
 const g=base.getContext('2d');g.scale(d,d)
 function text(s,X,Y,color,align='left',width=x-10){
  g.fillStyle=color;g.textAlign=align;g.fillText(s,X,Y,width)
 }
 const glow=g.createLinearGradient(0,0,w,0)
 glow.addColorStop(0,'#11141b');glow.addColorStop(.5,'#20212a');glow.addColorStop(1,'#11141b')
 g.fillStyle=glow;g.fillRect(0,0,w,h)
 g.fillStyle='#ffffff0e'
 for(let i=12;i<w;i+=20)for(let j=30;j<h;j+=20)g.fillRect(i,j,1.5,1.5)
 g.setLineDash([2,6]);g.strokeStyle='#ffffff38';g.beginPath();g.moveTo(mid,25);g.lineTo(mid,h);g.stroke();g.setLineDash([])
 g.font='11px Segoe UI';text('SOURCE',0,14,'#aaa9b1');text('DECISION',mid,14,'#aaa9b1','center');text('DESTINATION',w,14,'#aaa9b1','right')
 for(const r of cache.values()){
  g.strokeStyle=r.blocked?'#fc60774d':'#9c9ba72b';g.lineWidth=1.2;g.stroke(r.path)
 }
 if(!packets.length)text('No matching records in the last five minutes',mid,cy,'#c3bec3','center',w-8)
 else{
  for(const [label,off,color] of [['PASS',-22,'#78dcb0'],['DROP',22,'#ff6878']]){
   g.fillStyle=color+'20';g.beginPath();g.roundRect(mid-23,cy+off-13,46,26,6);g.fill();g.strokeStyle=color+'60';g.stroke()
   text(label,mid,cy+off+4,color,'center')
  }
  g.font=(w<510?'10':'12')+'px Consolas,monospace'
  slots.forEach((side,i)=>side.forEach((ip,j)=>{
   const Y=y(i,j)
   text(ip.length>16?ip.slice(0,5)+'…'+ip.slice(-6):ip,i?w:0,Y+4,'#e5e2dd',i?'right':'left')
   g.fillStyle='#747078';g.beginPath();g.arc(i?w-x:x,Y,2.5,0,Math.PI*2);g.fill()
  }))
 }
 $('targets').replaceChildren()
 slots.forEach((side,i)=>side.forEach((ip,j)=>{
  if(ip.startsWith('+'))return
  const hit=ipButton(ip)
  hit.style.cssText='top:'+(y(i,j)-14)+'px;width:'+x+'px;'+(i?'right':'left')+':0'
  $('targets').append(hit)
 }))
 scene={ctx,base,w,h,x,mid,route,layoutKey}
 paint(now)
}
// Same cubic control points as D3 linkHorizontal. Both halves meet at the decision.
function point(x0,x1,y0,y1,t){
 const u=1-t
 return [x0+(x1-x0)*(1.5*u*u*t+1.5*u*t*t+t*t*t),y0+(y1-y0)*t*t*(3-2*t)]
}
function paint(now){
 if(!scene)return
 if(replayEnd&&!$('replay206').hidden)$('progress206').value=Math.max(0,Math.min(1,1-(replayEnd-now)/duration))
 const {ctx,base,w,h,x,mid,route}=scene
 ctx.clearRect(0,0,w,h);ctx.drawImage(base,0,0,w,h)
 paths=paths.filter(p=>now-p.start<duration)
 if(reduced.matches){paths=[];return}
 for(const p of paths){
  const progress=(now-p.start)/duration
  const t=progress<0?progress:progress*.55+.45*sin203(progress)
  if(t<0)continue
  const r=route(p),cross=t>=.5
  if(replayEnd&&!$('replay206').hidden){
   const phase=!cross?'Source → decision':r.blocked?'Blocked at firewall':'Allowed → destination'
   if($('decision206').textContent!==phase)$('decision206').textContent=phase
   ctx.save()
   ctx.strokeStyle=cross?(r.blocked?'#ff6878':'#78dcb0'):p.color
   ctx.lineWidth=3;ctx.globalAlpha=.35
   ctx.stroke(r.path)
   ctx.restore()
  }
  if(cross&&t<.68){
   const u=(t-.5)/.18
   ctx.strokeStyle=r.blocked?'#ff6878':'#78dcb0';ctx.globalAlpha=1-u
   const radius=10+22*cubicOut(u)
   ctx.save();ctx.translate(mid,r.gate);ctx.lineWidth=2
   ctx.beginPath();ctx.arc(0,0,radius,0,7);ctx.stroke()
   if(r.blocked){
    for(let j=0;j<5;j++){
     const angle=Math.PI+(j-2)*.48
     ctx.beginPath();ctx.moveTo(radius*Math.cos(angle),radius*Math.sin(angle))
     ctx.lineTo((radius+9)*Math.cos(angle),(radius+9)*Math.sin(angle));ctx.stroke()
    }
   }else{
    ctx.beginPath();ctx.moveTo(radius-6,-5);ctx.lineTo(radius,0);ctx.lineTo(radius-6,5);ctx.stroke()
   }
   ctx.restore();ctx.globalAlpha=1
  }
  // A denied trace ends at the gate. Only the shutter fades out.
  if(r.blocked&&cross){
   if(t<.83&&!eco203()){
    const u=(t-.5)/.33
    ctx.save();ctx.globalAlpha=(1-u)*.94;ctx.fillStyle='#ff647c'
    for(let j=-1;j<=1;j++)ctx.fillRect(mid-3+j*5,r.gate-17+u*9,2,34-18*u)
    ctx.restore()
   }
   continue
  }
  const at=q=>q<.5?point(x,mid,r.a,r.gate,2*q):point(mid,w-x,r.gate,r.b,2*q-1)
  const [hx,hy]=at(t)
  if(!eco203()&&Math.abs(hx-mid)>33&&(replayEnd||paths.length<=14)){
   const [px,py]=at(Math.max(0,t-.014))
   ctx.save();ctx.translate(hx,hy);ctx.rotate(Math.atan2(hy-py,hx-px))
   ctx.globalAlpha=.84;ctx.strokeStyle=cross?'#78dcb0':p.color;ctx.lineWidth=1.7
   ctx.beginPath();ctx.moveTo(4,-4);ctx.lineTo(9,0);ctx.lineTo(4,4);ctx.stroke();ctx.restore()
  }
  if(!eco203()&&Math.abs(hx-mid)>28){
   ctx.save();ctx.strokeStyle=p.color;ctx.lineWidth=1.6;ctx.globalAlpha=.52;ctx.beginPath()
   for(let j=0;j<=8;j++){
    const [sx,sy]=at(Math.max(cross?.5:0,t-(8-j)*.012))
    if(Math.abs(sx-mid)>23)ctx.lineTo(sx,sy)
   }
   ctx.stroke();ctx.restore()
   if(cross&&t>.88){
    ctx.save();const u=(t-.88)/.12
    ctx.strokeStyle=p.color;ctx.globalAlpha=1-u
    ctx.beginPath();ctx.arc(w-x,r.b,3+11*u,0,Math.PI*2);ctx.stroke();ctx.restore()
   }
  }
  if(Math.abs(hx-mid)>23){
   ctx.globalAlpha=.19;ctx.fillStyle=p.color
   ctx.beginPath();ctx.arc(hx,hy,7,0,Math.PI*2);ctx.fill()
   ctx.globalAlpha=1
  }
  ctx.fillStyle=p.color
  if(Math.abs(hx-mid)>23&&p.protocol==='UDP'){
   ctx.save();ctx.translate(hx,hy);ctx.rotate(Math.PI/4);ctx.fillRect(-3,-3,6,6);ctx.restore()
  }
  if(Math.abs(hx-mid)>23&&p.protocol?.startsWith('ICMP')){
   ctx.strokeStyle=p.color;ctx.beginPath();ctx.arc(hx,hy,6+3*Math.sin(progress*12),0,7);ctx.stroke()
  }
  for(let i=eco203()?4:p.protocol==='UDP'?2:12;i>=0;i--){
   if(t<i*.006)continue
   const [X,Y]=at(t-i*.006)
   if(Math.abs(X-mid)<23)continue
   ctx.globalAlpha=1-i/13;ctx.beginPath();ctx.arc(X,Y,i?1.65-i*.09:3,0,7);ctx.fill()
  }
  ctx.globalAlpha=1
 }
}
let animationId=0
function wakeFlow(){
 if((!frozen||replayEnd)&&!animationId&&!reduced.matches&&tab===3&&!document.hidden&&(paths.length||replayEnd))animationId=requestAnimationFrame(animate)
}
function animate(now){
 animationId=0
 if(tab===3&&(!frozen||replayEnd)&&now-frame>(eco203()?65:32)){
  if(replayEnd&&now>=replayEnd){resume();return}
  if(paths.length){paint(now);frame=now}
 }
 if(!frozen||replayEnd)wakeFlow()
}
function freeze(){
 nodes('#protocol202 button,#stream button,#ports207 button').forEach(b=>b.disabled=true)
 frozen=true;pausedAt=performance.now()
 $('pause').textContent='▶ Resume'
 for(const id of ['find','mode','proto','direction','port204'])$(id).disabled=true
}
function resume(){
 $('replay206').hidden=true
 nodes('#protocol202 button,#stream button,#ports207 button').forEach(b=>b.disabled=false)
 const now=performance.now()
 if(replayEnd)paths=[]
 else for(const p of paths)p.start+=now-pausedAt
 replayEnd=0;frozen=false;$('pause').textContent='Ⅱ　Pause'
 $('again').textContent='↻ Replay 30 s'
 for(const id of ['find','mode','proto','direction','port204'])$(id).disabled=false
 traffic()
}
$('pause').onclick=()=>frozen?resume():freeze()
$('again').onclick=()=>{
 if(replayEnd){resume();return}
 if(!data?.last)return
 const end=data.last[0],list=packets.filter(p=>end-p.t<=30).slice(0,120).reverse()
 if(!list.length){$('coverage').textContent='No matching connections in the last 30 seconds.';return}
 freeze();const now=performance.now()
 paths=list.map((p,i)=>({...p,start:now+(p.t-list[0].t)*240+i*10}))
 replayEnd=paths.at(-1).start+duration
 $('coverage').textContent='REPLAY　/　'+list.length+' recent records · compressed time · live collection continues'
 $('again').textContent='Return to live'
 setupFlow(now)
}
for(const id of ['proto','direction','port204','mode','find'])$(id).oninput=()=>traffic(true)
function syncMotion205(){
 $('again').hidden=reduced.matches
 $('motion').disabled=reduced.matches
 $('motion').textContent=reduced.matches?'Motion reduced':mapStopped?'Start motion':'Pause motion'
 if(reduced.matches){
  if(animationId)cancelAnimationFrame(animationId)
  animationId=0
  if(replayEnd)resume()
  if(scene&&tab===3)paint(performance.now())
 }else wakeFlow()
}
window.addEventListener('resize',()=>{if(frozen&&tab===3)setupFlow(pausedAt)})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){stopPlay();if(animationId)cancelAnimationFrame(animationId);animationId=0}
 else if(frozen&&!replayEnd&&tab===3)setupFlow(pausedAt)
})
let selectedIP='',mapStopped=false
const opened=new Set()
function make(tag,text,cls){
 const el=document.createElement(tag)
 if(text!==undefined)el.textContent=text
 if(cls)el.className=cls
 return el
}
function ipButton(ip){
 const el=make('button',ip,'ip')
 el.title='Inspect '+ip
 el.onclick=()=>{
  selectedIP=ip
  $('ipcontext').textContent='Looking up local address information…'
  fetch('/address?ip='+encodeURIComponent(ip)).then(r=>r.json()).then(meta=>{
   if(selectedIP===ip)$('ipcontext').textContent=[meta.scope,...meta.labels,'Offline lookup'].join(' · ')
  }).catch(()=>{$('ipcontext').textContent='Address classification unavailable'})
  $('iptitle').textContent=ip
  describeIP()
  $('inspector').showModal();tick()
 }
 return el
}
$('dismiss').onclick=()=>$('inspector').close()
$('focusip').onclick=()=>{
 $('inspector').close()
 if(frozen)resume()
 $('port204').value=''
 for(const id of ['mode','proto','direction'])$(id).selectedIndex=0
 $('find').value=selectedIP
 switchTo(3);traffic(true)
}
function describeIP(){
 const ip=selectedIP,box=$('details'),now=data.last[0]
 const sockets=data.activity.rows.filter(r=>r[2]===ip||r[4]===ip)
 const events=data.events.filter(r=>r[4]==='Firewall'&&now-r[1]<=300&&r[3].split(/\s+/).some(s=>s.includes(':')&&s.slice(0,s.lastIndexOf(':'))===ip))
 const allowed=events.filter(r=>r[2]==='Allowed').length
 box.replaceChildren(make('p',(ip.includes(':')?'IPv6':'IPv4')+' · '+sockets.length+' established TCP sockets'),make('h2','Current applications'))
 if(events.length)box.append(make('p','Seen in retained window '+clock(events.at(-1)[1])+' – '+clock(events[0][1])))
 if(!sockets.length)box.append(make('p','No current TCP match.'))
 for(const [name,pid,local,lp,peer,rp] of sockets.slice(0,12))box.append(make('p',name+' · PID '+(pid||'—')+' · Local '+lp+' → peer '+rp))
 if(sockets.length>12)box.append(make('p','Showing 12 of '+sockets.length+' sockets.'))
 box.append(make('h2','Retained firewall records · 5 min'),make('p',allowed+' allowed · '+(events.length-allowed)+' blocked'))
 for(const r of events.slice(0,6))box.append(make('p',clock(r[1])+' · '+r[2]+' · '+r[3]))
}
function wideState(){
 const on=document.fullscreenElement===$('traffic')||$('traffic').classList.contains('wide')
 $('wide').textContent=on?'Exit full screen':'⛶ Full screen'
 document.body.classList.toggle('locked',on)
 requestAnimationFrame(()=>{if(tab===3)setupFlow(frozen&&!replayEnd?pausedAt:performance.now())})
}
$('wide').onclick=async()=>{
 const panel=$('traffic')
 if(document.fullscreenElement)await document.exitFullscreen()
 else if(panel.classList.contains('wide'))panel.classList.remove('wide')
 else try{await panel.requestFullscreen()}catch{panel.classList.add('wide')}
 wideState()
}
document.addEventListener('fullscreenchange',wideState)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('inspector').open&&$('traffic').classList.contains('wide')){
  $('traffic').classList.remove('wide');wideState()
 }
})
function activeRows(){return data.activity.rows.filter(r=>!r[6])}
function groups(rows){
 const result=new Map()
 for(const r of rows){
  if(!result.has(r[0]))result.set(r[0],[])
  result.get(r[0]).push(r)
 }
 return [...result].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]))
}
function applications(){
 bandwidth()
 const a=data.activity,q=$('appquery').value.trim().toLowerCase()
 const list=groups(activeRows().filter(r=>r.slice(0,6).join(' ').toLowerCase().includes(q)))
 $('appsummary').textContent=a.error||list.length+(list.length===1?' application · ':' applications · ')+list.reduce((n,[,rows])=>n+rows.length,0)+' matching sockets · '+clock(a.at)
 const c=$('trend'),w=c.clientWidth,h=70,d=devicePixelRatio||1,ctx=c.getContext('2d')
 c.width=w*d;c.height=h*d;ctx.scale(d,d)
 const max=Math.max(1,...a.history.map(r=>r[1]))
 a.history.forEach((r,i)=>{ctx.fillStyle=i===a.history.length-1?'#ff935d':'#965336';const height=2+60*r[1]/max;ctx.fillRect((30-a.history.length+i)*w/30,h-height,w/30-3,height)})
 const box=$('applist')
 const focus=box.contains(document.activeElement)?document.activeElement.closest('details')?.querySelector('strong')?.textContent:null
 box.replaceChildren()
 if(!list.length)box.append(make('p','No matching non-loopback connections.'))
 for(const [name,rows] of list){
  const item=make('details'),summary=make('summary')
  summary.append(make('strong',name),make('span',rows.length+' sockets'),make('span',new Set(rows.map(r=>r[4])).size+' peers'),make('span','+'+(a.new[name]||0)+' new / min'))
  item.append(summary);item.open=opened.has(name)
  summary.onclick=()=>{if(item.open)opened.delete(name);else opened.add(name)}
  for(const [,pid,local,port,peer,remote] of rows){
   const line=make('div',undefined,'socket')
   line.append('PID '+(pid||'—')+'　',ipButton(local),' : '+port+' → ',ipButton(peer),' : '+remote)
   item.append(line)
  }
  box.append(item)
  if(name===focus)summary.focus({preventScroll:true})
 }
}
$('appquery').oninput=applications
$('motion').textContent=mapStopped?'Start motion':'Pause motion'
$('motion').onclick=()=>{
 mapStopped=!mapStopped
 $('motion').textContent=mapStopped?'Start motion':'Pause motion'
 motion16()
}
let lastMap=''
const pinned206=new Map()
let arranging206=false,drag206=null
$('move206').onclick=()=>{
 arranging206=!arranging206
 $('move206').setAttribute('aria-pressed',String(arranging206))
 $('move206').textContent=arranging206?'Finish arranging':'Arrange nodes'
 $('map').classList.toggle('arrange206',arranging206)
 lastMap='';topology()
}
$('reset206').onclick=()=>{pinned206.clear();lastMap='';topology()}
function topology(){
 if(drag206)return
 const allRows=historical?historical[1]:held14||activeRows()
 const tracing=$('topology').classList.contains('tracing')
 const rows=tracing?select14(allRows):allRows,apps=groups(rows).slice(0,tracing?40:7)
 const peers=[...new Set([...apps.map(([,rs])=>rs[0][4]),...apps.flatMap(([,rs])=>rs.map(r=>r[4]))])].slice(0,tracing?100:12)
 // Order peer nodes by the barycenter of their neighboring application rows.
 const centers=new Map(peers.map(ip=>{
  const neighbors=apps.flatMap(([,rs],i)=>rs.some(r=>r[4]===ip)?[i]:[])
  return [ip,neighbors.reduce((a,b)=>a+b,0)/Math.max(1,neighbors.length)]
 }))
 const layout=$('layout20').value
 const fan=new Map(peers.map(ip=>[ip,apps.filter(([,rs])=>rs.some(r=>r[4]===ip)).length]))
 const rank=ip=>layout==='family'?Number(ip.includes(':')):layout==='fan'?-fan.get(ip):0
 peers.sort((a,b)=>rank(a)-rank(b)||centers.get(a)-centers.get(b)||a.localeCompare(b))
 const udp=data.extra?.udp,box=$('ports18'),stamp=JSON.stringify(udp)
 if(stamp!==box.dataset.state){
  box.dataset.state=stamp;box.replaceChildren()
  $('udp18').firstChild.textContent=udp?'Live UDP bindings · '+udp.total+'  /  up to 24 ports':'UDP inventory unavailable'
  for(const [family,p,n,svc] of udp?.ports||[])row(box,[family,'UDP '+p,svc||'Unassigned',n+' bindings'])
 }
 const visible=apps.map(([name,rs])=>[name,rs.length,[...new Set(rs.map(r=>r[4]))].filter(ip=>peers.includes(ip))])
 const map=$('map')
 map.dataset.layout=layout
 const w=map.clientWidth
 const radial=['ring','star','mesh'].includes(layout)
 const h=Math.max(radial?460:320,peers.length*(radial?54:42),apps.length*(layout==='tree'?124:60))
 $('caption204').textContent=({ring:'Ring · host at centre, applications inside, peers around the rim',mesh:'Mesh · shared TCP peers connect multiple applications',star:'Star · host hub with applications on either side',tree:'Tree · host, applications, then peers by branch',split:w<=650?'Two columns need a wider view · using one peer column':''})[layout]||'TCP relationships · select an application or address'
 $('caption204').textContent+=' · Display layout only. Lines represent observed sockets.'
 $('mapinfo').textContent=(!historical&&data.activity.error)||'Showing '+apps.length+' of '+groups(rows).length+' apps · '+peers.length+' of '+new Set(rows.map(r=>r[4])).size+' peers · '+clock(historical?historical[0]:held14?heldStamp14:data.activity.at)
 const signature=JSON.stringify([visible,rows.map(r=>[r[4],r[5]]),peers,w,layout,eco203(),tracing,reference15?.stamp,!!held14,!!historical])
 if(signature===lastMap){pulse20();return}
 const moving=!arranging206&&!document.hidden&&!mapStopped&&!reduced.matches&&!historical&&!held14
 const previous=new Map()
 if(moving)for(const n of map.querySelectorAll('[data-key17]'))previous.set(n.dataset.key17,n.getAttribute('d')||[parseFloat(n.style.left),parseFloat(n.style.top)])
 lastMap=signature;map.replaceChildren();map.classList.toggle('still',mapStopped||document.hidden||reduced.matches)
 if(!rows.length){pulse20();map.style.height="180px";map.append(make('p','No established non-loopback TCP connections in this sample.'));return}
 map.style.height=h+'px'
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('width',w);svg.setAttribute('height',h);map.append(svg)
 map.classList.toggle('history13',!!historical||!!held14)
 map.classList.remove('focus13')
 const routes=[],labels=[]
 const points=new Map()
 function key206(app,ip){return JSON.stringify([layout,tracing,app,ip])}
 function point206(app,ip,fallback,size){
  const key=key206(app,ip),saved=pinned206.get(key)
  const pt=saved?[saved[0]*w,saved[1]*h]:fallback
  clamp206(pt,w,h,size)
  points.set(key,pt);return pt
 }
 function curve206(a,b){
  return layout==='tree'?('M'+a+' C'+a[0]+','+(a[1]+b[1])/2+' '+b[0]+','+(a[1]+b[1])/2+' '+b):link({source:a,target:b})
 }
 function dragNode(el,app,ip,size){
  if(!arranging206)return
  const key=key206(app,ip),pt=points.get(key)
  el.onclick=e=>e.preventDefault()
  el.title='Drag to move · arrow keys move 12 px'
  function place(x,y){
   pt[0]=x;pt[1]=y;clamp206(pt,w,h,size)
   pinned206.set(key,[pt[0]/w,pt[1]/h])
   if(pinned206.size>500)pinned206.delete(pinned206.keys().next().value)
   el.style.left=pt[0]+'px';el.style.top=pt[1]+'px'
   for(const r of routes){
    if(r.a!==pt&&r.b!==pt)continue
    const curve=curve206(r.a,r.b)
    r.path.setAttribute('d',curve);r.pulse.setAttribute('d',curve)
   }
  }
  el.onkeydown=e=>{
   const delta={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowDown:[0,12],ArrowUp:[0,-12]}[e.key]
   if(delta){e.preventDefault();place(pt[0]+delta[0],pt[1]+delta[1])}
  }
  el.onpointerdown=e=>{
   if(e.button!==0||drag206)return
   el.setPointerCapture(e.pointerId)
   drag206={el,id:e.pointerId,x:e.clientX-pt[0],y:e.clientY-pt[1]}
  }
  el.onpointermove=e=>{
   if(drag206?.el===el&&drag206.id===e.pointerId)place(e.clientX-drag206.x,e.clientY-drag206.y)
  }
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>{if(drag206?.el===el)drag206=null}
 }
 function edge(a,b,app,ip){
  const path=document.createElementNS(svg.namespaceURI,'path')
  const d204=curve206(a,b)
  path.setAttribute('d',d204);path.setAttribute('pathLength','100')
  if(ip&&reference15&&addedPeers15.has(ip))path.classList.add('added16')
  path.dataset.app20=app;path.dataset.peer20=ip||''
  const pulse=path.cloneNode()
  pulse.classList.add('pulse13')
  if(routes.length>=(eco203()?12:36))pulse.classList.add('quiet16')
  pulse.style.animationDelay=-(routes.length%11)*.26+'s'
  const k=JSON.stringify([app,ip])
  path.dataset.key17=k
  const old=previous.get(k)
  if(moving&&routes.length<36){
   for(const part of [path,pulse]){
    if(old&&old!==path.getAttribute('d'))part.animate([{d:'path("'+old+'")'},{d:'path("'+path.getAttribute('d')+'")'}],{duration:420,easing:'ease-out'})
    else if(!old)part.animate([{opacity:0},{}],{duration:350})
   }
  }
  svg.append(path,pulse);routes.push({app,ip,path,pulse,a,b})
 }
 function highlight(el,app,ip){
  el.dataset.key17=JSON.stringify([app,ip,'node']);labels.push({el,app,ip})
  if(tracing&&reference15&&ip&&addedPeers15.has(ip))el.classList.add('newPeer15')
  if(tracing){
   el.title=app?'Trace only '+app:'Show socket details for '+ip
   el.onclick=()=>{
    if(app){$('pick14').value=app;$('filter14').value='';lastMap='';topology()}
    else{$('filter14').value=ip;lastMap='';topology()}
   }
  }
  const show=()=>{
   map.classList.add('focus13')
   const matching=routes.filter(r=>app?r.app===app:r.ip===ip)
   const names=new Set(matching.map(r=>r.app))
   for(const r of routes){
    const hit=names.has(r.app)&&(!ip||!r.ip||r.ip===ip)
    for(const part of [r.path,r.pulse])part.classList.toggle('chosen13',hit)
   }
   for(const n of labels)n.el.classList.toggle('chosen13',n.app?names.has(n.app):matching.some(r=>r.ip===n.ip))
  }
  el.onfocus=el.onmouseenter=show
  el.onblur=el.onmouseleave=()=>{map.classList.remove('focus13');for(const n of labels)n.el.classList.remove('chosen13')}
 }
 function node(el,x,y,size){
  el.style.left=x+'px';el.style.top=y+'px';el.style.width=size+'px';map.append(el)
  if(moving&&el.dataset.key17){
   const old=previous.get(el.dataset.key17)
   if(old===undefined)el.animate([{opacity:0,scale:'.96'},{opacity:1,scale:'1'}],{duration:340})
   else if(old[1]!==y||old[0]!==x)el.animate([{translate:(old[0]-x)+'px '+(old[1]-y)+'px'},{translate:'0 0'}],{duration:420,easing:'ease-out'})
  }
 }
 const geo=positions204(layout,w,h,apps.length,peers.length)
 const peerPoints=peers.map((ip,i)=>point206(null,ip,geo.peer(i),geo.peerSize))
 node(make('div','Host','hostnode'),...geo.host,geo.hostSize)
 visible.forEach(([name,count,keys],i)=>{
  const pt=point206(name,null,geo.app(i),geo.appSize),el=make('button',name+' · '+count,'appnode')
  el.title=name+' · Show current sockets'
  el.onclick=()=>{opened.add(name);$('appquery').value=name;switchTo(5)}
  highlight(el,name,null);node(el,...pt,geo.appSize);edge(geo.host,pt,name,null);dragNode(el,name,null,geo.appSize)
  for(const key of keys)edge(pt,peerPoints[peers.indexOf(key)],name,key)
 })
 peers.forEach((ip,i)=>{
  const el=ipButton(ip);highlight(el,null,ip)
  const ports=[...new Set(rows.filter(r=>r[4]===ip).map(r=>r[5]))]
  el.title=ip+' · TCP ports '+ports.join(', ');el.setAttribute('aria-label',el.title)
  el.textContent=ip+' :'+ports[0]+(ports.length>1?' +'+(ports.length-1):'')
  node(el,...peerPoints[i],geo.peerSize);dragNode(el,null,ip,geo.peerSize)
 })
 pulse20()
}
function bandwidth(){
 const r=data.rates,box=$('rates')
 const fresh=r.at&&Date.now()/1000-r.at<9
 $('rateStatus').textContent=fresh?'● Live · '+clock(r.at):r.at?'Stale · waiting for samples':r.status
 box.replaceChildren()
 if(!fresh)return
 const max=Math.max(.01,...r.apps.map(a=>a[1]+a[2]))
 for(const [name,rx,tx,tcp,udp] of r.apps){
  const line=make('div',undefined,'meterRow')
  line.append(make('strong',name),make('b','↓ '+rx.toFixed(2)),make('em','↑ '+tx.toFixed(2)),make('small','TCP '+tcp.toFixed(2)+' / UDP '+udp.toFixed(2)))
  const bar=make('div',undefined,'rateBar')
  bar.style.background='linear-gradient(to right,#78dcb0 '+rx/max*100+'%,#ff935d '+rx/max*100+'% '+(rx+tx)/max*100+'%,#333337 0)'
  line.append(bar);box.append(line)
 }
 if(!r.apps.length)box.append(make('p','No non-loopback bytes observed this interval.'))
}
function breakdown(){
 const a=data.traffic
 $('scope').textContent=a.count+' firewall records in the selected window · '+(data.capped?'2,000-event retention limit reached. ':'')+'Port labels are conventional service names. Peer counts exclude unknown directions.'
 $('charts').replaceChildren()
 for(const [label,key] of [['Protocols','protocols'],['Direction','directions'],['Destination ports','ports'],['Most frequent peers','peers'],['Blocked peers','blocked']]){
  const box=make('article');box.append(make('h2',label))
  const items=a[key]
  if(!items.length)box.append(make('p','No matching records.'))
  for(const [name,total] of items){
   const line=make('div',undefined,'rank')
   const bar=make('div');bar.style.width=100*total/items[0][1]+'%';bar.style.background=key==='blocked'?'#fe7888':'#ff935d'
   line.append(key==='peers'||key==='blocked'?ipButton(name):make('span',name),make('strong',total),bar);box.append(line)
  }
  $('charts').append(box)
 }
}
let timeline=[],historical=null,playTimer=null,loadID=0
function stopPlay(){
 clearInterval(playTimer);playTimer=null;$('play').textContent='Play history'
}
function selectFrame(i){
 if(!timeline.length)return
 $('scrub').value=i;historical=timeline[i];held14=null
 $('when').textContent='HISTORY · '+new Date(historical[0]*1000).toLocaleString()+' · '+(i+1)+' / '+timeline.length+' · Node details open current activity.'
 topology()
}
async function loadHistory(before){
 stopPlay()
 const id=++loadID
 $('when').textContent='Loading snapshots…'
 try{
  const res=await fetch('/frames'+(before?'?before='+before:''))
  if(!res.ok)throw Error()
  const result=await res.json()
  if(id!==loadID)return
  if(before&&!result.length){$('older').disabled=true;$('when').textContent='No earlier snapshots retained.';return}
  timeline=result
  $('scrub').max=Math.max(0,result.length-1)
  $('scrub').disabled=$('play').disabled=!result.length
  $('older').disabled=result.length<120
  if(before)selectFrame(0)
  else{
   historical=null;held14=null;$('scrub').value=$('scrub').max
   $('when').textContent='LIVE · '+result.length+' recent frames loaded · About 15 s per snapshot'
   if(tab===6&&data?.view==='topology')topology()
  }
 }catch{$('when').textContent='Could not load local history.'}
}
$('play').onclick=()=>{
 if(playTimer){stopPlay();return}
 if(!timeline.length)return
 let i=historical?Number($('scrub').value):0
 if(i===timeline.length-1)i=0
 selectFrame(i);$('play').textContent='Pause history'
 playTimer=setInterval(()=>{if(++i>=timeline.length){stopPlay();return}selectFrame(i)},1100)
}
$('scrub').oninput=()=>{stopPlay();selectFrame(Number($('scrub').value))}
$('older').onclick=()=>{if(timeline.length)loadHistory(timeline[0][0]-1)}
$('latest').onclick=()=>loadHistory()
const reportCSS=`
#sheet{background:white;color:#18252c;padding:32px;font:14px/1.55 'Segoe UI',sans-serif;overflow-wrap:anywhere;text-align:left}
#sheet h1{font-size:29px;margin:22px 0 5px;letter-spacing:-1px}
#sheet h2{font-size:16px;padding-top:16px;border-top:1px solid #c3ced3;margin-top:22px}
#sheet p{color:#33424e;white-space:pre-wrap;font-size:14px}
#sheet header{padding:0 0 10px;background:white;color:#9b441a;border-bottom:3px solid #cb5726;font-weight:700;letter-spacing:1.4px;font-size:11px}
#sheet footer{display:block;font-size:11px;color:#516371;padding-top:16px;border-top:1px solid #c3ced3}
#sheet section{margin:14px 0;padding-left:14px;border-left:3px solid #ccdbdf;break-inside:avoid}
#sheet strong{font-size:14px;letter-spacing:0}
@page{size:A4;margin:16mm}
`
const rs=make('style',reportCSS);document.head.append(rs)
let reportName=''
function report(ticket){
 const sheet=$('sheet'),date=s=>new Date(s*1000).toLocaleString()
 reportName='LC-'+String(ticket.id).padStart(5,'0')
 sheet.replaceChildren(make('header','LABCURRENT    /    LOCAL INCIDENT RECORD'),make('h1',reportName+' · '+ticket.severity+' severity'),
  make('strong',ticket.state+'   /   '+data.host),make('p','Opened '+date(ticket.created)+'\nLast update '+date(ticket.history.at(-1)[0])),
  make('h2','Event evidence'),make('p',ticket.detail),make('h2','Latest analyst note'),make('p',ticket.history.at(-1)[3]),
  make('h2','Investigation timeline'))
 for(const [time,sev,state,note] of ticket.history){
  const entry=make('section')
  entry.append(make('strong',date(time)+' · '+sev+' · '+state),make('p',note));sheet.append(entry)
 }
 sheet.append(make('footer','Private · '+reportName+' · Generated '+new Date().toLocaleString()+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone))
 $('report').showModal()
}
$('closeReport').onclick=()=>$('report').close()
$('print').onclick=()=>window.print()
$('downloadReport').onclick=()=>{
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>'+reportName+'</title><style>'+reportCSS+'</style>'+$('sheet').outerHTML+'</html>'
 const a=make('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=reportName+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
let held14=null,heldStamp14=0,zoom14=1,drag14=null
const topo14=$('topology'),pan14=$('pan14')
function select14(all){
 const pick=$('pick14'),wanted=pick.value,q=$('filter14').value.trim().toLowerCase()
 const names=[...new Set(all.map(r=>r[0]).concat(wanted?[wanted]:[]))].sort()
 if(JSON.stringify(names)!==pick.dataset.names){
  pick.dataset.names=JSON.stringify(names)
  pick.replaceChildren(new Option('All applications',''),...names.map(n=>new Option(n,n)))
  pick.value=wanted
 }
 const matches=all.filter(r=>(!wanted||r[0]===wanted)&&(!q||r[4].toLowerCase().includes(q)||String(r[5])===q))
 diff15(all,wanted,q)
 $('freeze14').disabled=!!historical
 $('freeze14').textContent=held14?'Resume live':'Freeze sample'
 $('read14').textContent=(historical?'Historical':held14?'Frozen':'Live')+' · '+matches.length+' TCP sockets · '+new Set(matches.map(r=>r[4])).size+' peers'+((wanted||q)&&matches.length?'   /   '+matches.slice(0,3).map(r=>r[0]+' ['+r[1]+']  '+r[3]+' → '+r[4]+' : '+r[5]).join('   ·   '):'   /   Select a node to filter. Drag to pan.')
 return matches
}
function zoomTrace14(factor){
 zoom14=Math.min(3,Math.max(1,factor))
 $('map').style.width=(zoom14*100)+'%'
 $('fit14').textContent=Math.round(zoom14*100)+'%'
 if(tab===6&&data?.view==='topology'){lastMap='';topology()}
}
function leave14(){
 topo14.classList.remove('tracing')
 $('trace14').textContent='Full screen trace'
 reference15=null;held14=null;drag14=null;document.body.classList.remove('locked')
 $('filter14').value='';$('pick14').value=''
 if(document.fullscreenElement===topo14)document.exitFullscreen().catch(()=>{})
 zoomTrace14(1)
}
async function enter14(){
 if(topo14.classList.contains('tracing'))return leave14()
 topo14.classList.add('tracing');$('trace14').textContent='Exit trace'
 try{await topo14.requestFullscreen()}catch{}
 document.body.classList.add('locked')
 zoomTrace14(1)
}
$('trace14').onclick=enter14
$('jump14').onclick=()=>{switchTo(6);enter14()}
$('freeze14').onclick=()=>{
 held14=held14?null:activeRows();heldStamp14=data.activity.at
 $('when').textContent=held14?'FROZEN · '+clock(heldStamp14):'LIVE · current sockets'
 topology()
}
$('pick14').onchange=$('filter14').oninput=()=>{if(data?.view==='topology')topology()}
$('more14').onclick=()=>zoomTrace14(zoom14+.25)
$('less14').onclick=()=>zoomTrace14(zoom14-.25)
$('fit14').onclick=()=>{pan14.scrollTo(0,0);zoomTrace14(1)}
document.addEventListener('fullscreenchange',()=>{
 if(document.fullscreenElement===topo14)requestAnimationFrame(()=>zoomTrace14(zoom14))
 else if(topo14.classList.contains('tracing'))leave14()
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&topo14.classList.contains('tracing'))leave14()})
pan14.onpointerdown=e=>{
 if(!topo14.classList.contains('tracing')||e.target.closest('button'))return
 drag14=[e.clientX,e.clientY,pan14.scrollLeft,pan14.scrollTop]
 pan14.setPointerCapture(e.pointerId)
}
pan14.onpointermove=e=>{if(drag14)pan14.scrollTo(drag14[2]+drag14[0]-e.clientX,drag14[3]+drag14[1]-e.clientY)}
pan14.onlostpointercapture=pan14.onpointercancel=pan14.onpointerup=()=>drag14=null
let reference15=null,addedPeers15=new Set()
function current15(){return historical?historical[1]:held14||activeRows()}
function diff15(all,app,q){
 const reference=reference15
 $('drop15').hidden=$('diff15').hidden=!reference
 $('pin15').textContent=reference?'Replace reference':'Pin reference'
 if(!reference){$('change15').textContent='Compare two samples in this trace.';return}
 const build=rows=>new Map(rows.filter(r=>(!app||r[0]===app)&&(!q||r[4].toLowerCase().includes(q)||String(r[5])===q)).map(r=>[JSON.stringify(r.slice(0,6)),r]))
 const before=build(reference.rows),now=build(all)
 const difference=(a,b)=>[...a].filter(([key])=>!b.has(key)).map(([,r])=>r)
 const plus=difference(now,before),minus=difference(before,now)
 const oldPeers=new Set(reference.rows.map(r=>r[4]))
 addedPeers15=new Set(all.filter(r=>!oldPeers.has(r[4])).map(r=>r[4]))
 $('change15').textContent='Reference '+new Date(reference.stamp*1000).toLocaleString()+'   /   +'+plus.length+' added   −'+minus.length+' missing   ·   '+(now.size-plus.length)+' unchanged'
 const entries=[...plus.map(r=>['Added',r]),...minus.map(r=>['Missing',r])]
 $('delta15').replaceChildren(...entries.slice(0,100).map(([state,r])=>item10('div',state+' · '+r[0]+' · PID '+r[1]+' · '+r[2]+' : '+r[3]+' → '+r[4]+' : '+r[5])))
 if(!entries.length)$('delta15').textContent='No socket changes for this selection.'
 if(entries.length>100)$('delta15').append(item10('p','Showing the first 100 changes.'))
}
$('pin15').onclick=()=>{
 if(data?.view!=='topology')return
 reference15={stamp:historical?historical[0]:held14?heldStamp14:data.activity.at,rows:current15().map(r=>r.slice())}
 lastMap='';topology()
}
$('drop15').onclick=()=>{reference15=null;lastMap='';topology()}
$('reset15').onclick=()=>{$('pick14').value='';$('filter14').value='';zoomTrace14(1)}

function motion16(){ $('map').classList.toggle('still',mapStopped||document.hidden||reduced.matches) }
document.addEventListener('visibilitychange',motion16)
reduced.addEventListener('change',motion16)


pan14.addEventListener('wheel',e=>{
 if(!e.ctrlKey||!topo14.classList.contains('tracing'))return
 e.preventDefault()
 const x=e.clientX-pan14.getBoundingClientRect().left
 const ratio=(x+pan14.scrollLeft)/Math.max(1,pan14.scrollWidth)
 zoomTrace14(zoom14*(e.deltaY<0?1.15:1/1.15))
 pan14.scrollLeft=pan14.scrollWidth*ratio-x
},{passive:false})


$('layout20').onchange=()=>{lastMap='';topology()}
let pulseAt20=0,previous20=new Set()
function pulse20(){
 const a=data.activity,live=!historical&&!held14,flag=live&&a.at!==pulseAt20
 const current=new Set(activeRows().map(r=>JSON.stringify([r[0],r[4]])))
 const fresh=data.rates?.at&&Date.now()/1000-data.rates.at<9
 const totals202=[['TCP',0],['UDP',0]]
 if(live&&fresh)for(const r of data.rates.apps){totals202[0][1]+=r[3];totals202[1][1]+=r[4]}
 bands202($('transport202'),live&&fresh?totals202:[],false)
 const rates=new Map((fresh?data.rates.apps:[]).map(([name,rx,tx,tcp])=>[name,tcp]))
 const paths=nodes('#map path.pulse13')
 const liveMap=live&&flag&&!mapStopped&&!reduced.matches&&!document.hidden
 let count=0
 for(const p of paths){
  const {app20:name,peer20:ip}=p.dataset
  const arrived=ip&&flag&&previous20.size&&!previous20.has(JSON.stringify([name,ip]))
  const active=live&&!ip&&rates.get(name)>0
  p.classList.toggle('moving20',!!(live&&(active||arrived)))
  if(arrived){
   count++
   if(liveMap&&count<=10){
    const node=nodes('#map button[data-key17]').find(n=>n.dataset.key17===JSON.stringify([null,ip,'node']))
    if(node)node.animate([{boxShadow:'0 0 0 0 #7ddbc195'},{boxShadow:'0 0 0 9px #7ddbc100'}],{delay:1000+Math.min(7,count-1)*55,duration:750,easing:'ease-out'})
   }
  }
  if(arrived){
   p.style.animationDelay=(Math.min(7,count-1)*55)+'ms'
   if(liveMap&&count<=12&&!eco203()){
    const edge=p.previousElementSibling
    if(edge)edge.animate([{stroke:'#66e2c5',strokeWidth:3,opacity:1},{strokeWidth:1,opacity:.6}],{duration:1050,easing:'ease-out'})
   }
  }
  if(!active){p.style.strokeWidth=p.style.strokeDasharray=p.style.animationDuration=""}
  if(active){
   const strength=Math.min(1,Math.log10(1+rates.get(name))/5)
   p.style.strokeWidth=2+strength*2
   p.style.strokeDasharray=(4+10*strength)+' '+(96-10*strength)
  }
  if(active){
   const seconds=Math.max(1.1,3.6-Math.log10(1+rates.get(name))*.7)
   const anim=p.getAnimations?.().find(x=>x.animationName==='route13')
   if(anim&&typeof anim.updatePlaybackRate==='function')anim.updatePlaybackRate(3/seconds)
   else p.style.animationDuration=seconds+'s'
  }
 }
 if(flag){pulseAt20=a.at;previous20=current}
 $('motionKey20').textContent=live?(fresh?'Flow on host links reflects application TCP rate':'TCP connections · Waiting for rate measurements')+' · '+count+' new visible links':'Snapshot · motion suspended'
}

function bands202(box,items,filter){
 const total=items.reduce((n,r)=>n+r[1],0)
 const names=items.map(r=>r[0])
 if(filter&&$('proto').selectedIndex&&!names.includes($('proto').value))items.push([$('proto').value,0])
 const key=items.map(r=>r[0]).join()
 if(box.dataset.key!==key){
  box.replaceChildren();box.dataset.key=key
  for(const [name] of items){
   const item=make(filter?'button':'div')
   item.style.setProperty('--ink202',colors[name]||colors.Other)
   item.append(make('strong',name),make('span'),make('i'))
   if(filter)item.onclick=()=>{
    const sel=$('proto');sel.value=sel.value===name?'All protocols':name
    traffic(true)
   }
   box.append(item)
  }
 }
 box.hidden=!items.length
 for(const [i,[name,n]] of items.entries()){
  const item=box.children[i]
  item.children[1].textContent=filter?n+' records':rate20(n)
  item.lastChild.style.transform='scaleX('+(total?n/total:0)+')'
  if(filter){item.disabled=frozen;item.setAttribute('aria-pressed',String($('proto').value===name))}
 }
}

// IANA protocol numbers, https://www.iana.org/assignments/protocol-numbers/
const names203={"0": "HOPOPT", "1": "ICMP", "2": "IGMP", "3": "GGP", "4": "IPv4", "5": "ST", "6": "TCP", "7": "CBT", "8": "EGP", "9": "IGP", "10": "BBN-RCC-MON", "11": "NVP-II", "12": "PUP", "13": "ARGUS (deprecated)", "14": "EMCON", "15": "XNET", "16": "CHAOS", "17": "UDP", "18": "MUX", "19": "DCN-MEAS", "20": "HMP", "21": "PRM", "22": "XNS-IDP", "23": "TRUNK-1", "24": "TRUNK-2", "25": "LEAF-1", "26": "LEAF-2", "27": "RDP", "28": "IRTP", "29": "ISO-TP4", "30": "NETBLT", "31": "MFE-NSP", "32": "MERIT-INP", "33": "DCCP", "34": "3PC", "35": "IDPR", "36": "XTP", "37": "DDP", "38": "IDPR-CMTP", "39": "TP++", "40": "IL", "41": "IPv6", "42": "SDRP", "43": "IPv6-Route", "44": "IPv6-Frag", "45": "IDRP", "46": "RSVP", "47": "GRE", "48": "DSR", "49": "BNA", "50": "ESP", "51": "AH", "52": "I-NLSP", "53": "SWIPE (deprecated)", "54": "NARP", "55": "Min-IPv4", "56": "TLSP", "57": "SKIP", "58": "ICMPv6", "59": "IPv6-NoNxt", "60": "IPv6-Opts", "62": "CFTP", "64": "SAT-EXPAK", "65": "KRYPTOLAN", "66": "RVD", "67": "IPPC", "69": "SAT-MON", "70": "VISA", "71": "IPCV", "72": "CPNX", "73": "CPHB", "74": "WSN", "75": "PVP", "76": "BR-SAT-MON", "77": "SUN-ND", "78": "WB-MON", "79": "WB-EXPAK", "80": "ISO-IP", "81": "VMTP", "82": "SECURE-VMTP", "83": "VINES", "84": "IPTM", "85": "NSFNET-IGP", "86": "DGP", "87": "TCF", "88": "EIGRP", "89": "OSPFIGP", "90": "Sprite-RPC", "91": "LARP", "92": "MTP", "93": "AX.25", "94": "IPIP", "95": "MICP (deprecated)", "96": "SCC-SP", "97": "ETHERIP", "98": "ENCAP", "100": "GMTP", "101": "IFMP", "102": "PNNI", "103": "PIM", "104": "ARIS", "105": "SCPS", "106": "QNX", "107": "A/N", "108": "IPComp", "109": "SNP", "110": "Compaq-Peer", "111": "IPX-in-IP", "112": "VRRP", "113": "PGM", "115": "L2TP", "116": "DDX", "117": "IATP", "118": "STP", "119": "SRP", "120": "UTI", "121": "SMP", "122": "SM (deprecated)", "123": "PTP", "124": "ISIS over IPv4", "125": "FIRE", "126": "CRTP", "127": "CRUDP", "128": "SSCOPMCE", "129": "IPLT", "130": "SPS", "131": "PIPE", "132": "SCTP", "133": "FC", "134": "RSVP-E2E-IGNORE", "135": "Mobility Header", "136": "UDPLite", "137": "MPLS-in-IP", "138": "manet", "139": "HIP", "140": "Shim6", "141": "WESP", "142": "ROHC", "143": "Ethernet", "144": "AGGFRAG", "145": "NSH", "146": "Homa", "147": "BIT-EMU", "255": "Reserved", "253": "Experimental 253", "254": "Experimental 254"}
const lookup203=new Map(Object.values(names203).map(n=>[n.toUpperCase(),n]))
const known203=new Set([...$('proto').options].map(o=>o.value))
function resolve203(token){
 const raw=token.toUpperCase()
 if(['ICMP6','ICMPV6','IPV6-ICMP'].includes(raw))return 'ICMPv6'
 return (Object.hasOwn(names203,raw)?names203[raw]:null)||lookup203.get(raw)||(/^\d+$/.test(raw)?'IP '+raw:raw||'Other')
}
// Adapted from D3 ease 3.0.1 sinInOut, see THIRD-PARTY.txt.
function sin203(t){return (1-Math.cos(Math.PI*t))/2}

// Geometry changes placement only. Never add links to complete a shape.
function positions204(layout,w,h,na,np){
 const mid=[w/2,h/2],pos=(i,n)=>h*(i+.5)/Math.max(1,n)
 const pair=(i,n,x,lo=0,hi=h)=>{
  const count=Math.ceil((n-i%2)/2)
  return [w*(i%2?1-x:x),lo+(hi-lo)*(Math.floor(i/2)+.5)/count]
 }
 const standard={host:mid,hostSize:.12*w,appSize:.18*w,peerSize:.233*w}
 if(layout==='ring'){
  const arc=(i,n,rx,ry)=>{
   const [,y]=pair(i,n,0)
   const f=2*y/h-1
   const target=rx*Math.sqrt(1-(rx>.3?.37:.40)*f*f)
   return [w*(.5+(i%2?1:-1)*target),h*(.5+f*ry)]
  }
  return {...standard,app:i=>arc(i,na,.177,.33),peer:i=>arc(i,np,.405,.485),hostSize:.085*w,peerSize:.177*w,appSize:.116*w}
 }
 if(layout==='star')return {...standard,app:i=>pair(i,na,.335),peer:i=>pair(i,np,.12)}
 if(layout==='mesh')return {...standard,host:[.5*w,26],app:i=>pair(i,na,.15,54,h),peer:i=>[.5*w,56+(h-56)*(i+.5)/np],peerSize:.32*w,appSize:.245*w}
 if(layout==='tree')return {...standard,host:[.5*w,26],hostSize:.17*w,app:i=>pair(i,na,.28,54,h*.5),peer:i=>pair(i,np,.26,h*.5+15,h),appSize:.36*w,peerSize:.425*w}
 const mirror=layout==='mirror',split=layout==='split'&&w>650
 return {...standard,host:[w*(mirror?.91:.09),h/2],hostSize:.17*w,appSize:.26*w,peerSize:w*(split?.2:.34),app:i=>[w*(mirror?.59:.41),pos(i,na)],peer:i=>split?pair(i,np,.12).map((v,j)=>j?v:w*(i%2?.89:.65)):[w*(mirror?.18:.82),pos(i,np)]}
}

function clamp206(point,w,h,size){
 point[0]=Math.max(size/2,Math.min(w-size/2,point[0]))
 point[1]=Math.max(22,Math.min(h-22,point[1]))
 return point
}

function paintPorts207(bins,exact){
 const rows=[...bins].map(([port,[ok,blocked]])=>({port,ok,blocked,total:ok+blocked})).sort((a,b)=>b.total-a.total||Number(a.port)-Number(b.port)).slice(0,8)
 const box=$('ports207')
 const sig=JSON.stringify([rows,exact])
 if(box.dataset.key===sig)return
 box.dataset.key=sig
 const prev=new Map([...box.children].map(b=>[b.dataset.port,b]))
 if(!rows.length){box.textContent='No port records for this selection.';return}
 box.replaceChildren(...rows.map(({port,blocked,total})=>{
  const b=prev.get(port)||make('button')
  b.dataset.port=port
  b.setAttribute('aria-pressed',String(exact===port))
  if(!b.children.length)b.append(make('strong','Port '+port),make('i'),make('span'))
  const bar=b.children[1]
  bar.style.background='linear-gradient(90deg,#fc7286 '+blocked/total*100+'%,#63cda9 0)'
  bar.style.transform='scaleX('+total/rows[0].total+')'
  b.lastChild.textContent=blocked+' blocked / '+total
  b.onclick=()=>{if(!frozen){$('port204').value=$('port204').value===port?'':port;traffic(true)}}
  return b
 }))
}
