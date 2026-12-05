// Runs the bundled MiniLM model locally; the service worker cannot host WASM comfortably.
import { pipeline, env } from './vendor/transformers.js';

const url = (p) => chrome.runtime.getURL(p);
const MODEL = 'Xenova/all-MiniLM-L6-v2';
env.allowRemoteModels = false; // no network: everything ships in vendor/
env.localModelPath = url('vendor/models/');
env.useBrowserCache = false;
env.backends.onnx.wasm.numThreads = 1; // threads need cross-origin isolation, which extension pages lack
env.backends.onnx.wasm.wasmPaths = { mjs: url('vendor/ort-wasm-simd-threaded.mjs'), wasm: url('vendor/ort-wasm-simd-threaded.wasm') };

let extractor;
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type !== 'tg-embed') return;
  (async () => {
    extractor ??= await pipeline('feature-extraction', MODEL, { dtype: 'q8', device: 'wasm' });
    const out = await extractor(msg.texts, { pooling: 'mean', normalize: true });
    reply({ vectors: out.tolist() });
  })().catch((e) => reply({ error: String(e) }));
  return true;
});
