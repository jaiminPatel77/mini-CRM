# WhatsApp Setup Guide — Connect WhatsApp to Mini CRM

A step-by-step guide for connecting a WhatsApp number to Mini CRM, written for someone doing this for the first time.
Follow the parts **in order** and tick each box as you go.

> **Time needed:** about 1 hour for the test setup (Parts 1–7), plus 15–30 minutes for a real number (Part 8).
> Meta's review of your display name can take from minutes to a couple of days.

---

## How it works (read this first)

```
Customer's WhatsApp ──► Meta (WhatsApp Cloud API) ──► your server webhook ──► Mini CRM (new lead + message)
Mini CRM reply      ──► your server ──► Meta (WhatsApp Cloud API) ──► Customer's WhatsApp
```

- Mini CRM talks to WhatsApp through Meta's official **WhatsApp Cloud API**, not the WhatsApp Business phone app.
- When a customer sends a message, Meta forwards it to your server at
  `https://minicrm-jaimin.duckdns.org/api/v1/webhooks/whatsapp`.
- The CRM creates a lead (or adds the message to the existing lead with that phone number).
- You reply from the lead's drawer in the CRM, and the reply goes out through Meta.

---

## Part 0 — Decide which phone number to use

You currently chat on the **WhatsApp Business app**. Meta's rule: **a number that is active in the WhatsApp Business app cannot
also be registered on the Cloud API by you directly.** (Meta's "coexistence" feature, where one number works in both the app and the
API, is only offered to registered Meta Tech Providers / Solution Partners. Mini CRM does not support it.)

| Option | What happens | Recommended? |
|---|---|---|
| **A. Test number only** (Meta gives you one for free) | Nothing changes on your phone. Good for learning and testing. Can only chat with up to 5 phone numbers you add. | ✅ Always do this first |
| **B. A new, separate number for the CRM** | Your current Business app number stays exactly as it is. The new number is used only in the CRM. | ✅ **Best choice** |
| **C. Move your current Business app number to the CRM** | You must **delete** the WhatsApp account from the Business app first. After that, this number works **only in the CRM**, not on your phone. Chats on the phone are erased. | ⚠️ Only if you really want this |

For option **B** you need a number that is **not on WhatsApp yet** and can receive an **SMS or voice call** (a new SIM or a landline works).

- [ ] I've decided: **A then B** (recommended) or **A then C**

---

## Part 1 — Before you start (checklist)

- [ ] A **Facebook account** you can log into (preferably with two-factor authentication turned on).
- [ ] The Mini CRM server is running the **latest version** (it is; the WhatsApp reply feature is live).
- [ ] You can sign in to Mini CRM as the **Company Admin** of your company.
- [ ] You (or whoever manages the server) can **SSH into the server** and edit its `.env` file.
- [ ] Your **personal mobile** with WhatsApp, for testing.
- [ ] A safe place to store secrets, such as a password manager. **Never** put tokens or secrets in chat messages, screenshots, Git, or this file.

### Values you will collect (worksheet)

Write down **where** each value lives, not the values themselves, in any shared place. Keep the actual values in your password manager.

| Value | Where you find it | Where it goes | Secret? |
|---|---|---|---|
| App Secret | Meta app → App settings → Basic | Server `.env` → `WhatsApp__AppSecret` | 🔒 Yes |
| Verify Token | **You invent it** (Part 3) | Server `.env` → `WhatsApp__VerifyToken` **and** Meta webhook settings | 🔒 Yes |
| Phone Number ID | Meta app → WhatsApp → API Setup | CRM → WhatsApp Settings | No |
| WhatsApp Business Account ID (WABA ID) | Meta app → WhatsApp → API Setup | CRM → WhatsApp Settings | No |
| Permanent access token | Business Settings → System users (Part 5) | CRM → WhatsApp Settings | 🔒 Yes |
| Two-step PIN (6 digits) | **You invent it** (Part 8) | Only used when registering a real number | 🔒 Yes |

---

## Part 2 — Create the Meta app and get a test number

1. Go to **https://developers.facebook.com** and log in with Facebook.
   If asked, click **Get Started** and register as a developer (verify your phone/email).
2. Click **My Apps** → **Create App**.
3. Choose the use case **"Connect with customers through WhatsApp"** → **Next**.
4. Enter an app name (e.g. `Mini CRM WhatsApp`) and your contact email.
5. Select your **Business portfolio** (business account). If you don't have one, create it when asked
   (use your real business name; you will need it later for business verification).
6. Click **Create app**.
7. In the left menu open **WhatsApp → API Setup** (sometimes shown as **"Start using the API"**).
   - Meta automatically creates a **test phone number** for you.
   - On this page note the **Phone number ID** and **WhatsApp Business Account ID**. These are long numbers, *not* phone numbers.
8. In the **"To"** field on the same page, click **Manage phone number list** → add **your personal mobile number** → enter the code
   WhatsApp sends you. (The test number can only talk to numbers in this list, max 5.)

- [ ] App created
- [ ] Phone Number ID and WABA ID of the test number noted
- [ ] My personal mobile added as a recipient

---

## Part 3 — Set the two secrets on the server

The server needs two values that must match Meta exactly.

### 3.1 Get the App Secret
1. In your Meta app: **App settings → Basic**.
2. Next to **App secret** click **Show** (enter your Facebook password if asked) and copy it into your password manager.

### 3.2 Invent a Verify Token
This is just a long random text that you make up. On your Windows PC, open PowerShell and run:

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 40 | ForEach-Object { [char]$_ })
```

Copy the output into your password manager as the **Verify Token**.

### 3.3 Put both values on the server
1. SSH into the server and go to the folder that contains `docker-compose.yml` (the Mini CRM `infrastructure` folder).
2. Open the `.env` file in that folder (e.g. `nano .env`).
3. Set these lines (replace the placeholders, keep no spaces around `=`):

   ```env
   WhatsApp__AppSecret=PASTE_THE_APP_SECRET_HERE
   WhatsApp__VerifyToken=PASTE_YOUR_VERIFY_TOKEN_HERE
   WhatsApp__ApiVersion=v22.0
   WhatsApp__ApiBaseUrl=https://graph.facebook.com
   ```

   > ⚠️ Do **not** keep the default values from the project's `appsettings.json`. They are public in the code.

4. Save the file, then **recreate** the API container so it reads the new values.
   (A plain `restart` does **not** reload `.env`.)

   ```bash
   docker compose up -d api
   ```

5. Check it started cleanly:

   ```bash
   docker logs minicrm-api --tail 50
   ```

- [ ] App Secret and Verify Token saved in my password manager
- [ ] Both set in the server `.env`
- [ ] API container recreated and running

---

## Part 4 — Connect the webhook in Meta

1. In your Meta app: **WhatsApp → Configuration** (the Webhooks section).
2. Click **Edit** next to *Callback URL* and enter:
   - **Callback URL:** `https://minicrm-jaimin.duckdns.org/api/v1/webhooks/whatsapp`
   - **Verify token:** the exact Verify Token from Part 3.2
3. Click **Verify and save**.
   - ✅ Success means Meta reached your server and the token matched.
   - ❌ If it fails, see *Troubleshooting* below. Almost always the token is different, or the container wasn't recreated.
4. Under **Webhook fields**, find **`messages`** and click **Subscribe**.
5. Optional quick check: click **Test** next to `messages`. Meta sends a sample message to your server
   (it uses a fake phone number ID, so it won't create a lead; that's expected).

- [ ] Webhook verified and saved
- [ ] Subscribed to the `messages` field

---

## Part 5 — Create a permanent access token

The token shown on the API Setup page **expires after about 24 hours**. The CRM needs a **permanent** one.

1. Go to **https://business.facebook.com** → **Settings** (Business Settings).
2. **Users → System users → Add**.
   - Name: e.g. `minicrm-system-user`
   - Role: **Admin**
3. Select the new system user → **Assign assets**:
   - **Apps** → your Mini CRM app → **Full control** (Manage app).
   - **WhatsApp accounts** → your WhatsApp Business Account → **Full control**.
   - Click **Assign assets**.
4. Click **Generate token**:
   - App: your Mini CRM app.
   - Expiry: choose **Never** (if offered).
   - Permissions: tick **`whatsapp_business_messaging`**, **`whatsapp_business_management`** and **`business_management`**.
   - Click **Generate token**, then **copy it immediately** into your password manager. Meta shows it only once.

- [ ] Permanent token created and stored safely

---

## Part 6 — Add the WhatsApp number in Mini CRM

1. Open Mini CRM and sign in as **Company Admin**.
2. Go to **WhatsApp Settings** → add a new account.
3. Fill in:

   | Field | What to enter |
   |---|---|
   | Display Name | Any friendly name, e.g. `Sales WhatsApp` |
   | Display Phone Number | The number in international format, e.g. `+1 555 123 4567` (for the test number, copy it from API Setup) |
   | Phone Number ID | From Meta → API Setup (long number) |
   | WhatsApp Business Account ID (WABA ID) | From Meta → API Setup (long number) |
   | System User Permanent Access Token | The token from Part 5 |

4. Save. The account should show as **Active** with a token stored. (The token is encrypted on the server and never shown again.)
5. The settings page also shows the **webhook URL** with a copy button. It must match what you entered in Meta in Part 4.

- [ ] Account added and Active in the CRM

---

## Part 7 — Test end to end

1. From **your personal WhatsApp**, send a message (e.g. `Hello, I want a quote`) **to the test number**.
2. Within a few seconds, in Mini CRM:
   - A **new lead** appears with your number and name, source **WhatsApp**.
   - The dashboard's *Latest Messages* shows your message.
3. Open the lead → in the drawer type a reply → **Send**.
4. The reply arrives on your personal WhatsApp. 🎉

- [ ] Incoming message created a lead
- [ ] Reply from the CRM arrived on my phone

If this works, your setup is correct. Now move to a real number.

---

## Part 8 — Use a real phone number

### 8.1 (Option C only) Free up your current Business app number
Skip this if you use a **new** number (option B).

1. On your phone, open each important chat → **⋮ → More → Export chat** and save the exports. History is **not** transferred to the CRM.
2. In the WhatsApp Business app: **Settings → Account → Delete account**, then confirm with your number.
3. Wait a few minutes before continuing.

### 8.2 Add the number in Meta
1. Meta app → **WhatsApp → API Setup** → **Add phone number**.
2. Fill in the **business profile** and **display name**. It must reasonably match your business name or Meta will reject it.
3. Enter the phone number and choose **SMS** or **Voice call** to receive the code, then enter the code.
4. Note the new number's **Phone Number ID** (it's different from the test number's).

### 8.3 Register the number with a PIN
Invent a **6-digit PIN** and store it in your password manager. This is WhatsApp two-step verification for the number.
Run this in PowerShell, replacing `PHONE_NUMBER_ID`, `YOUR_PERMANENT_TOKEN` and `123456` with your own values:

```powershell
curl.exe -X POST "https://graph.facebook.com/v22.0/PHONE_NUMBER_ID/register" -H "Authorization: Bearer YOUR_PERMANENT_TOKEN" -H "Content-Type: application/json" -d '{\"messaging_product\":\"whatsapp\",\"pin\":\"123456\"}'
```

✅ Expected answer: `{"success":true}`

> Tip: afterwards clear your PowerShell history (`Clear-History`) so the token isn't left in it.

### 8.4 Make sure your WhatsApp account sends messages to your app
Run once (replace `WABA_ID` and `YOUR_PERMANENT_TOKEN`):

```powershell
curl.exe -X POST "https://graph.facebook.com/v22.0/WABA_ID/subscribed_apps" -H "Authorization: Bearer YOUR_PERMANENT_TOKEN"
```

✅ Expected answer: `{"success":true}`

### 8.5 Switch the CRM to the real number
1. Mini CRM → **WhatsApp Settings** → add the real number with **its** Phone Number ID (same WABA ID and token).
2. **Suspend** (or remove) the test number account.
3. Repeat the test from Part 7, but message the **real number** from your personal WhatsApp.

- [ ] Real number added, registered and subscribed
- [ ] Real number tested end to end

---

## Part 9 — Business verification and limits

Until Meta **verifies your business**, you get:
- at most **2** registered phone numbers;
- business-started conversations with at most **250 different customers per 24 hours**. (Replies to customers who wrote to you first are not limited this way.)

To raise limits: **Business Settings → Security Center → Start verification** (needs business documents such as a registration certificate,
GST/tax document or utility bill in the business name, plus a matching website or email domain).

---

## What Mini CRM can and can't do with WhatsApp (today)

| Feature | Status |
|---|---|
| Receive customer text messages → auto-create/update leads | ✅ |
| Reply with free-form text from the lead drawer | ✅ within 24 hours of the customer's last message |
| Several WhatsApp numbers per company, suspend/activate, replace token | ✅ |
| Start a new conversation / message after 24 hours | ❌ needs Meta-approved **message templates** (not built yet) |
| Photos, voice notes, documents, location | ⚠️ shown as placeholders like `[Image]`; files are not downloaded yet |
| Delivered / read ticks | ❌ not shown yet |

**The 24-hour rule:** when a customer messages you, a 24-hour window opens (and restarts with each new message from them).
Inside it you can reply freely. After it closes the CRM shows: *"The 24-hour customer service window has closed…"*,
and you must wait until the customer writes again.

---

## Troubleshooting

To see what the server received, run on the server:

```bash
docker logs minicrm-api --since 10m 2>&1 | grep -i -E "webhook|inbox|whatsapp"
```

| Problem | Likely cause | Fix |
|---|---|---|
| **Verify and save** fails in Meta | Verify Token in Meta ≠ `WhatsApp__VerifyToken` on server, or container not recreated | Re-copy the token exactly; run `docker compose up -d api` |
| Log says `Webhook signature verification failed` | `WhatsApp__AppSecret` on the server ≠ Meta's App Secret | Copy the App Secret again (App settings → Basic), recreate the container |
| Log says `PhoneNumberId '…' is not mapped to any company` | The Phone Number ID in CRM WhatsApp Settings is wrong or missing | Copy the exact Phone Number ID from API Setup into the CRM |
| Log says `… belongs to a Suspended account` | That number is suspended in the CRM | Activate it in WhatsApp Settings |
| No log lines at all when you send a message | `messages` field not subscribed, or (real number) app not subscribed to the WABA | Part 4 step 4; Part 8.4 |
| Test number doesn't receive my message | Your phone isn't in the test recipient list | Part 2 step 8 |
| Reply fails: *24-hour window has closed* | Customer's last message is older than 24 h | Ask the customer to message you first |
| Reply fails with an access token error | Token expired (temporary token) or missing permissions | Create a permanent token (Part 5) and use **Replace token** in WhatsApp Settings |
| Register (8.3) says the number is already in use | Number is still active in a WhatsApp / Business app | Delete it from the app first (8.1), wait, retry |

---

## Security rules (important)

- 🔒 Never share the **App Secret**, **permanent token** or **PIN** in chat, email, screenshots or Git.
- 🔒 If a token or secret leaks: create a new token (Part 5), **Replace token** in CRM WhatsApp Settings, delete the old system-user token in
  Business Settings, and for the App Secret click **Reset** in App settings → Basic, then update the server `.env` (Part 3.3).
- 🔒 Keep two-factor authentication on your Facebook and Meta Business accounts.
- 🔒 Only the Company Admin can add numbers, change tokens or suspend numbers in the CRM's WhatsApp Settings.

---

## Done checklist

- [ ] Part 2 — Meta app + test number
- [ ] Part 3 — Server secrets set and container recreated
- [ ] Part 4 — Webhook verified, `messages` subscribed
- [ ] Part 5 — Permanent token
- [ ] Part 6 — Number added in CRM
- [ ] Part 7 — Test passed (in and out)
- [ ] Part 8 — Real number live
- [ ] Part 9 — Business verification started (optional, raises limits)
