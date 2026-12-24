const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),buttons=[...document.querySelectorAll('button')]
const mint='#ff9a60',white='#eef6fa',muted='#a6bacc',blue='#92baff',amber='#ffc48f'
const titles=['Inspect a timeline peak','Follow the application routes','Check related alerts','Measure review coverage','Export a local summary']
const notes=['An upload crosses the review threshold. Open the alert to inspect the surrounding activity.','Freeze one sample, select an application and follow its TCP peers. Timing alone cannot establish cause.','The backup schedule confirms the activity. Mark this alert as expected and save a note.','Compare flagged samples with reviewed alerts. A review is not a measure of model accuracy.','Export HTML and CSV with observed days and rates. Review the summary before sharing.']
function label(str,x,y,size=21,color=white,weight=500){c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI",sans-serif';c.fillText(str,x,y)}
function panel(x,y,w,h,bg='#1a1a1f',stroke='#393439'){
 c.fillStyle=bg;c.strokeStyle=stroke;c.lineWidth=1;c.beginPath();c.roundRect(x,y,w,h,16);c.fill();c.stroke()
}
function line(x,y,X,Y,color,w=2){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
let scene=0,start=performance.now(),auto=false,previous=-1
function choose(i){auto=i===5;scene=auto?0:i;start=performance.now();previous=-1}
buttons.forEach((b,i)=>b.onclick=()=>choose(i))
const motion=matchMedia('(prefers-reduced-motion: reduce)')
function paint(now){
 let sec=Math.max(0,(now-start)/1000)
 if(auto){scene=Math.min(4,Math.floor(sec/9));if(sec>=45)auto=false}
 const t=motion.matches?6:Math.min(9,Math.max(0,sec-(auto?scene*9:0)))
 if(previous!==scene){
 document.querySelector('#caption').textContent=titles[scene]+' — '+notes[scene]
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===scene)));previous=scene
 }
 c.fillStyle='#111114';c.fillRect(0,0,1280,720)
 for(let j=0;j<3;j++)line(55+j*12,62,65+j*12,35,mint,6)
 label('LabCurrent',105,59,28,white,700);label('V20    /    FICTIONAL DEMO',975,55,17,mint,650)
 line(55,88,1225,88,'#263744')
 label('0'+(scene+1)+'   /   '+buttons[scene].textContent.toUpperCase(),56,135,17,mint,650)
 label(titles[scene],55,191,43,white,650)
 c.save();c.globalAlpha=.3+.7*Math.min(1,t*3);c.translate(0,10*Math.exp(-t*6))
 panel(55,225,760,340);panel(840,225,385,340)
 function side(title,value,body,detail,color=mint){
 label(title,872,283,21,muted);label(value,870,363,45,color,650);line(873,399,1191,399,'#334958')
 label(body,872,452,21);label(detail,872,496,18,muted)
 }
 if(scene===0){
 label('Score timeline   /   peak per interval',88,277)
 for(let j=0;j<4;j++)line(90,320+j*64,776,320+j*64,'#2a404b',1)
 c.save();c.beginPath();c.rect(90,286,690*Math.min(1,.3+t*.22),248);c.clip()
 let y=498
 for(let i=1;i<=680;i++){
 const v=494-9*Math.sin(i*.08)-6*Math.sin(i*.19)-172*Math.exp(-(((i-487)/43)**2))
 if(i%10===0)line(90+i,510,90+i,v,v<345?amber:'#76bcae',7);y=v
 }
 c.restore();side('Anomaly score','0.724','Review above 0.65','09:42:18   ·   Model alert',amber)
 }else if(scene===1){
 label('Reference   /   09:42:14',88,278)
 label(t>2?'1 new peer   ·   107%':'All connections',540,278,18,mint)
 c.save();c.beginPath();c.rect(58,291,754,248);c.clip()
 const zoom=1+.07*Math.min(1,Math.max(0,t-2))
 c.translate(435,405);c.scale(zoom,zoom);c.translate(-435,-405)
 panel(90,375,198,62,'#402a20','#995d3b');label('backup.exe',126,414,22,mint)
 ;['192.0.2.18','203.0.113.7','198.51.100.5'].forEach((ip,j)=>{
 const y=330+j*77,on=j===1&&t>1
 if(j===1&&t<1)return
 c.beginPath();c.moveTo(288,406);c.bezierCurveTo(390,406,390,y,484,y);c.strokeStyle=on?mint:'#496477';c.lineWidth=on?3:2
 c.stroke()
 if(!motion.matches){
  for(let k=0;k<9;k++){
   const u=((t*.48+j*.31-k*.018)%1+1)%1,v=1-u
   const x=288*v*v*v+1170*u*v*v+1170*u*u*v+484*u*u*u
   const py=406+(y-406)*u*u*(3-2*u)
   c.save();c.globalAlpha=(1-k/9)*(on?1:.7)
   c.fillStyle=on?mint:'#8de2ce';c.beginPath();c.arc(x,py,k?3-k*.22:4.2,0,Math.PI*2);c.fill();c.restore()
  }
 }
 panel(484,y-28,290,56,on?'#3c281c':'#192e3d',on?mint:'#395566');label(ip,504,y+7,20);label('443',709,y+7,19,blue)
 })
 c.restore();side('Selected connection',t>1?'TCP 443':'2 peers','203.0.113.7','Local port 51420   ·   PID 840')
 }else if(scene===2){
 label('Analyst verdict',90,282)
 ;['Expected','Suspicious','Unsure'].forEach((s,i)=>{panel(90+230*i,318,210,64,i===0&&t>1?'#543421':'#1b2c38');label(s,125+i*230,358,22,i===0?mint:white)})
 label('2 upload alerts · 3 minutes apart',90,441,18,muted);label('Scheduled backup verified against the job log.',90,489,25)
 side('Review status',t>3?'Saved':'Pending','Expected activity','The model stays unchanged.')
 }else if(scene===4){
 label('Daily peak traffic   /   KiB per second',88,278)
 ;[80,137,114,160,66,121,101].forEach((v,j)=>{
 const h=v*Math.min(1,Math.max(.04,(t-.18*j)*.9)),x=98+j*96
 panel(x,489-h,60,h,j===3?mint:'#945339','#c67c50')
 label(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][j],x+9,525,18,muted)
 })
 side('Coverage','7 of 7 days',t>3?'HTML + CSV saved':'Preparing report','Aggregate activity only')
 }else{
 const perf=false
 label(perf?'Request time   /   95th percentile':'Samples above each threshold',88,279)
 const values=perf?[4,8,12]:[76,42,21]
 ;(perf?['Overview','Firewall','Analysis']:['0.60','0.65 live','0.70']).forEach((v,j)=>{
 const y=341+j*76;label(v,90,y,20);line(245,y-6,645,y-6,'#2a404e',14)
 line(245,y-6,245+values[j]*(perf?30:5)*Math.min(1,t*.8),y-6,j===1?mint:blue,14)
 label(values[j]+(perf?' ms':''),676,y,19)
 })
 if(perf)side('Overview median','2.1 ms','360 recent requests','Server preparation time')
 else side('Reviewed alerts','8 of 10','42 of 900 samples flagged','Alert cooldown   ·   60 s')
 }
 c.restore()
 label(notes[scene],55,630,21,white)
 for(let j=0;j<5;j++)line(56+j*236,678,280+j*236,678,j<=scene?mint:'#393439',4)
}
let lastFrame=0
function loop(now){if(now-lastFrame>39){paint(now);lastFrame=now}requestAnimationFrame(loop)}
requestAnimationFrame(loop)


