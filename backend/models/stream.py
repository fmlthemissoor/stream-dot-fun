# from datetime import datetime

# from sqlalchemy import Column, DateTime
# from sqlmodel import Field, SQLModel, func


# class Stream(SQLModel, table=True):
#     __tablename__ = "streams"  # type: ignore

#     # Core Identifiers
#     mint: str = Field(primary_key=True, max_length=44)
#     creator_wallet: str = Field(index=True, max_length=44)

#     # Live State & Timestamps
#     is_live: bool = Field(default=False, index=True)
#     first_seen_at: datetime = Field(
#         sa_column=Column(DateTime(timezone=True), nullable=False, server_default=func.now())
#     )
#     last_live_at: datetime = Field(
#         sa_column=Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())
#     )

#     # Token Metadata
#     name: str = Field(max_length=100)  # Increased length for safety
#     symbol: str = Field(max_length=20)
#     description: str | None = Field(default=None)
#     thumbnail: str | None = Field(default=None)

#     # Creator Profile Data
#     creator_username: str | None = Field(default=None)
#     creator_followers: int | None = Field(default=None)

#     # Other Fetched Metadata
#     previous_stream_count: int | None = Field(default=None)
