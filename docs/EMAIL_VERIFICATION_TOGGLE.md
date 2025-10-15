# Email Verification Toggle - Quick Reference

## Overview

Email verification can be toggled on/off using the `VITE_REQUIRE_EMAIL_VERIFICATION` environment variable. This is useful for:
- **Development**: Test save/load features without setting up email verification
- **Production**: Require verified emails for security and spam prevention

---

## Configuration

### Environment Variable

Add to your `.env` file (frontend):

```bash
# Disable email verification (for testing)
VITE_REQUIRE_EMAIL_VERIFICATION=false

# Or enable it (for production)
VITE_REQUIRE_EMAIL_VERIFICATION=true
```

**Default behavior:** If the variable is not set or set to anything other than `"true"`, email verification is **NOT required**.

---

## How It Works

### When `VITE_REQUIRE_EMAIL_VERIFICATION=false` (Development)
- ✅ Users can save/load configs immediately after login
- ✅ No email verification required
- ✅ No warning badges shown in navbar
- ✅ No "Email Verification Required" message in SavedConfigsManager

### When `VITE_REQUIRE_EMAIL_VERIFICATION=true` (Production)
- ⚠️ Users must verify their email before saving/loading configs
- ⚠️ Yellow warning badge shown in navbar: "⚠ Email not verified"
- ⚠️ SavedConfigsManager shows verification required message
- ✅ Only verified users can access save/load features

---

## Where It's Used

The flag is checked in:

1. **`src/auth/config.ts`**
   - Exports `requireEmailVerification` constant
   - Reads from `VITE_REQUIRE_EMAIL_VERIFICATION` env var

2. **`src/components/configure/SavedConfigsManager.tsx`**
   - Line 24: `canUseFeature = isAuthenticated && (!requireEmailVerification || isEmailVerified)`
   - Line 138: Conditionally shows "Email Verification Required" message

3. **`src/components/navbar/Navbar.tsx`**
   - Line 139: Desktop dropdown - conditionally shows "⚠ Email not verified" badge
   - Line 193: Mobile menu - conditionally shows "⚠ Email not verified" badge

---

## Testing Scenarios

### Scenario 1: Testing Without Email Verification
```bash
# .env
VITE_REQUIRE_EMAIL_VERIFICATION=false
```
1. Start app, log in
2. Navigate to Market Cap config page
3. Save a configuration ✅ Works immediately!

### Scenario 2: Testing With Email Verification (Production-like)
```bash
# .env
VITE_REQUIRE_EMAIL_VERIFICATION=true
```
1. Start app, sign up with new account
2. Navigate to Market Cap config page
3. See "Email Verification Required" message ⚠️
4. Check email, click verification link
5. Refresh page
6. Save a configuration ✅ Now works!

---

## Production Setup

For production, you should:

1. **Set the env var to `true`:**
   ```bash
   VITE_REQUIRE_EMAIL_VERIFICATION=true
   ```

2. **Enable email verification in Auth0:**
   - Follow steps in `docs/AUTH0_EMAIL_VERIFICATION_SETUP.md`

3. **Customize email templates in Auth0:**
   - Add your branding
   - Ensure verification link works

---

## Troubleshooting

**Problem:** Users still can't save configs after verifying email

**Solution:** 
- Check that `user.email_verified` is `true` in the JWT token
- User may need to log out and log back in for the token to refresh
- Check browser console for any API errors

**Problem:** Verification toggle not working

**Solution:**
- Ensure `.env` file is in the root of the project
- Restart Vite dev server after changing env vars
- Check browser console: `import.meta.env.VITE_REQUIRE_EMAIL_VERIFICATION` should show your value

---

## Code Reference

```typescript
// src/auth/config.ts
export const requireEmailVerification = import.meta.env.VITE_REQUIRE_EMAIL_VERIFICATION === "true";

// Usage in components
import { requireEmailVerification } from "../../auth/config";

const canUseFeature = isAuthenticated && (!requireEmailVerification || isEmailVerified);
```

---

**Tip:** For most development work, keep `VITE_REQUIRE_EMAIL_VERIFICATION=false` to avoid email verification delays!

