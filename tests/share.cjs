const {chromium, webkit} = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {})
    try {
      const page = await browser.newPage({viewport:{width:375,height:812}})
      page.setDefaultTimeout(10000)
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      const url = 'http://127.0.0.1:8146/'
      await page.goto(url)
      await page.waitForSelector('#pick:enabled')
      await page.setInputFiles('#file','build/zero.wav')
      await page.waitForSelector('#art')
      assert.match(await page.inputValue('#post'),/^『音が聴こえない』/)
      for (const width of [1260,375]) {
        await page.setViewportSize({width,height:790})
        await page.locator('#art').evaluate(img=>img.decode())
        assert.ok(await page.evaluate(()=>{
          const box=document.querySelector('.share').getBoundingClientRect()
          const art=document.querySelector('#art').getBoundingClientRect()
          return art.width<=620 && art.right<=box.right && art.bottom<=box.bottom && document.documentElement.scrollWidth<=innerWidth
        }))
        await page.screenshot({path:'build/'+engine.name()+width+'.png'})
      }
      await page.click('#en')
      assert.match(await page.inputValue('#post'),/^『No sound detected.』/)
      await page.fill('#art-title', 'Silence')
      const expected = '『Silence』\nhttps://sai8951.github.io/sonus-pictus/\n#SonusPictus Play now!'
      assert.equal(await page.inputValue('#post'), expected)
      assert.equal(new URL(await page.getAttribute('#x','href')).searchParams.get('text'), expected)
      await page.click('#en')
      assert.equal(await page.innerText('h1'), 'Paint with sound')
      assert.equal(await page.inputValue('#post'), expected)
      assert.equal(await page.evaluate(()=>document.body.scrollWidth),375)
      async function download(selector, label, height) {
        const [file] = await Promise.all([page.waitForEvent('download'),page.click(selector)])
        const path = 'build/'+engine.name()+'-'+label+'.png'
        await file.saveAs(path)
        const bytes = require('node:fs').readFileSync(path)
        assert.equal(bytes.readUInt32BE(16),1600)
        assert.equal(bytes.readUInt32BE(20),height)
        return file.suggestedFilename()
      }
      assert.equal(await download('#art','original',900),'Silence.png')
      await page.click('#open-share')
      assert.equal(await download('#preview','caption',1046),'Silence-share.png')
      await page.click('#close')
      await page.evaluate(async () => {
        const {mountShare} = await import('./share.js')
        document.querySelector('.share').remove()
        const canvas=document.createElement('canvas'); canvas.width=1600;canvas.height=900;canvas.getContext('2d').fillRect(0,0,1600,900)
        const png = await new Promise(resolve=>canvas.toBlob(resolve))
        mountShare(document.querySelector('main'),{title:'Sky',png})
      })
      assert.equal(await download('#art','sky',900),'Sky.png')
      await page.click('#open-share')
      await download('#preview','sky-share',1046)
      await page.goto(url)
      await page.waitForSelector('#pick:enabled')
      assert.equal(await page.innerText('h1'),'音を、描く')
      assert.equal(await page.locator('#post').count(),0)
      assert.equal(await page.getAttribute('footer em a','href'),'https://sai8951.github.io/vox-picta/')
      await page.click('#en')
      assert.match(await page.innerText('footer'),/Saitou Sai/)
      assert.match(await page.innerText('figcaption >> nth=0'),/Waveform/)
      await page.setInputFiles('#file','build/zero.wav')
      await page.waitForSelector('#art')
      assert.equal(await page.getAttribute('#art','alt'),'No sound detected.')
      await page.click('#ja')
      await download('#art','silent-ja',900)
      await page.setInputFiles('#file','build/test.wav')
      await page.waitForSelector('#pick:enabled')
      assert.equal(await page.locator('#art').count(),0)
      assert.deepEqual(errors,[])
      console.log(engine.name(),'OK')
    } finally { await browser.close() }
  }
})()
