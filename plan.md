# Implementation Plan: Auth0 Integration & Widget Configuration Persistence

---

## **Phase 1: Auth0 Setup & Configuration**

### 1.1 Auth0 Account Setup
- **Create Auth0 Account** (if not already done)
  - Go to [auth0.com](https://auth0.com) and sign up
  - Create a new tenant (e.g., `stream-dot-fun`)

### 1.2 Create Auth0 Application
- **Create a Single Page Application (SPA)**
  - Dashboard → Applications → Create Application
  - Name: "Stream.fun Frontend"
  - Type: Single Page Application (React)
  
- **Configure Application Settings:**
  - Allowed Callback URLs: 
    - `http://localhost:5173/callback` (dev)
    - `https://www.streamdotfun.com/callback` (prod)
  - Allowed Logout URLs:
    - `http://localhost:5173` (dev)
    - `https://www.streamdotfun.com` (prod)
  - Allowed Web Origins:
    - `http://localhost:5173` (dev)
    - `https://www.streamdotfun.com` (prod)
  - **Note down:** Domain, Client ID

### 1.3 Create Auth0 API
- **Create API for Backend**
  - Dashboard → Applications → APIs → Create API
  - Name: "Stream.fun Backend API"
  - Identifier: `https://api.streamdotfun.com` (your API identifier/audience)
  - Signing Algorithm: RS256

---

## **Phase 2: Database Models**

### 2.1 User Model (`backend/models/user.py`)
```python
# Fields needed:
- id: UUID (primary key)
- auth0_id: str (unique, indexed) - Auth0 user identifier
- email: str (indexed)
- username: str | None
- created_at: datetime
- updated_at: datetime
```

### 2.2 Saved Widget Configuration Model (`backend/models/saved_widget_config.py`)
```python
# Fields needed:
- id: UUID (primary key)
- user_id: UUID (foreign key to User, indexed)
- config_name: str - User-friendly name for the saved config
- widget_type: str - "market_cap" (extensible for future widgets)

# Market Cap Widget specific fields:
- token_address: str
- goals: JSON - Array of goal objects [{value, text}, ...]
- style_mode: str - "presets" | "custom"
- selected_preset_id: str
- alignment: str | None
- color_overrides: JSON | None - Object with color overrides
- font_styles: JSON | None - Object with font style settings
- widget_config: JSON | None - Progress bar, spacing settings
- add_background_opacity: bool

# Timestamps:
- created_at: datetime
- updated_at: datetime

# Unique constraint on (user_id, config_name)
```

---

## **Phase 3: Backend Implementation**

### 3.1 Install Dependencies
Add to `backend/requirements.txt`:
```
python-jose[cryptography]>=3.3.0,<4  # JWT token validation
```

### 3.2 Auth0 Settings (`backend/settings.py`)
Add environment variables:
```python
AUTH0_DOMAIN: str
AUTH0_API_AUDIENCE: str
AUTH0_ALGORITHMS: str = "RS256"
```

### 3.3 Auth Middleware (`backend/auth.py` - new file)
- Create JWT token validation dependency
- Verify Auth0 tokens using JWKS
- Extract user info from token
- Create `get_current_user` dependency for protected routes

### 3.4 Repositories
- **`backend/repositories/user.py`** - CRUD operations for User model
  - `get_or_create_by_auth0_id()`
  - `get_by_id()`
  - `update()`

- **`backend/repositories/saved_widget_config.py`** - CRUD operations
  - `create()`
  - `get_by_id()`
  - `get_all_by_user_id()`
  - `update()`
  - `delete()`
  - `get_by_user_and_name()` - Check for duplicate names

### 3.5 Schemas (`backend/schemas/saved_widget_config.py`)
- **Request schemas:**
  - `SavedWidgetConfigCreate` - For creating new configs
  - `SavedWidgetConfigUpdate` - For updating existing configs
  
- **Response schemas:**
  - `SavedWidgetConfigResponse` - For returning config data
  - `SavedWidgetConfigListResponse` - For listing user's configs

### 3.6 Routes (`backend/routes/saved_widget_config.py`)
```python
# Protected routes (require authentication):
POST   /saved-configs/                    # Create new config
GET    /saved-configs/                    # List user's configs
GET    /saved-configs/{config_id}         # Get specific config
PUT    /saved-configs/{config_id}         # Update config
DELETE /saved-configs/{config_id}         # Delete config
```

### 3.7 Update `backend/main.py`
- Register the new router
- Ensure CORS includes authentication headers

### 3.8 Database Migration
- Generate Alembic migration for new tables:
  ```bash
  cd backend
  alembic revision --autogenerate -m "Add user and saved_widget_config tables"
  alembic upgrade head
  ```

---

## **Phase 4: Frontend Implementation**

### 4.1 Install Dependencies
Add to `package.json`:
```json
"@auth0/auth0-react": "^2.2.4"
```

### 4.2 Auth0 Configuration
- **Create** `src/auth/Auth0ProviderWithNavigate.tsx`
  - Wrapper for Auth0Provider with react-router navigation
  
- **Create** `src/auth/config.ts`
  - Auth0 configuration (domain, clientId, audience)

### 4.3 Update `src/main.tsx`
- Wrap App with `Auth0ProviderWithNavigate`

### 4.4 API Client Updates (`src/api/client.ts`)
- Add function to get Auth0 access token
- Interceptor to add `Authorization: Bearer <token>` header to requests

### 4.5 New API Module (`src/api/savedWidgetConfig.ts`)
```typescript
// Functions:
- createSavedConfig(data)
- getSavedConfigs()
- getSavedConfig(id)
- updateSavedConfig(id, data)
- deleteSavedConfig(id)
```

### 4.6 Types (`src/types/saved-widget-config.ts`)
```typescript
export interface SavedWidgetConfig {
  id: string;
  userId: string;
  configName: string;
  widgetType: string;
  tokenAddress: string;
  goals: MarketCapGoalInput[];
  styleMode: "presets" | "custom";
  selectedPresetId: ColorPresetName;
  alignment?: Alignment;
  colorOverrides?: Partial<ColorOverrides>;
  fontStyles?: AllFontStyles;
  widgetConfig?: WidgetConfig;
  addBackgroundOpacity: boolean;
  createdAt: string;
  updatedAt: string;
}
```

### 4.7 Navbar Updates (`src/components/navbar/Navbar.tsx`)
**Add:**
- Login button (when not authenticated)
- User profile dropdown (when authenticated):
  - Display user email/name
  - "My Saved Configs" link
  - Logout button

**UI Changes:**
- Add Auth0 hooks: `useAuth0()`
- Show loading state during authentication
- Style to match existing design

### 4.8 MarketCap Page Updates (`src/pages/configure/MarketCap.tsx`)
**Add:**
- **Save Configuration Section** (below step 3, only shown when authenticated):
  - Input field for config name
  - "Save Configuration" button
  - Success/error toast messages

- **Load Configuration Section** (at top, only shown when authenticated):
  - Dropdown/modal to select from saved configs
  - "Load" button
  - Display last modified date

- **Update/Delete Options** (when a config is loaded):
  - "Update" button to overwrite existing config
  - "Delete" button with confirmation

**State Management:**
- Add `currentConfigId` state (null when creating new)
- Add `isSaving`, `isLoading` states
- Add functions to serialize/deserialize widget state

### 4.9 New Page (`src/pages/SavedConfigs.tsx`)
**Purpose:** List all saved configs for the user
**Features:**
- Grid/list view of saved configurations
- Show: name, token address, created date, last modified
- Actions: Load, Edit, Delete
- Empty state when no configs
- Navigate to MarketCap page with config loaded

### 4.10 Router Updates (`src/App.tsx` or main router file)
- Add route: `/saved-configs` → `SavedConfigs` component
- Add route: `/callback` → Auth0 callback handler (handled by Auth0Provider)

---

## **Phase 5: Environment Variables**

### 5.1 Backend (`.env`)
```bash
# Auth0 Configuration
AUTH0_DOMAIN=dev-j6gt60l35zo4ox6i.us.auth0.com
AUTH0_API_AUDIENCE=https://api.streamdotfun.com  # TO BE CREATED NEXT
AUTH0_ALGORITHMS=RS256
```

### 5.2 Frontend (`.env`)
```bash
# Auth0 Configuration
VITE_AUTH0_DOMAIN=dev-j6gt60l35zo4ox6i.us.auth0.com
VITE_AUTH0_CLIENT_ID=akpfQ8QthhGFmtqVGEhZ8ViyzXZpdLIF
VITE_AUTH0_AUDIENCE=https://api.streamdotfun.com

# Feature Flags
# Set to "true" to require email verification before users can save/load widget configs
# Set to "false" (or omit) to allow unverified users (useful for testing without email setup)
VITE_REQUIRE_EMAIL_VERIFICATION=false
```

---

## **Phase 6: Testing Checklist**

### 6.1 Authentication Flow
- ✅ User can click "Login" and be redirected to Auth0
- ✅ After login, user is redirected back with valid token
- ✅ Token is included in API requests
- ✅ Protected routes reject requests without token
- ✅ User can logout successfully

### 6.2 Save/Load Functionality
- ✅ User can save a widget configuration
- ✅ User can view list of saved configs
- ✅ User can load a saved config (all settings restored)
- ✅ User can update an existing config
- ✅ User can delete a config
- ✅ Configs are isolated per user (no access to other users' configs)

### 6.3 Edge Cases
- ✅ Handle duplicate config names gracefully
- ✅ Handle invalid/expired tokens
- ✅ Handle network errors when saving/loading
- ✅ Validate data before saving

---

## **Phase 7: Implementation Order**

1. **Auth0 Setup** (Phase 1)
2. **Backend Auth Infrastructure** (Phase 3.1-3.3)
3. **Database Models** (Phase 2)
4. **Database Migration** (Phase 3.8)
5. **Backend Repositories & Routes** (Phase 3.4-3.7)
6. **Frontend Auth Setup** (Phase 4.1-4.3)
7. **Navbar Integration** (Phase 4.7)
8. **API Client & Types** (Phase 4.4-4.6)
9. **MarketCap Page Integration** (Phase 4.8)
10. **Saved Configs Page** (Phase 4.9-4.10)
11. **Testing** (Phase 6)

---

## **Estimated Complexity:**
- **Auth0 Setup:** 30 min
- **Backend Implementation:** 3-4 hours
- **Frontend Implementation:** 4-5 hours
- **Testing & Refinement:** 2-3 hours
- **Total:** 10-13 hours

---

## **Security Considerations:**
1. ✅ JWT tokens validated on backend (not just trusted)
2. ✅ User can only access their own saved configs
3. ✅ Token stored securely (Auth0 handles this)
4. ✅ HTTPS in production
5. ✅ Proper CORS configuration

---

## **Future Enhancements (Out of Scope for Now):**
- Share configs with other users (public/private toggle)
- Export/import config as JSON
- Config versioning/history
- Default/favorite config marking
- Duplicate config feature
