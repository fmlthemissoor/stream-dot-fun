import asyncio
import logging
from urllib.parse import urlparse

import httpx
import websockets
from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect

from ..settings import get_settings

settings = get_settings()
router = APIRouter(prefix="/solana-proxy", tags=["Solana Proxy"])
logger = logging.getLogger(__name__)


@router.post("", include_in_schema=False)  # Handle requests with no trailing slash
@router.post("/")
async def solana_proxy_http(request: Request):
    """
    Proxies HTTP requests to the Solana RPC endpoint.
    """
    async with httpx.AsyncClient() as client:
        try:
            body = await request.json()
            rpc_response = await client.post(settings.SOLANA_RPC_URL, json=body, timeout=20.0)
            rpc_response.raise_for_status()
            return rpc_response.json()

        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP error from Solana RPC: {e.response.status_code} - {e.response.text}")
            raise HTTPException(status_code=e.response.status_code, detail=e.response.text)

        except Exception as e:
            logger.error(f"An unexpected error occurred in Solana HTTP proxy: {e}")
            raise HTTPException(status_code=500, detail=str(e))


@router.websocket("/")
async def solana_proxy_ws(websocket: WebSocket):
    """
    Proxies WebSocket messages to the Solana RPC endpoint.
    """
    await websocket.accept()

    # Construct the WebSocket URI from the RPC URL
    rpc_url = urlparse(settings.SOLANA_RPC_URL)
    ws_scheme = "wss" if rpc_url.scheme == "https" else "ws"
    # Reconstruct the URL, keeping the original netloc and path, and adding the API key if present
    ws_uri = f"{ws_scheme}://{rpc_url.netloc}{rpc_url.path}"
    if rpc_url.query:
        ws_uri += f"?{rpc_url.query}"

    try:
        async with websockets.connect(ws_uri) as upstream_ws:

            async def forward_to_upstream():
                """Forward messages from the client to the Solana RPC."""
                while True:
                    data = await websocket.receive_text()
                    await upstream_ws.send(data)

            async def forward_to_client():
                """Forward messages from the Solana RPC to the client."""
                while True:
                    data = await upstream_ws.recv()
                    await websocket.send_text(data)

            # Run both forwarding tasks concurrently
            await asyncio.gather(forward_to_upstream(), forward_to_client())

    except (WebSocketDisconnect, websockets.exceptions.ConnectionClosed) as e:
        logger.info(f"WebSocket connection closed: {e}")

    except Exception as e:
        logger.error(f"An unexpected error occurred in Solana WebSocket proxy: {e}")
        # Close the connection gracefully if an error occurs
        await websocket.close(code=1011, reason="Internal Server Error")
