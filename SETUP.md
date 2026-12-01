# ESC Filler: one-time setup

Do these in order. Each step says what to send back to Claude.

## 1. Supabase (logins + team database), about 15 minutes

1. supabase.com/dashboard → **New organization**. Name it (e.g. your app name), type **Personal**, plan **Free**.
2. **New project**:
   - Name: the app name
   - Database password: click **Generate**. Save it in your password manager; you rarely need it.
   - Region: **Canada (Central)**
   - Create, then wait about 2 minutes.
3. Left menu **SQL Editor** → **New query**. Open `cloud/schema.sql` from the GitHub repo, copy all of it, paste it in, click **Run**. It should say "Success. No rows returned".
4. Left menu **Authentication** → **Emails** (Templates):
   - **Magic link** template: replace the message body with
     `<h2>Your sign-in code</h2><p>Enter this code in the app: <strong>{{ .Token }}</strong></p><p>It expires in 1 hour. If you didn't ask for it, ignore this email.</p>`
     Subject: `Your sign-in code`
   - **Confirm signup** template: same body and subject. (New people get this one the first time.)
5. **Authentication** → **Sign In / Providers** → Email: leave it **enabled**.
6. **Project Settings** → **API Keys**: copy the **Project URL** and the **publishable** key (or the "anon public" key). Both are safe to put in an app; the database rules do the protecting.
   **Send Claude:** the Project URL and the publishable key. Never send the "secret" or "service_role" key.

**Important before coworkers test:** Supabase's built-in email sender is for testing only. It sends about 2 emails an hour, and only to people added to your Supabase team. Before anyone else signs in, connect your own sender under **Authentication → Emails → SMTP Settings**. Brevo (free tier) or Resend (free tier, needs your own domain) both work. Claude can walk you through it once you have the domain and support email.

## 2. Apple Developer Program, $99 USD/year

1. developer.apple.com/programs → **Enroll**. Sign in with your Apple ID (turn on two-factor authentication if asked).
2. Enroll as an **Individual**. Use your legal name exactly as on your ID.
3. Wait for the approval email, usually 1 to 2 days.
4. After approval:
   - developer.apple.com → **Certificates, Identifiers & Profiles** → **Identifiers** → **+** → **App IDs** → App. Bundle ID **explicit**: `ca.<yourname>.app`, using the final app name. **This can't be changed later.** Tick nothing extra and Register.
   - appstoreconnect.apple.com → **Apps** → **+ New App**: platform iOS, the name, language English (Canada), the bundle ID you just made, SKU = anything (e.g. `escapp1`).
   - App Store Connect → **Users and Access** → **Integrations** → **App Store Connect API** → **Team Keys** → **+**. Name it "Codemagic", access **App Manager**. Download the **.p8** file (you only get one chance), and note the **Key ID** and **Issuer ID**.
   **Send Claude:** the bundle ID and the app's **Apple ID** number (App Store Connect → your app → App Information). Keep the .p8 file for the Codemagic step. Don't paste its contents in chat.

## 3. Codemagic (builds the iPhone app on a Mac in the cloud)

1. codemagic.io → **Add your first app** → **GitHub** → pick **ESC-Filler** → project type **Capacitor / Ionic** (or "Other"). It finds `codemagic.yaml` automatically.
2. Personal Account → **Settings** (Integrations) → **Developer Portal** → **Connect** → name it exactly `ESC Filler ASC` → upload the .p8 file and enter the Key ID and Issuer ID.
3. Tell Claude when it's done. Claude sets the bundle ID and Apple ID in `codemagic.yaml` and starts the first build. The build lands in **TestFlight**. Install the free TestFlight app on your iPhone to try it.

## 4. Google Play (Android), $25 USD once

1. play.google.com/console → Personal account → verify your identity.
2. Developer name: the app name. Contact email: the support email, not your personal one.
3. New personal accounts need a 14-day closed test with 12+ testers before the app can go public.

## 5. Before launch
- Support email and domain (e.g. support@yourapp.ca)
- Contact email on the product page (Claude adds it)
- Privacy and terms pages reviewed by a lawyer before charging money
