const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   const p=await b.newPage({permissions:['microphone']})
   p.setDefaultTimeout(12000)
   await p.goto('http://127.0.0.1:8146/')
   await p.click('#mic')
   await p.waitForSelector('#mic:enabled')
   if((await p.innerText('#mic')).includes('停止')){
     await p.waitForTimeout(3000)
     await p.click('#mic')
     await p.waitForSelector('#pick:enabled')
     console.log(await p.innerText('#input'),await p.innerText('#metrics'))
   }
   console.log(await p.innerText('#status'))
 }finally{await b.close()}
})()
