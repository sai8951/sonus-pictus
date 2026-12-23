import { loadPyodide } from './runtime/pyodide.mjs'

async function init() {
  const py = await loadPyodide({indexURL:new URL('./runtime/',location.href).href})
  await py.loadPackage('numpy')
  const data = await (await fetch('./sonivestigia-0.1.0-py3-none-any.whl?rev=af952fc')).arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  if (Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('') !==
    '991f1b79b0a469343e31bfba6ad8a9425b708a1e8a24a2ffc31e3eb5d8fadca9') throw Error('Wheel SHA-256')
  py.unpackArchive(data,'zip')
  py.runPython(`
import numpy as np
from sonivestigia import omnia
from js import performance

def collect(f):
    global delay
    if delay is None:
        delay = performance.now() - start
    rows.append(f)

def begin(rate):
    global rows, stream, delay, start
    delay = None
    rows = []
    start = performance.now()
    stream = omnia.Stream(sample_rate=rate, on_frames=collect)

def feed(block):
    stream.push(block.to_py())

def batch(block, rate):
    global rows, delay
    delay = None
    rows = [omnia.analyze(block.to_py(), rate)]

def export():
    global rows, stream
    result = {k: np.concatenate([getattr(r,k) for r in rows]).ravel()
              for k in 'time_s level band_power band_share centroid_hz flatness change rise_db score attack_frames attack_times_s'.split()}
    rows = stream = None
    return result
`)
  return py
}
const ready = init()
let work, start, first, failed
const now = ()=>performance.now()
onmessage = async ({data:{cmd,pcm,rate}})=>{
  try {
    const py = await ready
    if (cmd==='ready') return postMessage({ready:true})
    if (cmd==='begin'||cmd==='batch') {
      failed=false
      work=0
      start=now()
      first=null
    }
    if(failed) return
    const t=now()
    py.globals.set('rate',rate)
    py.globals.set('block',pcm)
    py.runPython({begin:'begin(rate)',push:'feed(block)',end:'stream.finish()',batch:'batch(block,rate)'}[cmd])
    py.globals.delete('block')
    work+=now()-t
    if(cmd==='begin'||cmd==='push') {
      if(first===null && py.globals.get('delay')!=null) first=now()-start
      return
    }
    const elapsed=now()-start
    const result=py.runPython('export()')
    const values=result.toJs({dict_converter:Object.fromEntries})
    result.destroy()
    postMessage({values,work,elapsed,first:first??py.globals.get('delay'),heap:py._module.HEAPU8.byteLength},
      Object.values(values).map(a=>a.buffer))
  } catch(e) {
    failed=true
    postMessage({error:String(e)})
  }
}
