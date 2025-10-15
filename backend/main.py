import asyncio
import logging
import traceback
from contextlib import asynccontextmanager

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from httpx import AsyncClient

from .auth import init_auth
from .routes import chat, donation, donation_link, saved_widget_config, solana_proxy, token_info
from .services.chat_connection_manager import manager as chat_manager
from .services.multi_chat_connection_manager import manager as multi_chat_manager
from .settings import get_settings

load_dotenv()
settings = get_settings()

is_dev = settings.ENVIRONMENT == "dev"

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
# Silence httpx logs, which are quite verbose
logging.getLogger("httpx").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)

# A shared client instance with a longer timeout that will be
# initialized and closed by the main application's lifespan events.
client: AsyncClient | None = None


def startup_pump_api_client():
    """
    Initializes the HTTP client for pump.fun API.
    This function is intended to be called during application startup.
    """
    global client
    if client is None:
        client = AsyncClient(timeout=httpx.Timeout(15.0, connect=15.0))
        logger.info("Pump API client initialized.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown."""
    # Startup
    logger.info("🚀 Starting up application...")
    http_client = AsyncClient(timeout=httpx.Timeout(15.0, connect=15.0))
    # Attach the client to the state of both the main app and the sub-app
    app.state.http_client = http_client
    api_app.state.http_client = http_client

    # Initialize Auth0 authentication
    try:
        await init_auth()
        logger.info("✅ Auth0 authentication initialized")
    except Exception as e:
        logger.error(f"❌ Failed to initialize authentication: {e}")
        # Continue anyway - auth will fail at request time if needed

    # Start the upstream Pump chat client
    chat_manager_task = asyncio.create_task(chat_manager.run())
    multi_chat_manager_task = asyncio.create_task(multi_chat_manager.run_pump_client())

    yield

    # Shutdown
    logger.info("🛑 Shutting down application...")
    chat_manager_task.cancel()
    multi_chat_manager_task.cancel()
    if hasattr(app.state, "http_client"):
        await app.state.http_client.aclose()
    logger.info("✅ Application shutdown complete!")


# --- REST API Sub-Application ---
# This app will handle all your normal API routes and has its own middleware.
api_app = FastAPI(
    openapi_url="/openapi.json" if is_dev else None,
    docs_url="/docs" if is_dev else None,
    redoc_url="/redoc" if is_dev else None,
)

allowed_origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
api_app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Routers
api_app.include_router(donation_link.router)
api_app.include_router(token_info.router)
api_app.include_router(donation.router)
api_app.include_router(chat.router)
api_app.include_router(solana_proxy.router)
api_app.include_router(saved_widget_config.router)


# --- Top-Level Application ---
# This is the main app Uvicorn will run. It acts as a router to the sub-apps.
app = FastAPI(lifespan=lifespan)

# Mount the sub-apps. The most specific path comes first.
# The WebSocket app is now completely separate from the API's CORS middleware.
# Traefik will handle the public-facing '/v1' prefix, so the sub-apps are mounted at the root.
app.mount("/multi-chat", multi_chat_manager.app)
app.mount("/", api_app)


# --- Exception Handlers and Health Check (on the top-level app) ---
@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    logger.warning(f"HTTPException: {exc.status_code} - {exc.detail}")
    return JSONResponse(status_code=exc.status_code, content={"message": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    error_details = exc.errors()
    logger.error(f"Validation error: {error_details}")

    return JSONResponse(status_code=422, content={"message": "Validation error", "details": error_details})


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.critical(f"Unexpected error: {str(exc)}")
    logger.critical("Traceback: %s", "".join(traceback.format_exception(type(exc), exc, exc.__traceback__)))

    return JSONResponse(status_code=500, content={"message": "Internal server error"})


@app.get("/health")
async def health_check():
    return {"status": "ok", "environment": settings.ENVIRONMENT}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
