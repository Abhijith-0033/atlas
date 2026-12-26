# 0028: Password reset and email verification

Status: accepted

- Sign-up sends a verification email (when "Confirm email" is on in the project) and shows a clear "check your email" screen with a resend button limited by a 60-second cooldown. Signing in with an unverified address explains the problem and offers the same resend. Forgot password sends a reset link; the screen never says whether the address has an account.
- Links return to the app. The client uses the PKCE flow, so the address bar carries a short one-time code, not tokens. The password-recovery event can fire while the client is starting, before any screen is listening, so it is recorded at module load (`core/adapters/authEvents`) and the app shows "Choose a new password" before anything else. Setting a new password signs out every other device.
- Problems reported by the auth service (expired or reused links, a link opened in a different browser from the one that requested it) are turned into plain messages (`parseAuthCallback`). With PKCE, opening a link in another browser cannot finish sign-in, but the email is still verified, so the message tells people to sign in.
- Choosing a password follows one rule (8 to 72 characters, not a short list of very common passwords, not containing the email name) used at sign-up, reset and the change-password form. Sign-in never applies it, so existing passwords keep working.
- Not built: rate limiting beyond the 60-second resend delay and the auth service's own limits, breached-password checking, two-factor authentication, and social sign-in. Project settings required: Site URL and Redirect URLs including the deployed origin and the local dev address, "Confirm email" on, and email templates reviewed (see README).
