# Design Decision: JSONB for Widget Configurations

## Summary

The `SavedWidgetConfig` model now stores the entire widget configuration in a **single JSONB column** instead of multiple separate columns.

---

## The Change

### Before (Multiple Columns):
```python
class SavedWidgetConfig(SQLModel, table=True):
    # ... basic fields ...
    token_address: str
    goals: str | None  # JSON string
    style_mode: str
    selected_preset_id: str
    alignment: str | None
    color_overrides: str | None  # JSON string
    font_styles: str | None  # JSON string
    widget_config: str | None  # JSON string
    add_background_opacity: bool
```

### After (Single JSONB Column):
```python
class SavedWidgetConfig(SQLModel, table=True):
    id: UUID
    user_id: UUID
    config_name: str
    widget_type: str
    config_data: dict[str, Any]  # JSONB - entire config
    created_at: datetime
    updated_at: datetime
```

---

## Why This Is Better

### 1. **Flexibility**
- ✅ Add new widget types without migrations
- ✅ Add new fields to existing widgets without migrations
- ✅ Different widget types can have completely different configs
- ✅ Frontend can evolve without backend changes

### 2. **Simplicity**
- ✅ **Before:** 100+ lines of serialization/deserialization code
- ✅ **After:** Direct storage, PostgreSQL handles JSON automatically
- ✅ Cleaner routes - no manual JSON parsing
- ✅ Easier to understand and maintain

### 3. **Frontend-Friendly**
- ✅ Frontend state maps directly to `config_data`
- ✅ No need to split data across multiple fields
- ✅ Save entire MarketCap component state as-is

### 4. **Code Comparison**

**Before (Complex):**
```python
# Serialize JSON fields manually
config_dict = {
    "token_address": data.token_address,
    "goals": json.dumps(data.goals),  # Manual conversion
    "style_mode": data.style_mode,
    "color_overrides": json.dumps(data.color_overrides),  # Manual
    # ... 10 more fields ...
}

# Then deserialize on read
response_data = {
    "token_address": config.token_address,
    "goals": json.loads(config.goals),  # Manual parsing
    # ... 10 more fields ...
}
```

**After (Simple):**
```python
# Create - direct storage
config = SavedWidgetConfig(
    user_id=user.id,
    config_name=data.config_name,
    widget_type=data.widget_type,
    config_data=data.config_data,  # That's it!
)

# Read - direct retrieval
return SavedWidgetConfigResponse.model_validate(config)
```

---

## Database Schema

### Table: `saved_widget_configs`

| Column        | Type         | Description                   |
| ------------- | ------------ | ----------------------------- |
| `id`          | UUID         | Primary key                   |
| `user_id`     | UUID         | Foreign key to users          |
| `config_name` | VARCHAR(100) | User-friendly name            |
| `widget_type` | VARCHAR(50)  | "market_cap", etc.            |
| `config_data` | **JSONB**    | Complete widget configuration |
| `created_at`  | TIMESTAMP    | Creation time                 |
| `updated_at`  | TIMESTAMP    | Last update time              |

**Indexes:**
- Primary key on `id`
- Foreign key on `user_id` (with CASCADE delete)
- Unique constraint on `(user_id, config_name)`

---

## Example config_data Structure

```json
{
  "tokenAddress": "9hAv86YoASGuqURNbjo6SwBF5RPX6g8RMohzs9X8pump",
  "goals": [
    {"value": "100000", "text": "First goal!"},
    {"value": "500000", "text": "Second goal!"},
    {"value": "1000000", "text": "Moon!"}
  ],
  "styleMode": "custom",
  "selectedPresetId": "light",
  "alignment": "center",
  "colorOverrides": {
    "marketCapText": "#ffffff",
    "goalText": "#00ff00",
    "goalReachedText": "#ffd700",
    "progressBarFill": "#4caf50",
    "progressPercentText": "#ffffff",
    "progressBarBg": "#2c2c2c"
  },
  "fontStyles": {
    "marketCap": {
      "family": "Arial",
      "sizePx": 45,
      "weight": 700,
      "italic": false,
      "stroke": {"widthPx": 2, "color": "#000000"},
      "glow": {"blurPx": 5, "color": "#ffffff"}
    },
    "goals": {
      "family": "Arial",
      "sizePx": 27,
      "weight": 600,
      "italic": false
    },
    "progress": {
      "family": "Arial",
      "sizePx": 27,
      "weight": 600,
      "italic": false
    }
  },
  "widgetConfig": {
    "progressBar": {
      "widthPercent": 70,
      "thicknessPx": 17,
      "borderRadiusPx": 12,
      "percentPosition": "bottom-center"
    },
    "spacing": {
      "marketCapToGoalsPx": 0,
      "goalsToProgressPx": 0
    }
  },
  "addBackgroundOpacity": false
}
```

---

## API Changes

### Request Schema (Simplified):
```python
class SavedWidgetConfigCreate(BaseModel):
    config_name: str  # Required
    widget_type: str = "market_cap"  # Default
    config_data: dict[str, Any]  # The whole config!
```

### Response Schema:
```python
class SavedWidgetConfigResponse(BaseModel):
    id: UUID
    user_id: UUID
    config_name: str
    widget_type: str
    config_data: dict[str, Any]  # Full config returned
    created_at: datetime
    updated_at: datetime
```

---

## Future Extensions

With this design, adding new widgets is trivial:

### Example: "Subathon Timer" Widget
```python
# No backend changes needed!
config_data = {
  "initialTimeMinutes": 60,
  "incrementSeconds": 30,
  "maxTimeHours": 24,
  "theme": "neon",
  "fontSize": 72,
  "showMilliseconds": true
}
```

### Example: "Top Donors" Widget
```python
config_data = {
  "topCount": 10,
  "displayMode": "leaderboard",
  "showAvatars": true,
  "animationStyle": "slide",
  "refreshIntervalSeconds": 30
}
```

Just change `widget_type` and provide appropriate `config_data`. **No migrations, no backend changes!**

---

## PostgreSQL JSONB Benefits

1. **Binary format** - faster than text JSON
2. **Indexable** - can create GIN indexes on JSONB columns if needed
3. **Queryable** - can filter by JSON keys/values (if needed later)
4. **Validated** - PostgreSQL ensures valid JSON
5. **Compressed** - efficient storage

Example future query (if needed):
```sql
-- Find all configs using a specific token
SELECT * FROM saved_widget_configs 
WHERE config_data->>'tokenAddress' = '9hAv86Yo...';
```

---

## Migration Impact

The migration will create:
```sql
CREATE TABLE saved_widget_configs (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    config_name VARCHAR(100) NOT NULL,
    widget_type VARCHAR(50) NOT NULL DEFAULT 'market_cap',
    config_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_user_config_name UNIQUE (user_id, config_name)
);

CREATE INDEX idx_saved_widget_configs_user_id ON saved_widget_configs(user_id);
```

---

## Conclusion

Using JSONB for widget configurations is the right choice because:
- ✅ Simpler code (100+ lines of complexity removed)
- ✅ More flexible (no migrations for new features)
- ✅ Better frontend integration (direct state storage)
- ✅ Future-proof (any widget type, any structure)
- ✅ PostgreSQL native support (fast, efficient, queryable)

This design scales better and is easier to maintain long-term.

