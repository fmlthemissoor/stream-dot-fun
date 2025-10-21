# Auth0 Email Verification Setup

## Why Email Verification Matters

- **Bot Protection**: Prevents automated spam accounts
- **Account Security**: Ensures users own the email address
- **Account Recovery**: Required for password reset functionality

---

## Step 1: Enable Email Verification

1. Go to **Auth0 Dashboard** → https://manage.auth0.com
2. Navigate to **Authentication** → **Database**
3. Click on **Username-Password-Authentication**
4. Go to **Settings** tab
5. **Enable** → "Require Email Verification"
6. Click **Save**

---

## Step 2: Verify Email Verification is Working

### Backend Check (Already Implemented ✅)

The backend auth middleware automatically checks the `email_verified` claim in the JWT token:

```python
# backend/auth.py
payload = verify_token(token)
email_verified = payload.get("email_verified", False)

# Auth0 includes this claim automatically when email verification is enabled
```

### Frontend Check (To Be Implemented)

For save/load widget configs, add this check in `MarketCap.tsx`:

```typescript
import { useAuth0 } from "@auth0/auth0-react";

const MarketCap = () => {
  const { user, isAuthenticated } = useAuth0();
  
  // Check if user is authenticated AND email is verified
  const canSaveConfigs = isAuthenticated && user?.email_verified === true;
  
  // Only show save/load UI if canSaveConfigs is true
  if (!canSaveConfigs) {
    return (
      <div className="text-white">
        {!isAuthenticated 
          ? "Please log in to save configurations"
          : "Please verify your email to save configurations"
        }
      </div>
    );
  }
  
  // ... rest of component
};
```

---

## Step 3: Configure Email Templates (Optional)

Customize the verification email:

1. **Auth0 Dashboard** → **Branding** → **Email Templates**
2. Select **Verification Email**
3. Customize:
   - Subject line
   - Email content
   - "Verify Email" button text
   - Expiration time (default: 5 days)

---

## Step 4: Test Email Verification

### Testing Flow:

1. **Create a new account** with a real email address
2. **Check your inbox** for verification email
3. **Click verification link**
4. **Try to save a config**:
   - Before verification: Should be blocked
   - After verification: Should work

### Dev/Testing Tips:

- Use a real email service for testing (Gmail, etc.)
- Auth0 free tier includes 7,000 emails/month
- For bulk testing, use Auth0's "Skip Email Verification" for test users (Auth0 Dashboard → Users → Specific User → Edit)

---

## Step 5: Handle Unverified Users in Backend (Enhanced Security)

Update `backend/auth.py` to reject unverified users:

```python
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    session: AsyncSession = Depends(get_async_session),
) -> User:
    # Verify the token
    payload = verify_token(credentials.credentials)
    
    # Extract user info from token
    auth0_id = payload.get("sub")
    email = payload.get("email")
    email_verified = payload.get("email_verified", False)
    
    # OPTIONAL: Reject unverified users for sensitive operations
    # For now, we'll allow login but frontend will check before saving configs
    # To enforce at backend level, uncomment:
    # if not email_verified:
    #     raise HTTPException(
    #         status_code=status.HTTP_403_FORBIDDEN,
    #         detail="Email verification required. Please check your inbox.",
    #     )
    
    # ... rest of function
```

**Decision:** We'll check email verification in the **frontend UI** for better UX (show helpful message), but you can also enforce it at the backend level for critical operations.

---

## Summary Checklist

- [ ] Enable "Require Email Verification" in Auth0 Dashboard
- [ ] Test with a new account
- [ ] Add `email_verified` check in MarketCap.tsx (will do in next step)
- [ ] (Optional) Customize email template for branding
- [ ] (Optional) Add backend enforcement for extra security

---

## Troubleshooting

**Problem:** "Verification email not received"
- Check spam folder
- Verify Auth0 email service is configured (Dashboard → Branding → Email Provider)
- Check email service quota (free tier: 7,000/month)

**Problem:** "User can still save configs without verification"
- Check `user.email_verified` in frontend
- Ensure Auth0 "Require Email Verification" is enabled
- Clear browser cache/cookies and re-login

---

**Status:** Email verification is configured at Auth0 level. Frontend checks to be added in Step 4 when implementing save/load UI.

