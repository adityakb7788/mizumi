# Mizumi 🌸
React + Vite + Firebase (Auth, Firestore). Realtime sync across devices.

## Setup
1. Firebase console: create project, add Web app, enable Authentication (Email/Password, Google), create Firestore DB.
2. `cp .env.example .env` and fill values, including `VITE_QUOTE_API_KEY` from API Ninjas.
3. Deploy the Firebase Functions backend and Firestore rules (see Security deployment below).
4. `npm install && npm run dev`

## Deploy (Vercel or Netlify)
Import repo, add the four `VITE_FIREBASE_*` vars and `VITE_QUOTE_API_KEY`, deploy (build `npm run build`, output `dist`).
Then add the deployed domain in Firebase > Authentication > Settings > Authorized domains.

The quote API key is used by the browser and is therefore visible to visitors; use an API-key restriction or a server-side proxy for production secrets.

## Security deployment
Single-device login uses the callable Cloud Function in `functions/` and the session check in `firestore.rules`. A successful sign-in becomes the active session; older devices are signed out when their next Firestore request is rejected. The function issues a Firebase custom token with a unique session claim, which the rules compare against the server-managed session record. Deploy the updated web app before enforcing the rules so clients can register/verify their session.

1. Select the Firebase project with `firebase use --add` (or pass `--project <project-id>` to deploy commands).
2. Deploy the function first with `firebase deploy --only functions`.
3. Deploy the updated web app and let signed-in clients load it so they register their active session.
4. Enforce the rules with `firebase deploy --only firestore:rules`.

Cloud Functions deployment requires the Firebase project to use the Blaze billing plan. Configure budget alerts. If custom-token creation fails:

1. In Google Cloud Console, select the same project as Firebase and enable **IAM Service Account Credentials API**.
2. Open **Cloud Functions** → `claimSingleDeviceSession` → **Details** and note its **Runtime service account**.
3. Open **IAM & Admin** → **Service Accounts** → the service account used to sign tokens (normally the function runtime service account) → **Permissions** → **Grant access**. Add the runtime service account as the principal and grant **Service Account Token Creator**. This provides `iam.serviceAccounts.signBlob` on the signing account.
4. Redeploy `claimSingleDeviceSession` so the explicit signing-failure log is active, then inspect that function's **Logs** tab.

Never download or commit a service-account key. The rules compare a unique claim in the Firebase-issued custom token against the server-managed per-user session record; do not remove that rule or let clients write the session record directly.
