# Deploy Uniquora / OpportunityHub on Vercel

## Fix the original deployment

The GitHub commit 41c2836 has the app inside OpportunityHub-NodeJS/opportunity-hub-node.
Copy the contents of this updated package into that existing folder (merge and replace matching files). Keep package.json, server.mjs, public/, src/ and package-lock.json together. Alternatively, put the app contents directly at the repository root, and use ./ in Vercel.

Commit and push to main. Do not commit .env, node_modules, local database files or .vercel.

In Vercel, open the project and choose Settings → Build and Deployment.

| Setting | Value |
|---|---|
| Root Directory | OpportunityHub-NodeJS/opportunity-hub-node (for the existing folder layout) |
| Framework Preset | Node |
| Node.js Version | 24.x |
| Build Command | Default |
| Output Directory | Default |
| Install Command | Default |

Save settings and redeploy the latest commit. The new root server.mjs is the actual HTTP entry point. The project uses the existing custom Node server and public assets, without a frontend compile step.

## Test the demo

Without database credentials, Vercel serves the sample catalog in read-only demo mode. Search, filters, comparison and browser-local guest bookmarks are available. Accounts and shared data cannot be written in demo mode.

## Enable persistent data on Vercel

1. Create a hosted libSQL database on Turso (https://turso.tech).
2. Copy your database URL and a database-scoped read/write authentication token.
3. In Vercel → Settings → Environment Variables, add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for Production (and Preview only if wanted). Keep the token secret.
4. Redeploy. The backend initializes schema and sample listings automatically.
5. To create the admin, copy .env.example to .env on your own computer, fill those same two values, and run npm install followed by npm run admin -- your-email@example.com. This command operates on the database specified in .env. Use the email and password to sign in to the deployed site.

The URL typically starts with libsql://. The server uses HTTPS for cloud access. Local development without the two variables still uses data/hub.sqlite. A fresh cloud database is seeded with fictional data. Existing local data is not transferred automatically. For production use, add live opportunities through the existing admin review workflow. Do not expose database credentials in frontend code.

Vercel does not provide permanent writable storage for SQLite files. The hosted option avoids storing user records on serverless instances. Automatic polling stays enabled for the local Node server. Vercel requires an external scheduler for automated feed refresh; manual refresh works with configured authorized feed hosts.

## Verification

Run npm test locally. Vercel CLI 69.7.0 local build has been verified to identify server.mjs. The demo server can run without a database. Hosted libSQL connection needs your real credentials and must be checked after deployment. Production hardening (including verification, recovery and distributed rate limiting) remains necessary before a public launch.
