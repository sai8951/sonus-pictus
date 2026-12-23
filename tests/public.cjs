const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const base = 'http://127.0.0.1:8146/'
async function run(engine) {
  const chrome = engine === chromium
  const browser = await engine.launch(chrome ? {channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']} : {})
  try {
    const page = await browser.newPage({locale:'ja-JP'})
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('request',r=>{if (/^https?:/.test(r.url())&&!r.url().startsWith(base)) errors.push(r.url())})
    await page.goto(base+'?preview=share')
    await page.waitForSelector('#filename')
    assert.equal(await page.inputValue('#art-title'),'音が聴こえない')
    assert.equal(await page.innerText('#title'),'音を、描く')
    const expected = '『音が聴こえない』\nhttps://sai8951.github.io/sonus-pictus/\n#SonusPictus Play now!'
    assert.equal(await page.inputValue('#copy-manual'),expected)
    for (const width of [1260,375]) {
      await page.setViewportSize({width,height:812})
      await page.locator('#art').evaluate(img=>img.decode())
      await page.evaluate(()=>window.scrollTo(0,0))
      const label='build/studio-'+engine.name()+width
      await page.screenshot({path:label+'.png',fullPage:true})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await page.click('#share')
      await page.waitForSelector('#share-preview')
      await page.screenshot({path:label+'-dialog.png'})
      assert.ok(await page.evaluate(()=>{
        const dialog=document.querySelector('dialog')
        return dialog.open && dialog.scrollWidth<=dialog.clientWidth+1
      }))
      if(width===1260){
        for (const [selector,h] of [['#share-preview',1046],['#art',900]]) {
          if(selector==='#art')await page.click('#close-share')
          const [d]=await Promise.all([page.waitForEvent('download'),page.click(selector)])
          const buffer=fs.readFileSync(await d.path())
          assert.equal(buffer.readUInt32BE(16),1600)
          assert.equal(buffer.readUInt32BE(20),h)
        }
      } else await page.click('#close-share')
    }
    await page.fill('#art-title','静寂')
    await page.click('[data-language=en]')
    assert.equal(await page.inputValue('#art-title'),'静寂')
    assert.equal(await page.innerText('#mic-label'),'Let the mic listen')
    assert.equal(new URL(await page.getAttribute('#share-x','href')).searchParams.get('text'),expected.replace('音が聴こえない','静寂'))
    for (const name of ['test','zero']) {
      await page.setInputFiles('#recording','build/'+name+'.wav')
      await page.waitForSelector('#recording:enabled',{state:'attached'})
      console.log(engine.name(),name,await page.innerText('#status'))
      assert.match(await page.innerText('#status'),name==='zero'?/silent/:/Analysis complete/)
    }
    if (chrome) {
      await page.click('#record-mic')
      await page.waitForSelector('#record-mic[data-active=true]')
      await page.waitForTimeout(500)
      await page.click('#record-mic')
      await page.waitForSelector('#recording:enabled',{state:'attached'})
      assert.match(await page.innerText('#status'),/Analysis complete|silent/)
    }
    await page.goto(base+'public/libraries.html')
    await page.click('[data-i18n=backToStudio]')
    await page.waitForSelector('#sample-title')
    const touch = await browser.newPage({locale:'ja-JP', hasTouch:true, isMobile:true, viewport:{width:375,height:812}})
    await touch.goto(base+'public/?preview=share')
    await touch.waitForSelector('[data-i18n=galleryTouchHint]')
    await touch.tap('#share')
    await touch.waitForSelector('[data-i18n=touchHint]')
    await touch.waitForSelector('#share-preview')
    await touch.screenshot({path:'build/touch-'+engine.name()+'.png'})
    await touch.close()
    assert.deepEqual(errors,[])
    console.log(engine.name(),'OK')
  } finally {await browser.close()}
}
;(async()=>{for(const engine of [chromium,webkit])await run(engine)})()
