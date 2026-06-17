# stream.fun

A Solana-native live-streaming donation and alerts platform — think Streamlabs/StreamElements, but payments settle on-chain in SOL and SPL tokens. Viewers tip streamers directly from their wallet, and streamers get real-time OBS overlays for chat and donation alerts.

## About

stream.fun lets a streamer drop an embeddable widget into OBS and start taking crypto donations with live, animated alerts. Viewers connect a Solana wallet (Phantom, Solflare, Coinbase) and donate in SOL or any SPL token; the backend looks up token metadata, settles the transfer, and pushes a real-time alert + chat message to the streamer's overlay over WebSockets. Incoming donations are split and distributed on-chain (dev/treasury + special streamer wallets), and the platform supports streamer-token burns as an engagement mechanic.

Authentication is wallet-based: the client signs a challenge and the backend verifies the Ed25519 signature, so there are no passwords — your wallet *is* your identity. Token info is aggregated from DexScreener, Jupiter, and pump.fun. The whole thing runs as a Dockerized FastAPI backend + React frontend with a Postgres database.

This repo is open-sourced as a portfolio reference for building a real-time, wallet-authenticated crypto payments product end to end.

## Features

- **On-chain donations** — tip in SOL or any SPL token straight from a connected wallet
- **Real-time OBS widgets** — chat overlay + donation-alert overlay driven over WebSockets, with configurable, saveable widget layouts
- **Automated distribution** — donations split and settled on-chain to dev/treasury and special streamer wallets
- **Wallet auth** — passwordless login via Solana message signing (Ed25519 verification)
- **Token intelligence** — metadata, prices, and routing via DexScreener, Jupiter, and pump.fun
- **Streamer token burns** — burn-based engagement mechanic for streamer tokens
- **Audio alerts** — sound cues tied to donation events

## Tech Stack

| Layer    | Technology                                                                                   |
| -------- | -------------------------------------------------------------------------------------------- |
| Frontend | React, Vite, Tailwind CSS + daisyUI, TanStack Query, Solana wallet-adapter, socket.io-client |
| Backend  | FastAPI (Python), Uvicorn, Pydantic Settings, WebSockets                                      |
| Chain    | Solana — `solana` / `solders`, PyNaCl (Ed25519), base58                                       |
| Data     | PostgreSQL (asyncpg)                                                                          |
| Infra    | Docker Compose                                                                                |

## Project Structure

```
backend/            # FastAPI service
  routes/           # HTTP + WebSocket endpoints (chat, donation, wallet_auth, token_info, ...)
  services/         # Connection managers, donation distribution, on-chain helpers
  settings.py       # Pydantic settings (all secrets loaded from env)
src/                # React + Vite frontend
public/             # Embeddable OBS widgets (chat, donation alerts)
workers/            # Background/edge workers
docs/               # Design + setup notes (auth, env config, wallet auth)
docker-compose.yml  # Local dev (Postgres + services)
```

## Setup

Copy the example environment and fill in your own values (see [`docs/ENVIRONMENT_CONFIGURATION.md`](docs/ENVIRONMENT_CONFIGURATION.md)):

```bash
# Backend
cd backend
pip install -r requirements.txt
# set env vars: SOLANA_RPC_URL, DEV_WALLET_ADDRESS, DEV_PRIVATE_KEY, DATABASE_URL, JWT_SECRET_KEY, ...
uvicorn main:app --reload

# Frontend
npm install
npm run dev
```

Or bring the whole stack up with Docker:

```bash
docker compose up -d
```

> **Note:** All secrets — the Solana RPC API key, the dev/treasury wallet private key, the database URL, and the JWT secret — are read from environment variables. Never commit real values; use `.env` (gitignored) locally and your platform's secret manager in production.
