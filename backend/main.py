import asyncio
import logging
import traceback
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .routes import auth, chat, donation, donation_link, token_info
from .services.multi_chat_connection_manager import manager as multi_chat_manager
from .settings import get_settings

load_dotenv()
settings = get_settings()

is_dev = settings.ENVIRONMENT == "dev"

# Configure logging
logging.basicConfig(
    # TODO: remove this
    # level=logging.DEBUG if is_dev else logging.INFO,
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown."""
    # Startup
    logger.info("🚀 Starting up application...")
    asyncio.create_task(multi_chat_manager.run_pump_client())
    yield
    # Shutdown
    logger.info("🛑 Shutting down application...")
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

api_app.include_router(donation_link.router)
api_app.include_router(token_info.router)
api_app.include_router(donation.router)
api_app.include_router(auth.router)
api_app.include_router(chat.router)


# --- Top-Level Application ---
# This is the main app Uvicorn will run. It acts as a router to the sub-apps.
app = FastAPI(lifespan=lifespan)

# Mount the sub-apps. The most specific path comes first.
# The WebSocket app is now completely separate from the API's CORS middleware.
app.mount("/v1/multi-chat", multi_chat_manager.app)
app.mount("/v1", api_app)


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
