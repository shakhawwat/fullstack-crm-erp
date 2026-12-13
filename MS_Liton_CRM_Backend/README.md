# MS Liton Traders CRM — Single Application

This package is the consolidated CRM deployment. It contains **one frontend and one backend** and runs them from **one Node.js process**.

## Architecture

- `index.js` — the only application server entry point.
- `frontend/` — the existing CRM HTML/CSS/JavaScript frontend.
- `routes/`, `controllers/`, `models/`, `middleware/`, `config/`, `utils/` — the existing backend.
- MongoDB remains the database.
- Frontend requests use only the relative base `/api`.
- There is no separate or hard-coded external API domain.
- Opening `/` serves `frontend/index.html` (CRM login).
- API endpoints are served under `/api/...` by the same Node process.

## Run

```bash
cd ms-liton-traders-crm-single-app
cp .env.example .env
# edit .env with the real MongoDB URI, JWT secret and admin credentials
npm install
npm start
```

Open:

```text
http://localhost:5000
```

Do **not** start a separate frontend web server. Do **not** configure a separate API domain.

## Required environment values

At minimum configure:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
ADMIN_EMAIL=your_admin_email
ADMIN_PASSWORD=your_strong_admin_password
```

`CORS_ORIGIN` is retained for backward-compatible hosting configuration, but same-origin operation does not require a separate API host.

## Validation

Run:

```bash
npm run check
```

The validation checks backend module loading/routes and verifies that the runtime frontend uses the same-origin `/api` base without an absolute API URL.

## Important source-snapshot limitation

The supplied frontend contains HR Management and Mobile Banking pages, but the supplied backend snapshots did not contain corresponding HR/Mobile Banking backend route/model implementations. This consolidation does not fabricate those missing business modules; it only unifies the source that was actually provided.
