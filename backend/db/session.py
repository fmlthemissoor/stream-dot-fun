import os
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession

try:
    from ..settings import get_settings
except ImportError:
    from settings import get_settings

settings = get_settings()


def get_password() -> str:
    password_file = Path(os.getenv("POSTGRES_PASSWORD_FILE", ""))
    if password_file and password_file.exists():
        with open(password_file) as f:
            return f.read().strip()

    return ""


# The database URL must be updated to use an async driver.
# For example, for PostgreSQL:
# postgresql+asyncpg://user:password@host/db
db_url = settings.DATABASE_URL.replace("<password>", get_password())
if db_url.startswith("postgresql://"):
    db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1)

engine = create_async_engine(
    db_url,
    # echo=settings.ENVIRONMENT == "development",
    echo=False,
    future=True,
    pool_pre_ping=True,
    pool_size=20,
    max_overflow=10,
)


async def get_async_session() -> AsyncSession:
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        yield session
