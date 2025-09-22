# stream-fun

Check DNS:

```bash
dig streamdotfun.com +noall +answer -t A
dig www.streamdotfun.com CNAME +noall +answer

```

Example GIF link:

```
https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExYmphOGt2dTI5dWYzdWR3bDYwcTlyYW1zajhjNzNzMmp2bjVvdXRtbCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/PyXeEvYkPP6SanXAIQ/giphy.gif
```

Main colour:

```
rgba(175, 31, 90, 0.1)
```

## docker

```
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --provenance=false \
  --sbom=false \
  -t ghcr.io/streamdotfun/stream-dot-fun/streamdotfun-backend:prod \
  -f backend/Dockerfile backend --push
```
