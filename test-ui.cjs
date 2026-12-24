const fs=require('node:fs'),assert=require('node:assert/strict')
const flow=fs.readFileSync('flow.js','utf8'),ui=fs.readFileSync('ui.js','utf8')
const replayEnd=0,duration=2600,reduced={matches:false}
let paths=[],lines=0,dots=0
const ctx=new Proxy({lineTo(){lines++},arc(x,y,r){assert(Number.isFinite(x+y+r));if(r<=3)dots++}},{get:(o,k)=>o[k]||(()=>{})})
const scene={ctx,base:{},w:800,h:400,x:80,mid:400,route:p=>({blocked:p.blocked,a:20,b:30,gate:200})}
const eco203=()=>false;const draw=eval(flow.slice(flow.indexOf("function sin203"))+";"+ui.slice(ui.indexOf('function cubicOut'),ui.indexOf('function cubicInOut'))+flow.slice(flow.indexOf('function point('),flow.indexOf('let animationId'))+';paint')
for(const blocked of [true,false]){
 paths=[{start:0,blocked,color:'red'}];lines=dots=0
 draw(1500);if(blocked)assert.equal(lines,5);else assert.ok(lines>2);assert.equal(dots>0,!blocked)
 draw(2601);assert.equal(paths.length,0)
}
let bars209=0,arrows209=0
ctx.fillRect=()=>bars209++
ctx.rotate=()=>arrows209++
paths=[{start:0,blocked:true,color:'red'}];draw(1500)
assert.equal(bars209,3);assert.equal(arrows209,0)
paths=[{start:0,blocked:false,color:'green'}];draw(1800)
assert.equal(arrows209,1);assert.equal(bars209,3)
reduced.matches=true;paths=[{start:0}];draw(200);assert.equal(paths.length,0)
console.log('Canvas decisions, expiry and reduced motion passed')

const parse=eval(ui.slice(ui.indexOf("function parse203"),ui.indexOf("let import203"))+";parse203")
assert.deepEqual(parse("#Fields: cs-method sc-status s-port\nGET 200 443\nGET 200 443\nPOST 401 80\n<script> 600 0"),[["GET · 200 · port 443",2],["POST · 401 · port 80",1]])
assert.deepEqual(parse("GET 200"),[])
const protocols=eval(flow.slice(flow.indexOf("const names203="),flow.indexOf("const known203"))+flow.slice(flow.indexOf("function resolve203"))+";resolve203")
for(const [num,label] of [["6","TCP"],["17","UDP"],["58","ICMPv6"],["132","SCTP"],["199","IP 199"]])assert.equal(protocols(num),label)
const prefs206={getItem:()=>"4,0,3,1,2"},widgets18=[1,2,3,4,5]
const order=eval(ui.slice(ui.indexOf("function sort203"),ui.indexOf("function eco203"))+";sort203")
assert.deepEqual(order(),[4,0,3,1,2])
prefs206.getItem=()=>"0,0,3,1,2"
assert.deepEqual(order(),[0,1,2,3,4])
console.log("Protocol labels, W3C aggregation and dashboard order passed")
const positions=eval(flow.slice(flow.indexOf('function positions204'))+';positions204')
for(const type of ['ring','mesh','tree','star','mirror','split','group','family','fan']){
 for(const [na,np] of [[1,1],[3,8],[7,12],[40,100]]){
  const w=950,h=Math.max(460,54*np,124*na)
  const g=positions(type,w,h,na,np)
  const rects=[[g.host,g.hostSize],...Array.from({length:na},(_,i)=>[g.app(i),g.appSize]),...Array.from({length:np},(_,i)=>[g.peer(i),g.peerSize])]
  rects.forEach(([[x,y],size],i)=>{
   assert(x>=size/2-1&&x<=w-size/2+1&&y>=16&&y<=h-16,type+' bounds')
   for(const [[a,b],width] of rects.slice(0,i))assert(Math.abs(y-b)>=34||Math.abs(x-a)+1>=(width+size)/2,type+' overlap')
  })
 }
}
console.log('Nine layouts passed placement checks')

const move=eval(ui.slice(ui.indexOf('function move204'),ui.indexOf('function nearest206'))+';move204')
const items=[0,1,2,3,4]
move(items,0,1);assert.deepEqual(items,[1,0,2,3,4])
move(items,1,-1);move(items,0,-1);assert.deepEqual(items,[0,1,2,3,4])
console.log('Widget moves and boundaries passed')

const p95=eval(ui.slice(ui.indexOf('function p95205'),ui.indexOf('function update205'))+';p95205')
assert.equal(p95([5]),5)
assert.equal(p95(Array.from({length:60},(_,i)=>60-i)),57)
console.log('Browser latency percentile passed')

const nearest=eval(ui.slice(ui.indexOf('function nearest206'),ui.indexOf('async function investigate206'))+';nearest206')
assert.equal(nearest([],100),null)
assert.deepEqual(nearest([[98,.4],[102,.7]],100),[98,.4])
assert.deepEqual(nearest([[98,.4],[101,.6]],100),[101,.6])
const clamp=eval(flow.slice(flow.indexOf('function clamp206'))+';clamp206')
assert.deepEqual(clamp([-800,1200],800,400,100),[50,378])
assert.deepEqual(clamp([800,-200],800,400,100),[750,22])
const window={get localStorage(){throw Error('restricted')}}
const fallback=eval(ui.slice(0,ui.indexOf('const prefs206='))+';preferences206()')
fallback.setItem('test','dark');assert.equal(fallback.getItem('test'),'dark')
fallback.removeItem('test');assert.equal(fallback.getItem('test'),null)
console.log('Nearest scores, node bounds and restricted storage passed')
const order211=eval(flow.slice(flow.indexOf('function decisionOrder211'),flow.indexOf('function traffic('))+';decisionOrder211')
assert.deepEqual([{id:7,t:4},{id:6,t:9},{id:5,t:9}].sort(order211).map(p=>p.id),[6,5,7])
console.log('Late firewall records and same-second decision order passed')
const activeFlow=flow.slice(flow.indexOf('function paintPorts207'))
assert(activeFlow.includes('blocked/total'))
const hint=ui.slice(ui.indexOf('function nearest206'),ui.indexOf('async function investigate206'))
assert.deepEqual(eval(hint+';nearest206([[10,.4],[14,.7]],14)'),[14,.7])
