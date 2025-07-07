import os
from pathlib import Path
from typing import Generator

from sqlmodel import Session, create_engine

from ..settings import get_settings

settings = get_settings()


def get_password() -> str:
    password_file = Path(os.getenv("POSTGRES_PASSWORD_FILE", ""))
    if password_file and password_file.exists():
        with open(password_file) as f:
            return f.read().strip()

    return ""


# Create engine based on environment
engine = create_engine(
    settings.DATABASE_URL.replace("<password>", get_password()),
    # echo=settings.ENVIRONMENT == "development",
    echo=False,
    pool_pre_ping=True,
    pool_size=20,
    max_overflow=10,
)


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
