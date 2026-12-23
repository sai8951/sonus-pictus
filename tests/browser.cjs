const pw=require('playwright')
const assert=require('node:assert/strict')
async function run(engine){
 const chrome=engine==='chromium'
 const b=await pw[engine].launch(chrome?{channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}:
 engine==='firefox'?{firefoxUserPrefs:{'media.navigator.streams.fake':true,'media.navigator.permission.disabled':true}}:{})
 try{
   console.log(engine,b.version())
   const p=await b.newPage()
   p.setDefaultTimeout(15000)
   p.on('pageerror',e=>console.error(e.message))
   await p.goto('http://127.0.0.1:8146/')
   const log=async id=>console.log(await p.innerText('#'+id))
   const wait=async()=>{await p.waitForSelector('#pick:enabled');await log('status')}
   await wait()
   for(const ext of ['wav','mp4']){
     await p.setInputFiles('#file','build/test.'+ext)
     await wait()
     assert.equal(await p.innerText('#status'),'')
     assert.match(await p.innerText('#metrics'),/173 frames/)
     await log('input');await log('metrics')
     if(ext==='wav'){
       assert.equal(await p.locator('canvas').count(),10)
       await p.click('#en')
       await p.click('#plus')
       await p.click('#play')
       await p.waitForTimeout(450)
       await p.click('#play')
       assert.ok(parseFloat(await p.innerText('#clock'))>0)
       assert.match(await p.innerText('#range'),/1.0000 s/)
       await log('range');await log('clock')
       await p.click('#stream')
       await wait();await log('metrics')
       assert.match(await p.innerText('#metrics'),/Stream/)
       await p.screenshot({path:'build/'+engine+'.png'})
     }
   }
   if(engine!=='webkit'){
     await p.click('#mic')
     await p.waitForTimeout(3500)
     await log('status')
     if((await p.innerText('#mic')).includes('Stop'))await p.click('#mic')
     await wait();await log('input');await log('metrics')
   }
   for(const seconds of [10,300]){
     const result=await p.evaluate(async seconds=>{
       const w=new Worker('./worker.js',{type:'module'})
       function call(cmd,pcm){
         return new Promise((resolve,reject)=>{
           w.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
           w.postMessage({cmd,pcm,rate:48000})
         })
       }
       await call('ready')
       const x=new Float32Array(48000*seconds)
       for(let i=0;i<x.length;i++)x[i]=i%48000<24000?.2*Math.sin(i*.06):0
       const a=await call('batch',x)
       w.postMessage({cmd:'begin',rate:48000})
       for(let i=0;i<x.length;i+=4096)w.postMessage({cmd:'push',pcm:x.slice(i,i+4096)})
       const b=await call('end')
       w.terminate()
       const diff={}
       for(const [key,v] of Object.entries(a.values)){
         const u=b.values[key]
         if(v.length!==u.length||!v.every((n,i)=>Object.is(n,u[i])))diff[key]=true
       }
       delete a.values;delete b.values
       return {a,b,diff}
     },seconds)
     console.log(seconds,result)
     assert.deepEqual(result.diff,{})
   }
 }finally{await b.close()}
}
;(async()=>{for(const e of process.argv.slice(2))await run(e).catch(err=>{console.error(err);process.exitCode=1})})()
