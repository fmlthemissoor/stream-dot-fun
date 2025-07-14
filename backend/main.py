import asyncio
import logging
import traceback
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession

from .db.session import engine
from .routes import auth, chat, donation, donation_link, token_info
from .services.chain_watcher import ChainWatcherService
from .services.donation_worker import DonationWorkerService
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
    watcher_task = None
    worker_task = None
    donation_worker = None

    # Startup
    logger.info("🚀 Starting up application...")

    # Start chain watcher
    db_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)()
    chain_watcher = ChainWatcherService(db_session)
    watcher_task = asyncio.create_task(chain_watcher.watch_transactions())
    logger.info("🔗 Chain watcher started successfully!")

    # Start donation worker
    donation_worker = DonationWorkerService(db_session)
    worker_task = asyncio.create_task(donation_worker.start_worker())
    logger.info("💰 Donation worker started successfully!")

    yield

    # Shutdown
    logger.info("🛑 Shutting down application...")

    # Stop donation worker
    if donation_worker:
        await donation_worker.stop_worker()

    if worker_task:
        worker_task.cancel()
        try:
            await worker_task
        except asyncio.CancelledError:
            logger.info("💰 Donation worker stopped")

    # Stop chain watcher
    if watcher_task:
        watcher_task.cancel()
        try:
            await watcher_task
        except asyncio.CancelledError:
            logger.info("🔗 Chain watcher stopped")

    logger.info("✅ Application shutdown complete!")


app = FastAPI(
    root_path="/v1",
    openapi_url="/openapi.json" if is_dev else None,
    docs_url="/docs" if is_dev else None,
    redoc_url="/redoc" if is_dev else None,
    lifespan=lifespan,
)

# Enable CORS for your widget
allowed_origins = settings.ALLOWED_ORIGINS.split(",")
allowed_origins = [origin.strip() for origin in allowed_origins if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(donation_link.router)
app.include_router(token_info.router)
app.include_router(donation.router)
app.include_router(auth.router)
app.include_router(chat.router)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    logger.warning(f"HTTPException caught: {exc.status_code} - {exc.detail}")

    return JSONResponse(status_code=exc.status_code, content={"message": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    error_details = exc.errors()
    logger.error(f"Validation error: {error_details}")

    return JSONResponse(status_code=422, content={"message": "Validation error", "details": error_details})


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.critical(f"Unexpected error: {str(exc)}")
    logger.critical(
        "Traceback: %s",
        "".join(traceback.format_exception(type(exc), exc, exc.__traceback__)),
    )

    return JSONResponse(status_code=500, content={"message": "Internal server error"})


@app.get("/health")
async def health_check():
    return {"status": "ok", "environment": settings.ENVIRONMENT}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
