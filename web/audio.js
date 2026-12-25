export class LocalizedError extends Error {
  constructor(key, options) {
    super(key, options);
    this.key = key;
  }
}

// Same local Web Audio decoding and arithmetic channel mean as the lab.
export async function readRecording(file, report, begin) {
  if (!file.size) throw new LocalizedError("emptyFile");
  const bytes = await file.arrayBuffer();
  const view = new DataView(bytes);
  const wave = bytes.byteLength >= 28 && view.getUint32(0) === 0x52494646 &&
    view.getUint32(8) === 0x57415645 && view.getUint32(12) === 0x666d7420;
  let decoded;
  try {
    const rate = wave ? view.getUint32(24, true) : 48000;
    decoded = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes);
  } catch (cause) {
    throw new LocalizedError("unreadableAudio", { cause });
  }
  const channels = Array.from({length: decoded.numberOfChannels}, (_, i) => decoded.getChannelData(i));
  const pcm = new Float32Array(decoded.length);
  for (let i = 0; i < pcm.length; i++) {
    let sum = 0;
    for (const channel of channels) sum += channel[i];
    pcm[i] = sum / channels.length;
  }
  report("analyzing");
  const job = begin(decoded.sampleRate);
  job.push(pcm);
  return job;
}
