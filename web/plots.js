const fields={
 PCM:'波形 · 線形振幅|Waveform · linear amplitude',
 level:'Hann 重み付き平均二乗の平方根 · 線形振幅|Root Hann-weighted mean square · linear amplitude',
 band_power:'帯域別積分パワー · 振幅²|Integrated band power · amplitude²',
 band_share:'総パワーに対する帯域比 · 無次元|Fraction of total power · unitless',
 centroid_hz:'パワー重み付き周波数重心 · Hz|Power-weighted mean frequency · Hz',
 flatness:'正規化ビンパワーに 1e−15 を加えた幾何平均 / 算術平均|Geometric / arithmetic mean of normalized bin power + 1e−15',
 change:'前フレームとの正規化パワースペクトルの L1 距離の半分 · 0–1|Half L1 distance between consecutive normalized power spectra · 0–1',
 rise_db:'短窓パワーの正の変化 · dB/hop|Positive short-window power change · dB/hop',
 score:'直近の中央値を超える rise / max(1 dB, 中央絶対偏差) · 下限 0|Rise above recent median / max(1 dB, MAD) · floor 0',
 attack_frames:'検出位置 · 絶対フレーム番号 → 秒|Attack positions · absolute frame index → seconds'
}
const theme=getComputedStyle(document.documentElement)
const colors=theme.getPropertyValue('--bands').trim().split(/ +/)
const edges=[0,125,250,500,1000,2000,4000,8000,11025]
const $=id=>document.getElementById(id)
const fmt=x=>x.toPrecision(5)
function lower(a,t){
 let i=0,j=a.length
 while(i<j){const m=Math.floor((i+j)/2);if(a[m]<t)i=m+1;else j=m}
 return i
}
let rows=[],duration=1,left=0,span=1,time=0
export function setup(seek){
 $('bands').innerHTML=colors.map((c,i)=>'<span style="color:'+c+'">● '+edges[i]+'–'+edges[i+1]+'</span>').join('　')+' Hz'
 for(const [key,label] of Object.entries(fields)){
   const fig=document.createElement('figure')
   fig.innerHTML='<b>'+key+'</b> <output></output><canvas></canvas><figcaption data-t="'+label+'"></figcaption>'
   $('plots').append(fig)
   const canvas=fig.querySelector('canvas')
   canvas.onclick=e=>seek(left+span*Math.max(0,(e.offsetX-62)/(canvas.clientWidth-78)))
   rows.push({key,canvas,out:fig.querySelector('output'),bands:key.startsWith('band')?8:1})
 }
 $('pan').oninput=()=>view(+$('pan').value,span)
 $('all').onclick=()=>view(0,duration)
 for(const [id,factor] of [['plus',.5],['minus',2]]){
   $(id).onclick=()=>{
     const center=time>=left&&time<=left+span?time:left+span/2
     const width=Math.min(duration,Math.max(.01,span*factor))
     view(center-width/2,width)
   }
 }
 new ResizeObserver(draw).observe($('plots'))
}
export function show(pcm,rate,values){
 duration=pcm.length/rate
 for(const r of rows){
   r.attack=r.key==='attack_frames'
   r.data=r.key==='PCM'?pcm:values[r.key]
   r.times=r.attack?values.attack_times_s:values.time_s
   r.rate=rate
   r.max=0
   for(const y of r.data) if(Math.abs(Number(y))>r.max)r.max=Math.abs(Number(y))
 }
 view(0,duration)
}
function view(x,w){
 span=w
 left=Math.max(0,Math.min(duration-span,x))
 $('pan').max=duration-span
 $('pan').value=left
 $('range').value=left.toFixed(4)+' – '+(left+span).toFixed(4)+' s'
 draw()
}
export function cursor(t,follow=false){
 time=t
 if(follow&&(t<left||t>left+span)) view(t,span)
 for(const r of rows){
   if(!r.data)continue
   r.canvas.style.setProperty('--x',62+(t-left)/span*(r.canvas.clientWidth-78)+'px')
   r.canvas.classList.toggle('cursor',t>=left&&t<=left+span)
   if(r.attack){
     const i=lower(r.times,left),end=lower(r.times,left+span)
     r.out.value=(end-i)+' × '+Array.from(r.times.slice(i,Math.min(i+4,end)),(x,j)=>'#'+r.data[i+j]+' @ '+x.toFixed(5)+'s').join(' ')+(end-i>4?' …':'')
   }else{
     const wave=r.key==='PCM'
     let i=wave?Math.floor(t*r.rate):lower(r.times,t)
     if(!wave&&i&&(i===r.times.length||t-r.times[i-1]<r.times[i]-t))i--
     i=Math.min(i,r.data.length/r.bands-1)
     r.out.value='@ '+(wave?i/r.rate:r.times[i]).toFixed(5)+'s  '+Array.from(r.data.subarray(i*r.bands,(i+1)*r.bands),fmt).join(' ')
   }
 }
}
function draw(){
 for(const {canvas,data,key,times,rate,max,bands,attack} of rows){
   const g=canvas.getContext('2d'),w=canvas.clientWidth-78,d=devicePixelRatio
   if(w<1)continue
   canvas.width=(w+78)*d;canvas.height=84*d;g.scale(d,d);g.translate(62,0)
   g.font='10px monospace';g.fillStyle=theme.getPropertyValue('--muted');g.strokeStyle=theme.getPropertyValue('--line')
   const steps=w<350?2:4
   for(let i=0;i<=steps;i++){
     const x=w*i/steps
     g.strokeRect(x,6,.1,56)
     g.textAlign=i===steps?'right':i?'center':'left'
     if(data)g.fillText((left+span*i/steps).toFixed(span<1?4:2),x,79)
   }
   const wave=key==='PCM',base=wave?34:62
   g.fillRect(0,base,w,.5)
   if(!data) continue
   g.textAlign='right'
   if(!attack&&max){
     g.fillText(max?max.toPrecision(3):'0',-5,11)
     g.fillText(wave&&max?(-max).toPrecision(3):'0',-5,64)
   }
   const start=wave?Math.ceil(left*rate):lower(times,left)
   const end=wave?Math.min(data.length,Math.ceil((left+span)*rate)):lower(times,left+span)
   const pos=i=>((wave?i/rate:times[i])-left)*w/span
   g.save();g.beginPath();g.rect(0,0,w,67);g.clip()
   for(let b=0;b<bands;b++){
     g.strokeStyle=g.fillStyle=colors[b];g.beginPath()
     let join=false
     for(let i=start;i<end;){
       let x=pos(i)
       if(attack){g.fillRect(x,6,1.5,56);i++;continue}
       let lo=Infinity,hi=-Infinity,missing=false
       do{
         const y=base-data[i++*bands+b]*(wave?28:56)/(max||1)
         if(Number.isNaN(y)){missing=true;continue}
         lo=Math.min(lo,y);hi=Math.max(hi,y)
       }while(i<end&&Math.floor(pos(i))===Math.floor(x))
       if(!Number.isFinite(lo)){join=false;continue}
       if(join&&!missing)g.lineTo(x,lo);else g.moveTo(x,lo)
       g.lineTo(x,hi);g.fillRect(x-.6,lo-.6,1.2,1.2);join=!missing
     }
     g.stroke()
   }
   g.restore()
 }
 cursor(time)
}
