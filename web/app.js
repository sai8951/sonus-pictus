import {mountShare} from './share.js?v=gallery4'
let clearResult
import {describe} from './metrics.js'
import {setup,show,cursor} from './plots.js'
const $=id=>document.getElementById(id)
const worker=new Worker('./worker.js',{type:'module'})
let audio,buffer,source,start,time=0,mode,busy=true,recording,stop,history=[]
let message=''
import {tr} from './language.js'
function status(s){
 message=s
 $('status').textContent=tr(s)
}
function refreshLabels(){
 if(recording) $('mic').textContent=tr('■　停止して結果を見る|■　Stop and view results')
 status(message)
}
document.addEventListener('languagechange',refreshLabels)
function lock(value){
 busy=value
 for(const id of ['pick','mic','batch','stream'])$(id).disabled=value
}
function fail(e){
 console.error(e)
 stop?.(true)
 lock(false)
 status('エラー · '+e+'|Error · '+e)
}
worker.onerror=e=>fail(e.message)
worker.onmessage=({data:r})=>{
 if(r.error)return fail(r.error)
 if(r.values){
   const pcm=buffer.getChannelData(0)
   show(pcm,buffer.sampleRate,r.values)
   if(!clearResult && pcm.every(x=>x===0)) clearResult=mountShare($('result'))
   cursor(time)
   history.push(describe(mode,r,buffer.duration))
   $('metrics').textContent=history.join('\n\n')
   $('controls').hidden=false
 }
 lock(false)
 status('')
}
function send(cmd,pcm){
 worker.postMessage({cmd,pcm,rate:buffer?.sampleRate??audio?.sampleRate})
}
function analyze(kind){
 lock(true)
 mode=kind
 status('解析中…|Analyzing…')
 const x=buffer.getChannelData(0)
 if(kind==='Batch')send('batch',x)
 else{
   send('begin')
   for(let i=0;i<x.length;i+=4096)send('push',x.slice(i,i+4096))
   send('end')
 }
}
let animation
function tick(){
 if(!source)return
 time=Math.min(buffer.duration,audio.currentTime-start)
 display()
 animation=requestAnimationFrame(tick)
}
function display(){
 $('seek').value=time
 $('clock').value=time.toFixed(3)+' / '+buffer.duration.toFixed(2)+' s'
 cursor(time,true)
}
function pause(){
 cancelAnimationFrame(animation)
 if(source){source.onended=null;source.stop();source=null}
 $('play').textContent='▶'
}
function play(){
 if(time>=buffer.duration)time=0
 audio.resume()
 source=audio.createBufferSource()
 source.buffer=buffer
 source.connect(audio.destination)
 source.onended=()=>{source=null;time=buffer.duration;display();pause()}
 start=audio.currentTime-time
 source.start(0,time)
 $('play').textContent='Ⅱ'
 tick()
}
function seek(t){
 if(!buffer||$('controls').hidden)return
 const playing=source
 pause()
 time=Math.max(0,Math.min(t,buffer.duration))
 display()
 if(playing&&time<buffer.duration)play()
}
function begin(){
 pause()
 lock(true)
 audio??=new AudioContext()
 return audio.resume()
}
function resetResult(){
 clearResult?.()
 clearResult=undefined
}
function info(name,channels,extra=''){
 resetResult()
 history=[]
 $('metrics').textContent=''
 $('name').textContent=name
 $('input').textContent='PCM · '+buffer.sampleRate+' Hz · '+channels+' ch · '+buffer.duration.toFixed(5)+' s\n'+extra
 $('info').hidden=false
 $('seek').max=buffer.duration
 time=0
 display()
}
async function load(file){
 if(!file||busy)return
 try{
   await begin()
   status('デコード中…|Decoding…')
   const bytes=await file.arrayBuffer()
   const view=new DataView(bytes)
   const wav=bytes.byteLength>=28&&view.getUint32(0)===0x52494646&&view.getUint32(8)===0x57415645&&view.getUint32(12)===0x666d7420
   const rate=wav?view.getUint32(24,true):audio.sampleRate
   const originalChannels=wav?view.getUint16(22,true):null
   const decoded=await new OfflineAudioContext(1,1,rate).decodeAudioData(bytes)
   const n=decoded.numberOfChannels
   const channels=Array.from({length:n},(_,i)=>decoded.getChannelData(i))
   buffer=audio.createBuffer(1,decoded.length,decoded.sampleRate)
   const x=buffer.getChannelData(0)
   for(let i=0;i<x.length;i++){
     let sum=0
     for(const c of channels)sum+=c[i]
     x[i]=sum/n
   }
   $('controls').hidden=true
   info(file.name,n,wav?'WAV fmt · '+rate+' Hz · '+originalChannels+' ch':'Original Hz / ch · ?')
   analyze('Batch')
 }catch(e){fail(e)}
}
async function mic(){
 if(recording)return stop(false)
 let media
 try{
   await begin()
   media=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:false,noiseSuppression:false,echoCancellation:false}})
   await audio.audioWorklet.addModule('./capture.js')
   const track=media.getAudioTracks()[0], settings=track.getSettings()
   const extra='MediaStreamTrack\n'+['sampleRate','channelCount','autoGainControl','noiseSuppression','echoCancellation'].map(k=>k+' = '+(settings[k]??'?')).join('\n')
   const input=audio.createMediaStreamSource(media)
   const node=new AudioWorkletNode(audio,'capture')
   const chunks=[]
   let length=0,channels=0
   resetResult()
   mode='Live Stream · 4096'
   $('controls').hidden=$('info').hidden=true
   worker.postMessage({cmd:'begin',rate:audio.sampleRate})
   stop=abort=>{
     recording=false
     $('mic').disabled=true
     track.stop()
     if(abort){
       node.port.onmessage=null
       input.disconnect();node.disconnect()
       stop=null
     }else node.port.postMessage('stop')
     refreshLabels()
   }
   track.onended=()=>stop?.(false)
   node.port.onmessage=({data})=>{
     if(typeof data==='number'){channels=data;return}
     if(data){
       chunks.push(data)
       length+=data.length
       send('push',data)
       status('● '+(length/audio.sampleRate).toFixed(1)+' s')
       return
     }
     input.disconnect();node.disconnect()
     stop=null
     if(!length)return fail('No PCM')
     buffer=audio.createBuffer(1,length,audio.sampleRate)
     let offset=0
     for(const block of chunks){buffer.copyToChannel(block,0,offset);offset+=block.length}
     info('Microphone',channels,extra)
     status('解析中…|Analyzing…')
     send('end')
   }
   input.connect(node).connect(audio.destination)
   recording=true
   $('mic').disabled=false
   refreshLabels()
 }catch(e){media?.getTracks().forEach(t=>t.stop());fail(e)}
}
setup(seek)
$('pick').onclick=()=>$('file').click()
$('file').onchange=e=>{load(e.target.files[0]);e.target.value=''}
$('drop').ondragover=e=>e.preventDefault()
$('drop').ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])}
$('mic').onclick=mic
$('batch').onclick=()=>analyze('Batch')
$('stream').onclick=()=>analyze('Stream')
$('play').onclick=()=>source?pause():play()
$('seek').oninput=e=>seek(+e.target.value)
lock(true)
status('解析環境を準備中…|Loading analyzer…')
send('ready')
