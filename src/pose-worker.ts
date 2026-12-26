import { PoseLandmarker } from '@mediapipe/tasks-vision';
import loader from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import binary from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';

// The library reports usage statistics to Google. Nothing about this party goes anywhere, so only this computer can be reached from here.
const local = (u: unknown) => ['blob:', 'data:'].some((p) => String(u).startsWith(p)) || new URL(String((u as Request)?.url ?? u), location.href).origin === location.origin;
const realFetch = self.fetch.bind(self), realOpen = XMLHttpRequest.prototype.open;
self.fetch = (u, o) => local(u) ? realFetch(u, o) : Promise.resolve(new Response(null, { status: 204 }));
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, m: string, u: string | URL, ...r: unknown[]) { if (!local(u)) throw new Error('blocked'); return (realOpen as (...a: unknown[]) => void).call(this, m, u, ...(r.length ? r : [true])); } as typeof realOpen;

export type FromWorker = { ready: true } | { error: string } | { pose: Float32Array | null; ms: number };
const post = (m: FromWorker) => (self as unknown as Worker).postMessage(m);

// On the processor, not the graphics chip: that one is busy drawing the scene and running the speech models.
const ready = PoseLandmarker.createFromOptions({ wasmLoaderPath: loader, wasmBinaryPath: binary }, {
  baseOptions: { modelAssetPath: '/pose/pose_landmarker_full.task', delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1,
  minPoseDetectionConfidence: 0.55, minPosePresenceConfidence: 0.55, minTrackingConfidence: 0.55,
});
ready.then(() => post({ ready: true }), (e) => post({ error: String(e?.message ?? e) }));

self.onmessage = async (e: MessageEvent<{ frame: ImageBitmap; t: number }>) => {
  const { frame, t } = e.data;
  try {
    const p = await ready, t0 = performance.now(), r = p.detectForVideo(frame, t), world = r.worldLandmarks[0], flat = r.landmarks[0];
    // 33 points: x, y, z in meters from the hips, how sure it is, then x and y in the picture
    post({ pose: world && flat ? Float32Array.from(world.flatMap((w, i) => [w.x, w.y, w.z, w.visibility ?? 1, flat[i].x, flat[i].y])) : null, ms: performance.now() - t0 });
  } catch (err) { post({ error: String((err as Error).message ?? err) }); } finally { frame.close(); }
};
