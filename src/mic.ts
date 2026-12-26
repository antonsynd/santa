import { audio } from './sound.ts';

/** Opens the mic once and keeps it ready, but only passes audio on while someone talks to Santa or while waiting for "Hey Santa". */
export function createMic(onPcm: (d: ArrayBuffer) => void, onLost: () => void) {
  let ready: Promise<void> | null = null, live = false, standby = false, level = 0;
  let last: ArrayBuffer[] = [], unplug = () => {};
  const open = () => ready ??= (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    for (const t of stream.getTracks()) t.onended = () => { unplug(); ready = null; live = standby = false; onLost(); };
    const c = audio();
    await c.audioWorklet.addModule('/mic-worklet.js');
    const node = new AudioWorkletNode(c, 'mic', { numberOfInputs: 1, numberOfOutputs: 0 });
    node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
      const s = new Int16Array(e.data);
      let sum = 0;
      for (const v of s) sum += v * v;
      level = Math.min(1, Math.sqrt(sum / s.length) / 5200);
      if (live || standby) onPcm(e.data);
      if (!live) { last.push(e.data); if (last.length > 4) last.shift(); } // keeps the first syllable when someone talks as they press
    };
    const source = c.createMediaStreamSource(stream);
    source.connect(node);
    // without this, a lost mic would keep mixing silence into the next one
    unplug = () => { unplug = () => {}; node.port.onmessage = null; node.port.close(); source.disconnect(); node.disconnect(); for (const t of stream.getTracks()) { t.onended = null; t.stop(); } last = []; level = 0; };
  })().catch((e) => { ready = null; throw e; });
  return {
    open,
    get level() { return live ? level : 0; },
    /** Same stream, sent to the wake word instead. */
    standby(on: boolean) { standby = on; },
    start(fresh = true) { live = true; standby = false; if (!fresh) { last = []; return; } for (const d of last) onPcm(d); last = []; },
    stop() { live = false; },
    /** Lets go of the mic altogether. */
    close() { unplug(); ready = null; live = standby = false; },
  };
}
