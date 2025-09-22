docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --provenance=false \
  --sbom=false \
  -t ghcr.io/streamdotfun/stream-dot-fun/streamdotfun-backend:prod \
  -f backend/Dockerfile backend --push

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --provenance=false \
  --sbom=false \
  -t ghcr.io/streamdotfun/stream-dot-fun/streamdotfun-cookie-refresher:prod \
  -f workers/cookie_refresher/Dockerfile workers/cookie_refresher --push

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --provenance=false \
  --sbom=false \
  -t ghcr.io/streamdotfun/stream-dot-fun/streamdotfun-chain-watcher:prod \
  -f workers/chain_watcher/Dockerfile . --push

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --provenance=false \
  --sbom=false \
  -t ghcr.io/streamdotfun/stream-dot-fun/streamdotfun-stream-data-worker:prod \
  -f workers/stream_data_worker/Dockerfile . --push
