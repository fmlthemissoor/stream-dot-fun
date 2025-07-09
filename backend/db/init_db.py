"""Database initialization utilities."""

from sqlmodel import SQLModel

from backend.db.session import engine
from backend.models import Donation  # noqa: F401 - imported for SQLModel table registration


def create_tables():
    """Create all database tables."""
    SQLModel.metadata.create_all(engine)


def drop_tables():
    """Drop all database tables."""
    SQLModel.metadata.drop_all(engine)


if __name__ == "__main__":
    print("Creating database tables...")
    create_tables()
    print("✅ Database tables created successfully!")
