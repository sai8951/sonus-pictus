// Durations are in worker clock milliseconds. Keep the raw times for comparison.
export function describe(mode,r,duration){
 return [mode,'Work '+r.work.toFixed(1)+' ms · RTF '+(r.work/1000/duration).toFixed(4),
   'Elapsed '+r.elapsed.toFixed(1)+' ms · First '+(r.first?.toFixed(1)??'—')+' ms',
   'Wasm '+(r.heap/1048576).toFixed(1)+' MiB · '+r.values.level.length+' frames'].join('\n')
}
