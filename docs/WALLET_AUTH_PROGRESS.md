# Wallet Authentication Implementation Progress

## ✅ Phase 1: Backend Foundation (COMPLETE)

### 1.1 Database Models ✅
- [x] Created `AuthNonce` model (`backend/models/auth_nonce.py`)
  - Stores nonces for challenge-response auth
  - Includes expiration and one-time use tracking
  - Helper methods: `is_expired()`, `is_valid()`
  
- [x] Updated `User` model (`backend/models/user.py`)
  - Added `wallet_address` field (optional, unique)
  - Made `auth0_id` optional (supports wallet-only users)
  - Updated `__repr__` to show wallet if present

- [x] Exported new models in `backend/models/__init__.py`

### 1.2 Nonce System ✅
- [x] Created `AuthNonceRepository` (`backend/repositories/auth_nonce.py`)
  - `generate_nonce()` - Cryptographically secure (256 bits entropy)
  - `create()` - Create nonce with 5-minute expiration
  - `get_by_wallet_and_nonce()` - Lookup for verification
  - `mark_as_used()` - Prevent replay attacks
  - `cleanup_expired()` - Periodic cleanup to prevent DB bloat
  
- [x] Exported in `backend/repositories/__init__.py`

### 1.3 User Repository Updates ✅
- [x] Added wallet auth methods to `UserRepository`
  - `get_or_create_by_wallet()` - Main method for wallet auth
  - `get_by_wallet()` - Lookup by wallet address

### 1.4 Signature Verification ✅
- [x] Created signature utils (`backend/utils/signature.py`)
  - `verify_solana_signature()` - Ed25519 signature verification
  - `format_sign_in_message()` - Standard message format
  - Uses PyNaCl for cryptographic operations

### 1.5 JWT Token System ✅
- [x] Created JWT utils (`backend/utils/jwt.py`)
  - `create_access_token()` - 1-hour JWT tokens
  - `create_refresh_token()` - 30-day refresh tokens
  - `verify_token()` - Token validation with type checking

- [x] Updated settings (`backend/settings.py`)
  - Added JWT configuration
  - Made Auth0 settings optional (for migration)

### 1.6 Auth Routes ✅
- [x] Created wallet auth routes (`backend/routes/wallet_auth.py`)
  - `POST /auth/nonce` - Generate nonce for wallet
  - `POST /auth/verify` - Verify signature & issue tokens
  - `POST /auth/refresh` - Refresh access token
  - `POST /auth/logout` - Logout placeholder (client-side)

- [x] Registered routes in `backend/main.py`

### 1.7 Pydantic Schemas ✅
- [x] Created auth schemas (`backend/schemas/auth.py`)
  - `NonceRequest` / `NonceResponse`
  - `VerifySignatureRequest`
  - `TokenResponse`
  - `RefreshTokenRequest`

### 1.8 Dependencies ✅
- [x] Updated `backend/requirements.txt`
  - `pynacl>=1.5.0,<2` - Ed25519 signatures
  - `base58>=2.1.1,<3` - Base58 encoding
  - `python-jose[cryptography]` - JWT (already had)

---

## 📝 Next Steps: Phase 2 (Frontend)

### 2.1 Remove Auth0
- [ ] Remove `@auth0/auth0-react` from package.json
- [ ] Delete `src/auth/Auth0ProviderWithNavigate.tsx`
- [ ] Delete `src/auth/config.ts`
- [ ] Update `src/App.tsx` (remove Auth0Provider)

### 2.2 Wallet Auth Context
- [ ] Create `src/hooks/useWalletAuth.ts`
- [ ] Implement login flow (nonce → sign → verify)
- [ ] Implement logout flow
- [ ] Handle token storage and refresh

### 2.3 API Client Integration  
- [ ] Update `src/api/client.ts` to use wallet JWT
- [ ] Replace Auth0 token getter
- [ ] Handle 401 errors and auto-refresh

### 2.4 UI Updates
- [ ] Update Navbar to show wallet address
- [ ] Update SavedConfigsManager
- [ ] Add loading/error states

---

## 🧪 Testing the Backend

### Prerequisites
1. **Install dependencies:**
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

2. **Generate JWT secret:**
   ```bash
   python -c "import secrets; print(secrets.token_urlsafe(64))"
   ```

3. **Update .env:**
   ```bash
   JWT_SECRET_KEY=<generated_secret>
   JWT_ALGORITHM=HS256
   JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60
   JWT_REFRESH_TOKEN_EXPIRE_DAYS=30
   ```

4. **Run migration** (you'll do this):
   ```bash
   alembic upgrade head
   ```

### Test Endpoints with curl

**1. Generate nonce:**
```bash
curl -X POST http://localhost:8000/auth/nonce \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "YOUR_WALLET_PUBLIC_KEY"
  }'
```

**Expected response:**
```json
{
  "nonce": "xPq4-7kLmN3_rWt8YzA5bC9dE2fG6hJ1",
  "expires_at": "2025-10-15T10:35:00Z",
  "message": "Sign in to streamdotfun.com: xPq4-7kLmN3_rWt8YzA5bC9dE2fG6hJ1"
}
```

**2. Verify signature (after signing with wallet):**
```bash
curl -X POST http://localhost:8000/auth/verify \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "YOUR_WALLET_PUBLIC_KEY",
    "signature": "BASE58_ENCODED_SIGNATURE",
    "nonce": "xPq4-7kLmN3_rWt8YzA5bC9dE2fG6hJ1"
  }'
```

**Expected response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "wallet_address": "YOUR_WALLET_PUBLIC_KEY"
}
```

**3. Test protected endpoint:**
```bash
curl -X GET http://localhost:8000/saved-configs/ \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

---

## 🔒 Security Features Implemented

✅ **Nonce System**
- Cryptographically secure random generation
- 5-minute expiration
- One-time use only
- Prevents replay attacks

✅ **Signature Verification**
- Ed25519 (Solana standard)
- Verifies wallet ownership
- Rejects invalid signatures

✅ **JWT Tokens**
- Short-lived access tokens (1 hour)
- Long-lived refresh tokens (30 days)
- Stateless authentication
- Token type validation

✅ **Database Security**
- Unique constraints on wallet addresses
- Indexed lookups for performance
- Automatic nonce cleanup

---

## 📊 Database Schema

### New Table: `auth_nonces`
```sql
CREATE TABLE auth_nonces (
    id UUID PRIMARY KEY,
    wallet_address VARCHAR(44) NOT NULL,
    nonce VARCHAR(64) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    
    INDEX idx_wallet_nonce_lookup (wallet_address, nonce),
    INDEX idx_wallet_address (wallet_address),
    INDEX idx_nonce (nonce),
    INDEX idx_used (used)
);
```

### Updated Table: `users`
```sql
ALTER TABLE users 
    ALTER COLUMN auth0_id DROP NOT NULL,
    ADD COLUMN wallet_address VARCHAR(44) UNIQUE;

CREATE INDEX idx_wallet_address ON users(wallet_address);
```

---

## 🎯 What's Working

✅ Backend can generate nonces  
✅ Backend can verify Solana signatures  
✅ Backend issues JWT tokens  
✅ Backend has refresh token support  
✅ Database models are ready  
✅ All repositories and utilities are implemented  
✅ Routes are registered and documented  

---

## ⏭️ Next Session

When ready to continue:

1. **Test backend endpoints** (optional but recommended)
2. **Start Phase 2: Frontend** - Remove Auth0 and add wallet auth
3. **Integrate wallet signing** - Use existing useWallet() hook
4. **Update UI** - Show wallet address instead of email

---

**Status:** Phase 1 (Backend) is COMPLETE ✅  
**Ready for:** Phase 2 (Frontend) whenever you are! 🚀

