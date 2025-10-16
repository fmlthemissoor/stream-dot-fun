# Environment-Based Configuration

## Overview

The backend now automatically adjusts cookie and CORS settings based on the `ENVIRONMENT` variable. This makes deployment simple - just set `ENVIRONMENT=prod` and everything configures itself correctly.

---

## Dynamic Settings

### **1. Cookie Domain** (`COOKIE_DOMAIN`)

```python
@property
def COOKIE_DOMAIN(self) -> str | None:
    """Cookie domain - enables sharing between main domain and subdomains in production."""
    return ".streamdotfun.com" if self.ENVIRONMENT == "prod" else None
```

| Environment     | Value               | Effect                                                                                                 |
| --------------- | ------------------- | ------------------------------------------------------------------------------------------------------ |
| **Development** | `None`              | Cookies only work on localhost                                                                         |
| **Production**  | `.streamdotfun.com` | Cookies shared across:<br>• `streamdotfun.com`<br>• `www.streamdotfun.com`<br>• `api.streamdotfun.com` |

**Why the leading dot?** The `.` prefix allows cookie sharing across all subdomains.

---

### **2. Cookie Secure Flag** (`COOKIE_SECURE`)

```python
@property
def COOKIE_SECURE(self) -> bool:
    """Secure flag - only send cookies over HTTPS in production."""
    return self.ENVIRONMENT == "prod"
```

| Environment     | Value   | Effect                           |
| --------------- | ------- | -------------------------------- |
| **Development** | `False` | Cookies work on HTTP (localhost) |
| **Production**  | `True`  | Cookies only sent over HTTPS     |

**Security:** In production, cookies cannot be intercepted over insecure HTTP connections.

---

### **3. CORS Allowed Origins** (`ALLOWED_ORIGINS`)

```python
@property
def ALLOWED_ORIGINS(self) -> list[str]:
    """CORS allowed origins - dynamic based on environment."""
    if self.ENVIRONMENT == "prod":
        return [
            "https://streamdotfun.com",
            "https://www.streamdotfun.com",
        ]
    else:
        return [
            "http://localhost:3000",
            "http://localhost:5173",  # Vite default
            "http://localhost:8000",
        ]
```

| Environment     | Allowed Origins                                                               |
| --------------- | ----------------------------------------------------------------------------- |
| **Development** | `http://localhost:3000`<br>`http://localhost:5173`<br>`http://localhost:8000` |
| **Production**  | `https://streamdotfun.com`<br>`https://www.streamdotfun.com`                  |

**Why specific origins?** For `allow_credentials=True` (required for httpOnly cookies), CORS cannot use `*` - you must specify exact origins.

---

## Environment Variable

### **Required:**

```bash
# .env file
ENVIRONMENT=dev   # or "prod"
```

### **Values:**

- **`dev`** (default): Development mode
  - Cookies work on HTTP localhost
  - CORS allows localhost ports
  - API docs enabled

- **`prod`**: Production mode
  - Cookies require HTTPS
  - Cookies shared across streamdotfun.com domain
  - CORS restricted to production domains
  - API docs disabled

---

## Architecture

### **Development Setup:**
```
┌─────────────────────┐
│ http://localhost:5173│  Frontend (Vite)
└──────────┬──────────┘
           │ credentials: 'include'
           ↓
┌─────────────────────┐
│ http://localhost:8000│  Backend (FastAPI)
└─────────────────────┘

Cookies:
  domain: None (localhost only)
  secure: false (HTTP allowed)
```

### **Production Setup:**
```
┌────────────────────────┐
│ https://streamdotfun.com│  Frontend (Static)
└───────────┬────────────┘
            │ credentials: 'include'
            ↓
┌──────────────────────────┐
│ https://api.streamdotfun.com│  Backend (FastAPI)
└──────────────────────────┘

Cookies:
  domain: .streamdotfun.com (shared across subdomains)
  secure: true (HTTPS only)
  samesite: lax (CSRF protection)
```

---

## Cookie Sharing Across Domains

### **How It Works:**

When `COOKIE_DOMAIN=.streamdotfun.com`:

1. **API sets cookie** on `api.streamdotfun.com`:
   ```http
   Set-Cookie: access_token=...; Domain=.streamdotfun.com; HttpOnly; Secure
   ```

2. **Browser stores** cookie for entire `.streamdotfun.com` domain

3. **Frontend on `streamdotfun.com`** automatically sends cookie:
   ```http
   Cookie: access_token=...
   ```

4. **All subdomains** can access the same cookie:
   - `streamdotfun.com` ✅
   - `www.streamdotfun.com` ✅
   - `api.streamdotfun.com` ✅
   - `admin.streamdotfun.com` ✅ (if you add it later)

---

## Security Considerations

### ✅ **Development:**
- HTTP allowed (localhost doesn't have HTTPS)
- Cookies isolated to localhost
- CORS permissive for testing

### ✅ **Production:**
- HTTPS required (secure flag enforced)
- Cookies shared only within `.streamdotfun.com`
- CORS restricted to known origins
- `allow_credentials=True` for cookie support

### ⚠️ **Important:**

1. **Never deploy with `ENVIRONMENT=dev`** in production
2. **Always use HTTPS** in production (cookies won't work otherwise)
3. **Test cookie sharing** between main domain and API subdomain
4. **Monitor CORS errors** if adding new frontend domains

---

## Testing

### **Development:**

```bash
# .env
ENVIRONMENT=dev

# Start backend
uvicorn backend.main:app --reload

# Start frontend
npm run dev

# Cookies should work between localhost:5173 and localhost:8000
```

### **Production:**

```bash
# .env
ENVIRONMENT=prod
JWT_SECRET_KEY=<your-secret>

# Deploy backend to api.streamdotfun.com
# Deploy frontend to streamdotfun.com

# Test cookie sharing:
curl -i -X POST https://api.streamdotfun.com/api/auth/verify \
  -H "Content-Type: application/json" \
  -H "Origin: https://streamdotfun.com" \
  -d '{"wallet_address": "...", "signature": "...", "nonce": "..."}'

# Look for:
# Set-Cookie: access_token=...; Domain=.streamdotfun.com; Secure; HttpOnly
```

---

## Troubleshooting

### **Cookies Not Working in Production:**

1. **Check HTTPS:** Cookies with `secure=true` require HTTPS
   ```bash
   # Should return https://, not http://
   curl -I https://api.streamdotfun.com
   ```

2. **Check Domain:** Verify cookie domain is set correctly
   ```bash
   curl -i -X POST https://api.streamdotfun.com/api/auth/verify ...
   # Look for: Set-Cookie: ...; Domain=.streamdotfun.com
   ```

3. **Check CORS:** Frontend must send `credentials: 'include'`
   ```typescript
   fetch('https://api.streamdotfun.com/api/saved-configs/', {
     credentials: 'include',  // Required!
   });
   ```

4. **Check Origin:** Backend must allow your frontend origin
   ```python
   # Should include https://streamdotfun.com
   print(settings.ALLOWED_ORIGINS)
   ```

### **CORS Errors:**

```
Access to fetch at 'https://api.streamdotfun.com/api/...' from origin 
'https://streamdotfun.com' has been blocked by CORS policy
```

**Solution:** Add origin to `ALLOWED_ORIGINS` in `settings.py`:
```python
return [
    "https://streamdotfun.com",
    "https://www.streamdotfun.com",
    "https://your-new-domain.com",  # Add here
]
```

---

## Summary

✅ **What's Automatic:**
- Cookie domain (localhost vs .streamdotfun.com)
- Cookie secure flag (HTTP vs HTTPS)
- CORS origins (localhost vs production domains)
- API docs visibility

🔧 **What You Control:**
- `ENVIRONMENT` variable (dev vs prod)
- JWT_SECRET_KEY (must be in .env)
- Database URL, API keys, etc.

🚀 **Deployment:**
Just set `ENVIRONMENT=prod` - everything else adjusts automatically!

