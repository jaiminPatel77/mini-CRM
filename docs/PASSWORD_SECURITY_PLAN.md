# Password & Login Security — Audit and Plan

Status: **Phase 1 BUILT and tested locally on 2026-12-19, not deployed yet** · Plan written 2026-12-15 · Scope: Mini CRM API (.NET), desktop/web app (Angular + Electron)

---

## 1. What exists today (audited in code)

| Area | Today | Verdict |
|---|---|---|
| Password storage | ASP.NET Core `PasswordHasher<User>` (PBKDF2, salted, per-user) — `PasswordHasherService.cs` | ✅ Good |
| Login error message | Wrong email **and** wrong password both return `Invalid email or password.` | ✅ Good |
| Login rate limit | Per **IP**: N attempts/minute on `/auth/login` and `/auth/refresh` (`CredentialRateLimitPolicy`) | ⚠️ Partial — no per-account limit, so attackers rotating IPs are not slowed |
| Timing | When the email does not exist, no hash is computed, so the response is measurably faster | ❌ Lets an attacker discover which emails have accounts |
| Access token | JWT, 15 min, `ClockSkew = 0` | ✅ Good |
| Refresh token | 14 days, stored hashed, single-use rotation, reuse detection revokes all sessions | ✅ Good |
| Deactivating an employee | Revokes their refresh tokens; access token stays valid ≤ 15 min | ⚠️ Acceptable, improvable |
| Password rules | Min 8, not equal to email, needs a letter + a digit/symbol (`PasswordPolicy.cs`) | ⚠️ Below current NIST guidance (see §2) |
| **Change password** | **Does not exist** (no endpoint, no screen) | ❌ Missing |
| **Forgot password** | **Does not exist** — and the server has **no email sending at all** | ❌ Missing |
| **Admin reset** | Company Admin cannot reset an employee's password; Platform Owner cannot reset a Company Admin's | ❌ Missing |
| **Platform Owner recovery** | Only set once from config on first start; changing `PlatformOwner__Password` later does **nothing** | ❌ Missing |
| Failed-login logging / audit | Nothing is logged for failed logins or security events | ❌ Missing |
| Multi-factor authentication | None | ❌ Missing (Phase 3) |

### The immediate risk
The production **Platform Owner** password equals a value published in the public GitHub repo (`docs/passWord.md`, README).
Because there is no change-password feature, **it cannot currently be changed from the app.** The demo accounts
(`admin@acme.com`, `employee@acme.com`, `admin@beta.com`) are test-only and are **not** seeded in production
(`SeedDemoFixtures` is off outside Development), so they are not a production risk.

---

## 2. How others do it (research summary)

Sources: OWASP Forgot Password, Authentication and Session Management cheat sheets; NIST SP 800-63B (rev. 4); GitHub and Zoho help.

**Change password (signed-in user)**
- Always require the **current password** (OWASP), to stop someone using an unlocked, signed-in computer.
- Treat it as a privilege change: renew the session and invalidate older ones (OWASP Session Mgmt).
- Check the new password against breached/common password lists (GitHub uses HaveIBeenPwned data; NIST requires a blocklist).

**Forgot password (self-service)**
- Same response whether or not the account exists ("If that email is registered, we've sent a reset link/code"), with the same timing.
- Send a **random, single-use, short-lived** link or a 6–12 digit code by email; store it securely; rate-limit guesses and requests.
- After reset: **don't auto-login**, invalidate existing sessions, email a "your password was changed" notice (never the password).
- GitHub's reset links expire after **3 hours**; Zoho emails a reset link.
- **No security questions** as the recovery method (NIST forbids prompting them; OWASP: never the only factor).

**Login protection**
- Throttle per **account** (not only per IP), with growing delays (exponential back-off); NIST: at most 100 consecutive failures before disabling.
- Locked users must still be able to use the reset flow. Errors stay generic. Log and review failed logins.
- MFA is "by far the best defence" (OWASP).

**Password rules (NIST 800-63B rev. 4)**
- Min **15** characters for password-only login (8 allowed **when MFA is used**); allow at least 64; **no** composition rules
  ("must contain a symbol"); **no** forced periodic changes; **must** check a blocklist of common/breached passwords and tell the
  user why it was rejected; allow paste and password managers; show-password toggle.

**Admin reset in business software (B2B practice)**
- Admins trigger a reset; they don't see users' passwords. The user gets a temporary credential and **must set a new password at
  next login**. Help-desk/admin resets must verify identity (social-engineering risk).

---

## 3. Recommended design for Mini CRM

Because the server cannot send email yet, recovery is split into **what works now (no email)** and **what needs an email provider**.

### Phase 1 — Works without email (recommended to build now)

**1.1 Change password (every user)**
- API: `POST /api/v1/auth/change-password` `{ currentPassword, newPassword }` — signed-in users only, rate-limited.
- Verifies the current password; applies the password policy (§3.5); new must differ from current.
- On success: new hash, **rotate the user's security stamp** (kills all other sessions immediately, see 1.5), revoke all refresh
  tokens, return a fresh token pair so **this** device stays signed in. Audit event `PasswordChanged`.
- UI: user menu → **Change password** dialog: current / new / confirm, show-password toggles, live rule hints, paste allowed,
  clear success message ("Other devices have been signed out").

**1.2 Admin-assisted reset ("forgot password" without email)**
- Company Admin → Employees → **Reset password** for a member of their own company.
  - Server generates a strong **temporary password**, shown **once** to the admin with a copy button.
  - User is flagged **must change password**; all their sessions are revoked.
  - Guards: admin cannot reset the Platform Owner, cannot reset themselves (use Change password), and cannot reset a user who
    also belongs to **another company** (that needs the Platform Owner).
- Platform Owner → Companies → company → **Reset admin password** (same mechanism).
- Login screen: **"Forgot password?"** link explaining: "Ask your company administrator to reset it" (Phase 2 replaces this
  with self-service email reset).

**1.3 Forced password change at next login**
- Login returns `mustChangePassword: true`; the access token carries a claim that only allows `change-password`, `logout`, `me`.
- The app routes straight to a "Set a new password" screen; nothing else is reachable until done.

**1.4 Platform Owner break-glass reset (owner forgot password)**
- Server-only command, run by someone with SSH access to the server (that access is the proof of identity):
  `docker exec -it minicrm-api dotnet MiniCRM.Api.dll reset-platform-owner`
- Prompts for the new password **without echo** (never as a command-line argument), applies the policy, revokes all Platform Owner
  sessions, writes an audit event. Not reachable over HTTP.

**1.5 Instant sign-out everywhere (security stamp)**
- New `Users.SecurityStamp` value, included in every access token and checked on each request (cached ≤ 30 s).
- Rotated on: password change, admin reset, break-glass reset, deactivation. Old access tokens stop working right away instead of
  living up to 15 minutes.

**1.6 Login hardening**
- **Per-account throttling:** after 5 consecutive failures, lock for 1 min, doubling up to 15 min max (never permanent);
  reset on success. IP limiter stays. Message stays generic: "Invalid email or password. Too many attempts? Wait a few minutes."
- **Timing fix:** verify against a dummy hash when the email doesn't exist, so response time doesn't reveal accounts.
- **Audit log:** new `SecurityAuditEvents` table: login success/failure, lockout, password changed/reset, sessions revoked
  (user, company, IP, user agent, time; never passwords). Structured log lines too, for alerting.

**1.7 Password policy update** (applies to create, change and reset)
- Min **12** characters (raised from 8; NIST's 15 applies to password-only login — revisit when MFA lands in Phase 3), max 128.
- **Blocklist:** reject the most common/breached passwords (offline list shipped with the app, e.g. top 100k) and context words
  (`minicrm`, company name, user's email/name). Tell the user why.
- **Drop** the "letter + digit/symbol" rule (NIST: no composition rules). No forced expiry.
- Existing users are **not** forced to change; the new rules apply the next time they set a password.

**1.8 Cleanup**
- Delete `docs/passWord.md`; replace real-looking passwords in README/docs with placeholders. Dev/test defaults stay in
  test-only code.
- After the Platform Owner password is changed, the published old value is useless, so **rewriting Git history is not needed**.

**DB migration (additive):** `Users.SecurityStamp`, `Users.MustChangePassword`, `Users.PasswordChangedAt`,
`Users.FailedLoginCount`, `Users.LockoutEndUtc`, new table `SecurityAuditEvents`.

**1.9 Extra safeguards because there is no email and no MFA** (decided 2026-12-15)
- **Platform Owner minimum 16 characters** (everyone else 12). It is the most powerful account and is protected by a password only.
- **"Last sign-in" notice:** after login the app shows the previous successful sign-in time and IP address
  ("Last sign-in: 14 Dec, 18:02 from 203.0.113.7"), so users can spot someone else using their account. Uses the audit log.

> **Decision (2026-12-15): Phase 2 and Phase 3 are NOT planned.** Kept below only as reference in case that changes.

### Phase 2 — Self-service "Forgot password" (needs an email provider) — *not planned*
- Choose an email provider (e.g. Amazon SES, Brevo, SendGrid, Microsoft 365/Google Workspace SMTP) and a sender address on a domain
  you own; add SPF/DKIM.
- Flow fits the desktop app: **Forgot password → enter email → 6-digit code by email → enter code + new password** in the app.
  Code: crypto-random, stored hashed, single use, **15 min** expiry, max 5 guesses, max 3 requests/hour per account; identical
  response for unknown emails; no auto-login; revoke sessions; "Your password was changed" email.
- Also email notifications for: password changed, admin reset, lockout.

### Phase 3 — Multi-factor authentication — *not planned*
- Authenticator-app (TOTP) MFA with recovery codes; **required for the Platform Owner**, optional (admin-enforceable) for companies.
- With MFA on, NIST allows the 8-character minimum again.

---

## 4. Changing the Platform Owner password (urgent)

Deploy Phase 1 first (section 7), then:
1. Sign in to production as the Platform Owner (current password).
2. Key button in the header (**Change password**) → enter a new, long, unique password from your password manager (≥ 16 characters recommended).
3. All other Platform Owner sessions are signed out automatically.
4. Confirm the old password no longer works.

If the password is lost later: use the break-glass command (1.4) on the server.

Until then, keep the server's SSH access and the GitHub repo access tight; consider making the GitHub repo **private**
(Settings → General → Danger Zone → Change visibility) since it is currently public.

---

## 5. Verification (definition of done)

- **Unit tests:** policy (length, blocklist, context words, no composition), lockout back-off, security-stamp rotation, temp-password
  generation, timing path executes a hash for unknown users.
- **Integration tests:** change password (wrong current → 400; success → old refresh tokens rejected, old access token → 401,
  new tokens work); admin reset (own company only, not self, not Platform Owner, not multi-company users → 403/400; forced
  change blocks other endpoints); lockout after 5 failures and recovery; audit rows written; no password ever in logs/responses.
- **Frontend tests:** change-password dialog validation and success flow; forced-change routing; admin reset shows temp password once.
- **Manual end-to-end (local):** every role; two devices to confirm "signed out everywhere"; Electron build smoke test.
- **Production:** deploy, apply migration, change Platform Owner password, confirm old one fails.

## 6. Order of work (Phase 1)

1. Migration + security stamp + per-request check
2. Password policy v2 + blocklist
3. Change-password API + UI ← unblocks the Platform Owner password change
4. Login hardening (per-account throttling, timing fix, audit log)
5. Admin reset + forced change (API + UI)
6. Break-glass command
7. Platform Owner 16-character minimum + "last sign-in" notice
8. Docs cleanup, full test run, local end-to-end, then deploy

## 7. Deploying Phase 1

Apply the database migration **before** starting the new API: without the new columns, every sign-in fails. The
migration only adds columns and one table, so the old API keeps working in between. It is safe to run twice.

On the server, from the repository folder:

```bash
# 1. Back up
bash infrastructure/scripts/backup.sh

# 2. Migrate (change user/database if your .env overrides them)
docker exec -i minicrm-postgres psql -v ON_ERROR_STOP=1 -U minicrm_user -d minicrm_db \
  < infrastructure/migrations/20261215120103_AddPasswordSecurity.sql

# 3. Rebuild and start the API
cd infrastructure && docker compose up -d --build api
```

Then deploy the new web app / desktop build, and change the Platform Owner password (section 4).

What people notice: open apps renew their session by themselves. Existing passwords keep working, even short ones;
the new rules apply when a password is created, changed or reset.

## 8. Built differently from the plan, or learned while testing

- **Ended sessions are not treated as theft.** A refresh token ended by logout, password change or reset is only
  refused. Before, a phone left open after a password change would have signed out the device that changed it.
  Replaying a *rotated* token still signs the user out everywhere.
- **Keyboard and number runs count as one character**, so `Name@12345678` is too short.
- **The server's reason is now shown** when adding an employee or company fails. The app used to hide it.
- The break-glass command runs as its own process, so the running API can accept old tokens for up to 30 seconds more.
- Settings: `Security__Lockout__Threshold` (5), `Security__Lockout__BaseMinutes` (1), `Security__Lockout__MaxMinutes` (15).
- `SecurityAuditEvents` is never trimmed automatically, and there is no screen for it yet; read it with SQL.
- The migration SQL was generated and reviewed but has **not** been run against a real PostgreSQL server; the tests use SQLite.
