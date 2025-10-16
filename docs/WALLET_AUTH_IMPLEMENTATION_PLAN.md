# Wallet Authentication Implementation Plan

## Overview

**Goal:** Replace Auth0 with wallet-based authentication (Solana wallet signature verification)

**Timeline:** 8-12 hours over 2-3 days

**Approach:** Incremental implementation with testing at each phase

---

## Phase 1: Backend Foundation (3-4 hours)

### 1.1 Database Models & Migration
- [ ] Create `AuthNonce` model for challenge-response
- [ ] Update `User` model to support wallet addresses
- [ ] Create Alembic migration
- [ ] Test migration locally

### 1.2 Nonce System
- [ ] Create nonce repository (CRUD operations)
- [ ] Implement secure nonce generation
- [ ] Add nonce expiration logic (5 minutes)
- [ ] Add automatic cleanup for expired nonces

### 1.3 Signature Verification
- [ ] Add Solana signature verification utility
- [ ] Validate wallet ownership via signature
- [ ] Handle Ed25519 signature format

### 1.4 JWT Token System
- [ ] Create JWT token utilities (sign/verify)
- [ ] Define token payload structure
- [ ] Implement token refresh logic
- [ ] Add JWT validation middleware

### 1.5 Auth Routes
- [ ] `POST /auth/nonce` - Request authentication nonce
- [ ] `POST /auth/verify` - Verify signature & issue JWT
- [ ] `POST /auth/refresh` - Refresh JWT token
- [ ] `POST /auth/logout` - Invalidate session (optional)

### 1.6 Security Measures
- [ ] Add rate limiting to auth endpoints
- [ ] Implement brute force protection
- [ ] Add request validation schemas
- [ ] Set up proper CORS for auth endpoints

---

## Phase 2: Frontend Integration (3-4 hours)

### 2.1 Remove Auth0
- [ ] Remove `@auth0/auth0-react` dependency
- [ ] Remove Auth0Provider wrapper
- [ ] Remove Auth0 config file
- [ ] Remove Auth0 token getter from API client

### 2.2 Wallet Auth Context
- [ ] Create `useWalletAuth` hook
- [ ] Implement login flow (nonce → sign → verify)
- [ ] Implement logout flow
- [ ] Store JWT token in localStorage
- [ ] Handle token expiration & refresh

### 2.3 API Client Integration
- [ ] Update API client to use wallet auth JWT
- [ ] Replace Auth0 token getter with wallet JWT getter
- [ ] Handle 401 errors (token expired)
- [ ] Implement automatic token refresh

### 2.4 UI Updates
- [ ] Update Navbar to show wallet address instead of email
- [ ] Add "Connect Wallet" button (reuse existing wallet UI)
- [ ] Update SavedConfigsManager to use wallet auth
- [ ] Add loading/error states for auth flow

### 2.5 User Experience Polish
- [ ] Show shortened wallet address (e.g., "ABC1...XYZ9")
- [ ] Add wallet disconnect button
- [ ] Show connection status indicator
- [ ] Add error messages for auth failures

---

## Phase 3: Security & Testing (1-2 hours)

### 3.1 Security Testing
- [ ] Test nonce replay protection
- [ ] Test signature verification with invalid signatures
- [ ] Test rate limiting (spam nonce requests)
- [ ] Test token expiration handling
- [ ] Test brute force protection

### 3.2 Integration Testing
- [ ] Test full login flow (end-to-end)
- [ ] Test save/load configs with wallet auth
- [ ] Test with multiple wallets (Phantom, Backpack, Solflare)
- [ ] Test logout flow
- [ ] Test token refresh

### 3.3 Error Handling
- [ ] Handle wallet not installed
- [ ] Handle signature rejection by user
- [ ] Handle network errors
- [ ] Handle expired nonces
- [ ] Handle invalid signatures

---

## Phase 4: Cleanup & Documentation (1-2 hours)

### 4.1 Cleanup
- [ ] Remove unused Auth0 code/files
- [ ] Update environment variables documentation
- [ ] Remove Auth0-related dependencies
- [ ] Clean up database (remove Auth0-related data if any)

### 4.2 Documentation
- [ ] Document wallet auth flow
- [ ] Update setup instructions
- [ ] Document security measures
- [ ] Add troubleshooting guide

### 4.3 Environment Setup
- [ ] Document required environment variables
- [ ] Update `.env.example`
- [ ] Add JWT secret generation instructions

---

## Dependencies to Add

### Backend
```txt
# For signature verification
pynacl>=1.5.0,<2  # Ed25519 signature verification
base58>=2.1.1,<3  # Base58 encoding/decoding

# For JWT
python-jose[cryptography]>=3.3.0,<4  # Already have this

# For rate limiting
slowapi>=0.1.9,<1  # Simple rate limiting
```

### Frontend
```json
{
  "dependencies": {
    "bs58": "^5.0.0"  // Base58 encoding (may already have via wallet adapter)
  }
}
```

---

## Environment Variables

### Backend (`.env`)
```bash
# JWT Configuration
JWT_SECRET_KEY=your-secret-key-min-32-chars  # Generate with secrets.token_urlsafe(64)
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60  # 1 hour
JWT_REFRESH_TOKEN_EXPIRE_DAYS=30  # 30 days

# Remove Auth0 variables (no longer needed)
# AUTH0_DOMAIN=...
# AUTH0_API_AUDIENCE=...
# AUTH0_ALGORITHMS=...
```

### Frontend (`.env`)
```bash
# Remove Auth0 variables (no longer needed)
# VITE_AUTH0_DOMAIN=...
# VITE_AUTH0_CLIENT_ID=...
# VITE_AUTH0_AUDIENCE=...
# VITE_REQUIRE_EMAIL_VERIFICATION=...
```

---

## File Structure (New Files)

```
backend/
├── models/
│   └── auth_nonce.py              # NEW: Nonce model
├── repositories/
│   └── auth_nonce.py              # NEW: Nonce CRUD operations
├── schemas/
│   └── auth.py                    # NEW: Auth request/response schemas
├── routes/
│   └── wallet_auth.py             # NEW: Wallet auth endpoints
├── utils/
│   ├── jwt.py                     # NEW: JWT utilities
│   └── signature.py               # NEW: Signature verification
└── alembic/versions/
    └── xxxxx_wallet_auth.py       # NEW: Migration

src/
├── hooks/
│   └── useWalletAuth.ts           # NEW: Wallet auth hook
├── contexts/
│   └── WalletAuthContext.tsx      # NEW: Auth context provider
├── api/
│   └── walletAuth.ts              # NEW: Auth API calls
└── components/
    └── auth/
        ├── WalletLoginButton.tsx  # NEW: Login button component
        └── WalletAvatar.tsx       # NEW: Wallet display component
```

---

## Testing Checklist

### Backend Tests
- [ ] Nonce generation is unique and secure
- [ ] Nonce expires after 5 minutes
- [ ] Nonce can only be used once
- [ ] Signature verification works correctly
- [ ] Invalid signatures are rejected
- [ ] JWT tokens are issued correctly
- [ ] Token expiration works
- [ ] Rate limiting prevents spam

### Frontend Tests
- [ ] Login flow works end-to-end
- [ ] Signature request shows wallet popup
- [ ] JWT is stored and used in API calls
- [ ] Token refresh works automatically
- [ ] Logout clears token
- [ ] Error states display correctly
- [ ] Works with Phantom wallet
- [ ] Works with Backpack wallet
- [ ] Works with Solflare wallet

### Integration Tests
- [ ] Save config requires authentication
- [ ] Load config works with wallet auth
- [ ] API calls include JWT token
- [ ] 401 errors trigger re-authentication
- [ ] Multiple tabs stay in sync

---

## Rollback Plan

If something goes wrong:

1. **Database:** Keep Auth0 migration, add new wallet tables separately
2. **Backend:** Keep auth.py backup before changes
3. **Frontend:** Git branch for wallet auth implementation
4. **Quick rollback:** Revert to Auth0 commit if needed

Since you have no prod users, rollback risk is minimal.

---

## Success Criteria

✅ **Phase 1 Complete:**
- Backend endpoints work in Postman/curl
- Signature verification passes
- JWT tokens are issued correctly

✅ **Phase 2 Complete:**
- Users can login with wallet
- Navbar shows wallet address
- API calls are authenticated

✅ **Phase 3 Complete:**
- All security tests pass
- Error handling works
- Multiple wallets tested

✅ **Phase 4 Complete:**
- Documentation updated
- Auth0 code removed
- Clean, production-ready code

---

## Estimated Timeline

| Phase   | Task                          | Time | Running Total |
| ------- | ----------------------------- | ---- | ------------- |
| 1.1     | Database models               | 1h   | 1h            |
| 1.2-1.4 | Backend auth logic            | 2h   | 3h            |
| 1.5-1.6 | Routes & security             | 1h   | 4h            |
| 2.1-2.2 | Remove Auth0, add wallet auth | 1.5h | 5.5h          |
| 2.3-2.5 | Frontend integration          | 1.5h | 7h            |
| 3       | Testing & debugging           | 2h   | 9h            |
| 4       | Cleanup & docs                | 1h   | 10h           |

**Total: ~10 hours** (add buffer for unexpected issues)

---

## Notes

- **Start with backend** - Get endpoints working first
- **Test incrementally** - Don't wait until end to test
- **Use existing wallet connection** - You already have `useWallet()` hook
- **Keep it simple** - Can add features like "remember me" later
- **Document as you go** - Future you will thank you

---

Ready to start with Phase 1: Backend Foundation? 🚀

