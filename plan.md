### **Adjusted Plan: Refactoring Stream Data Persistence and Delivery**

The architecture uses a hybrid PostgreSQL and Redis approach. PostgreSQL serves as the persistent single source of truth for all stream data, while Redis provides a high-speed cache and state management layer to protect the database and accelerate API responses.

---

#### **Part 1: The Data Model**

We will introduce two new tables to the database using `SQLModel`.

**1. `Stream` Model (The Central Directory)**

This table will contain one row for every unique token that has ever been streamed, holding its latest known metadata.

*File: `backend/models/stream.py`*
```python
from datetime import datetime
from sqlmodel import Field, SQLModel, Column, DateTime, func

class Stream(SQLModel, table=True):
    __tablename__ = "streams"

    # Core Identifiers
    mint: str = Field(primary_key=True, max_length=44)
    creator_wallet: str = Field(index=True, max_length=44)

    # Live State & Timestamps
    is_live: bool = Field(default=False, index=True)
    first_seen_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False, server_default=func.now()))
    last_live_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()))

    # Token Metadata
    name: str = Field(max_length=100) # Increased length for safety
    symbol: str = Field(max_length=20)
    description: str | None = Field(default=None)
    thumbnail: str | None = Field(default=None)
    
    # Creator Profile Data
    creator_username: str | None = Field(default=None)
    creator_avatar: str | None = Field(default=None)
    creator_followers: int | None = Field(default=None)

    # Other Fetched Metadata
    previous_stream_count: int | None = Field(default=None)
```

**2. `StreamSnapshot` Model (The Time-Series Data)**

This table will store historical data points for each stream, allowing for trend analysis.

*File: `backend/models/stream_snapshot.py`*
```python
from datetime import datetime
from uuid import UUID, uuid4
from sqlmodel import Field, SQLModel, Column, DateTime, func

class StreamSnapshot(SQLModel, table=True):
    __tablename__ = "stream_snapshots"

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    stream_mint: str = Field(foreign_key="streams.mint", index=True, max_length=44)
    
    timestamp: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False, server_default=func.now()), index=True)

    # Time-series Metrics
    market_cap_usd: float
    viewer_count: int
    messages_per_minute: float
```

---

#### **Part 2: The Worker Logic (`stream_data_worker`)**

The worker's loop will manage all fetching, state detection, and database writes.

**Worker Flow (every 15 seconds for live status, every 1-5 minutes for snapshots):**

1.  **Fetch Live Mints:** Get the latest list of live mints from the `pump.fun` API (`live_api_mints`).
2.  **Get Known Live Mints:** Fetch the set of mints from the previous cycle from a Redis set (`known_live_mints`).
3.  **Detect State Changes:**
    *   **New/Returning Streams:** Mints in `live_api_mints` but not `known_live_mints`.
    *   **Ended Streams:** Mints in `known_live_mints` but not `live_api_mints`.
4.  **Process Ended Streams:**
    *   For each ended mint, execute a bulk update on the `streams` table: `SET is_live = false`.
5.  **Process New/Returning Streams:**
    *   For each new/returning mint, fetch all its metadata (token info, creator profile, prev. stream count).
    *   Use an `UPSERT` operation (e.g., PostgreSQL's `ON CONFLICT DO UPDATE`) to create a new record in the `streams` table or update the existing one. Set `is_live = true` and update all metadata fields.
6.  **Record Time-Series Snapshots (Periodic Task):**
    *   Independently, on a slightly longer interval (e.g., every minute), the worker fetches the current market cap, viewers, etc., for all streams where `is_live = true`.
    *   It then performs a bulk `INSERT` of new rows into the `stream_snapshots` table.
7.  **Update Redis State:**
    *   Replace the `known_live_mints` set in Redis with the `live_api_mints` for the next cycle.

---

#### **Part 3: The API Endpoints**

The backend will expose clean, read-only, and cached endpoints for the frontend.

**1. `GET /streams` (For the Explore Page)**

*   **Functionality:** Queries the `streams` table.
*   **Parameters:** Supports filtering, sorting, and pagination.
    *   `?is_live=true` (default)
    *   `?sort_by=last_live_at&order=desc`
    *   `?page=1&limit=50`
*   **Caching:** Endpoint results will be cached in Redis for 15 seconds to handle high traffic and prevent redundant DB queries.

**2. `GET /streams/{mint}/history` (For Future Analytics)**

*   **Functionality:** Queries the `stream_snapshots` table for a specific mint.
*   **Parameters:** Supports time ranges.
    *   `?since=...`
    *   `?until=...`
*   **Response:** Returns a list of historical data points, perfect for rendering charts on the frontend.
