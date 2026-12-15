# Daily dashboard
React + Vite + Firebase (Auth, Firestore). Realtime sync across devices.

## Setup
1. Firebase console: create project, add Web app, enable Authentication (Email/Password, Google), create Firestore DB.
2. `cp .env.example .env` and fill values.
3. Publish `firestore.rules` (Firestore > Rules).
4. `npm install && npm run dev`

## Deploy (Vercel or Netlify)
Import repo, add the four `VITE_FIREBASE_*` env vars, deploy (build `npm run build`, output `dist`).
Then add the deployed domain in Firebase > Authentication > Settings > Authorized domains.
