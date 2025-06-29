docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --provenance=false \
  --sbom=false \
  -t ghcr.io/streamdotfun/stream-dot-fun/streamdotfun-backend:prod \
  -f backend/Dockerfile backend --push
