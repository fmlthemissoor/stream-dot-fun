# Email Verification Check - Quick Reference

## Usage in Components

When implementing save/load widget configs, use this pattern:

```typescript
import { useAuth0 } from "@auth0/auth0-react";

const MyComponent = () => {
  const { user, isAuthenticated, isLoading } = useAuth0();
  
  // Check if user can save/load configs
  const canUseFeature = isAuthenticated && user?.email_verified === true;
  
  if (isLoading) {
    return <div>Loading...</div>;
  }
  
  if (!isAuthenticated) {
    return (
      <div className="text-white">
        Please log in to save configurations
      </div>
    );
  }
  
  if (!user?.email_verified) {
    return (
      <div className="rounded bg-yellow-900/20 border border-yellow-600 p-4 text-yellow-200">
        <p className="font-semibold">Email Verification Required</p>
        <p className="text-sm mt-1">
          Please verify your email address to save configurations. 
          Check your inbox for the verification link.
        </p>
      </div>
    );
  }
  
  // User is authenticated AND email is verified
  return (
    <div>
      {/* Show save/load UI */}
    </div>
  );
};
```

## User Object Properties

From `useAuth0()` hook:

```typescript
user = {
  email: "user@example.com",
  email_verified: true | false,  // ← Check this!
  sub: "auth0|123...",             // Auth0 user ID
  name: "User Name",
  picture: "https://...",          // Avatar URL
  updated_at: "2025-01-15T...",
  // ... other claims
}
```

## Implementation Checklist

- [ ] Import `useAuth0` from `@auth0/auth0-react`
- [ ] Check `isAuthenticated` first
- [ ] Then check `user?.email_verified === true`
- [ ] Show helpful message if email not verified
- [ ] Only render save/load UI when both checks pass

## Where to Use This

- **MarketCap.tsx** - Save/Load configuration buttons
- **Any future widget config pages** - Same pattern
- **Backend (optional)** - Add check in `backend/auth.py` for extra security

---

**Note:** The navbar already shows a warning badge (⚠ Email not verified) in the user dropdown when `email_verified === false`.

