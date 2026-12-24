const fs=require('node:fs'),assert=require('node:assert/strict')
const flow=fs.readFileSync('flow.js','utf8'),ui=fs.readFileSync('ui.js','utf8')
const duration=2600,reduced={matches:false}
let paths=[],lines=0,dots=0
const ctx=new Proxy({lineTo(){lines++},arc(x,y,r){assert(Number.isFinite(x+y+r));if(r<=3)dots++}},{get:(o,k)=>o[k]||(()=>{})})
const scene={ctx,base:{},w:800,h:400,x:80,mid:400,route:p=>({blocked:p.blocked,a:20,b:30,gate:200})}
const eco203=()=>false;const draw=eval(flow.slice(flow.indexOf("function sin203"))+";"+ui.slice(ui.indexOf('function cubicOut'),ui.indexOf('function cubicInOut'))+flow.slice(flow.indexOf('function point('),flow.indexOf('let animationId'))+';paint')
for(const blocked of [true,false]){
 paths=[{start:0,blocked,color:'red'}];lines=dots=0
 draw(1500);assert.equal(lines,blocked?5:2);assert.equal(dots>0,!blocked)
 draw(2601);assert.equal(paths.length,0)
}
reduced.matches=true;paths=[{start:0}];draw(200);assert.equal(paths.length,0)
console.log('Canvas decisions, expiry and reduced motion passed')

const parse=eval(ui.slice(ui.indexOf("function parse203"),ui.indexOf("let import203"))+";parse203")
assert.deepEqual(parse("#Fields: cs-method sc-status s-port\nGET 200 443\nGET 200 443\nPOST 401 80\n<script> 600 0"),[["GET · 200 · port 443",2],["POST · 401 · port 80",1]])
assert.deepEqual(parse("GET 200"),[])
const protocols=eval(flow.slice(flow.indexOf("const names203="),flow.indexOf("const known203"))+flow.slice(flow.indexOf("function resolve203"))+";resolve203")
for(const [num,label] of [["6","TCP"],["17","UDP"],["58","ICMPv6"],["132","SCTP"],["199","IP 199"]])assert.equal(protocols(num),label)
const localStorage={getItem:()=>"4,0,3,1,2"},widgets18=[1,2,3,4,5]
const order=eval(ui.slice(ui.indexOf("function sort203"),ui.indexOf("function eco203"))+";sort203")
assert.deepEqual(order(),[4,0,3,1,2])
localStorage.getItem=()=>"0,0,3,1,2"
assert.deepEqual(order(),[0,1,2,3,4])
console.log("Protocol labels, W3C aggregation and dashboard order passed")
