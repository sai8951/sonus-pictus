// Adapt the studio's input lifecycle to the existing Omnia worker.
// Phase 0 has no painting renderer. Release all analysis data on completion.
export function begin(rate) {
  const worker = new Worker(new URL("../worker.js", import.meta.url), {type:"module"});
  let complete, fail;
  const result = new Promise((resolve, reject) => { complete = resolve; fail = reject; });
  let silent = true, length = 0;
  worker.onerror = event => fail(new Error(event.message));
  worker.onmessage = ({data}) => {
    if (data.error) fail(new Error(data.error));
    else if (data.values) complete({silent});
  };
  worker.postMessage({cmd:"begin", rate});
  return {
    failed: result,
    push(pcm) {
      length += pcm.length;
      if (silent) silent = pcm.every(value => value === 0);
      worker.postMessage({cmd:"push", pcm, rate}, [pcm.buffer]);
    },
    cancel() { worker.terminate(); },
    async finish() {
      try {
        if (!length) throw new Error("Empty PCM");
        worker.postMessage({cmd:"end", rate});
        return await result;
      } finally {
        worker.terminate();
      }
    }
  };
}
