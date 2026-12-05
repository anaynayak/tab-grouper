#!/bin/sh
# Downloads the semantic-clustering assets into vendor/ (git-ignored, ~38 MB).
# Pinned so the bundled extension is reproducible. Needs npm and curl.
set -e
cd "$(dirname "$0")/.."
TJS=4.3.2
ORT=1.31.0-dev.20260914-8d85527a0
MODEL=Xenova/all-MiniLM-L6-v2
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
rm -rf vendor; mkdir -p vendor/models/$MODEL/onnx
(cd "$tmp" && npm pack --silent @huggingface/transformers@$TJS onnxruntime-web@$ORT >/dev/null && for f in *.tgz; do mkdir "x-$f" && tar xzf "$f" -C "x-$f"; done)
cp "$tmp"/x-huggingface-*/package/dist/transformers.web.min.js vendor/transformers.js
cp "$tmp"/x-onnxruntime-web-*/package/dist/ort-wasm-simd-threaded.mjs "$tmp"/x-onnxruntime-web-*/package/dist/ort-wasm-simd-threaded.wasm vendor/
for f in config.json tokenizer.json tokenizer_config.json onnx/model_quantized.onnx; do
  curl -fsSL "https://huggingface.co/$MODEL/resolve/main/$f" -o "vendor/models/$MODEL/$f"
done
du -sh vendor
