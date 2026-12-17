# Mizumi 🌸
React + Vite + Firebase (Auth, Firestore). Realtime sync across devices.

## Setup
1. Firebase console: create project, add Web app, enable Authentication (Email/Password, Google), create Firestore DB.
2. `cp .env.example .env` and fill values, including `VITE_QUOTE_API_KEY` from API Ninjas.
3. Publish `firestore.rules` (Firestore > Rules).
4. `npm install && npm run dev`

## Deploy (Vercel or Netlify)
Import repo, add the four `VITE_FIREBASE_*` vars and `VITE_QUOTE_API_KEY`, deploy (build `npm run build`, output `dist`).
Then add the deployed domain in Firebase > Authentication > Settings > Authorized domains.

The quote API key is used by the browser and is therefore visible to visitors; use an API-key restriction or a server-side proxy for production secrets.

## Session timeout
Mizumi signs users out after 10 minutes without activity. Activity in another open Mizumi tab keeps the session active. Single-device login is not enabled; no Firebase Cloud Functions or Blaze billing plan is required.
