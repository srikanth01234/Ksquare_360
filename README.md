# Ksquare_360 - Construction Management System

A modern Construction Management System (ERP) built for **K SQUARE**.

## Tech Stack
- **Framework**: React 19 + Vite
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons**: Lucide React
- **Typography**: Plus Jakarta Sans

## Features
- **Dashboard**: High-level KPI metrics, project progress, expense trends, and recent activities.
- **Sites Management**: Track construction projects, site details, and plans.
- **Labour Management**: Worker directory, daily wage tracking, OT rates, and role filters.
- **Site Expenses**: Material, labour, and rental expense tracking with automated calculation.
- **Daily Updates**: Day-to-day site progress, work completion meters, and dynamic materials used logs.
- **Billing & Invoices**: Client billing, invoice generation, live tax calculation, and document preview.
- **Site Reports**: Progress and financial performance summaries with report view modals.
- **Master Data**: Centralized management for clients, employees, and construction materials with standard pricing.
- **User Management / Settings**: Roles, permissions, and site assignments.

## Getting Started

### 1. Install Dependencies
```bash
cd frontend
npm install
```

### 2. Start Development Server
```bash
npm run dev
```

### 3. Production Build
```bash
npm run build
```

## Workspace access

The app requires an account. The API uses a signed JWT in an HTTP-only session cookie and stores passwords as Argon2id hashes. Logout, account deactivation, and password resets invalidate sessions. Temporary passwords issued by an administrator must be changed at the first sign-in.

### Create the first administrator

1. From `backend/`, install dependencies with `npm ci`. Configure `MONGO_URI` and `MONGO_DB_NAME` for the intended MongoDB database. Use Atlas or a local replica set so record and activity changes can commit together.
2. Set a random `JWT_SECRET` for that backend. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Temporarily set `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD` in the backend environment. Run `npm run bootstrap:admin` against that database, then remove the three bootstrap values. The command creates an account only when the database has no active administrator.
4. Start the backend with `npm run dev` and the frontend with `npm run dev` from their respective directories. Sign in and change the temporary password.

For the existing production deployment, add `JWT_SECRET` to the Render environment and use `NODE_ENV=production`. Set the Render `CORS_ORIGIN` value to `https://ksquare360.vercel.app,http://localhost:5173`. Create the administrator against the production database before deploying the protected API. Deploy the backend to Render and deploy the frontend with Vercel's project root set to `frontend`. The versioned [Vercel rewrites](frontend/vercel.json) forward same-origin API and receipt requests to Render. Local Vite development uses the proxy target in [frontend/.env.development](frontend/.env.development).

Existing business records remain available after sign-in. The **Performed By** column displays a dash for records without a recorded actor. New changes record the signed-in user. **Settings → Activity History** shows those changes, including deletions.

To run the access regression suite against a MongoDB replica set on the same machine, set `KSQUARE_TEST_MONGO_PORT` to its port or use the default test port 27191, then run `npm run test:access` from `backend/`. The test creates and removes its own database.
