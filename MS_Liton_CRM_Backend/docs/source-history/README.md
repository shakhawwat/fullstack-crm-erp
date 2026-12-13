# CMS Web Same-System Conversion

This folder is the HTML/CSS/JavaScript + Bootstrap 5 conversion of the uploaded Flutter CMS system.

## Structure

```text
cms_web_same_system_conversion/
├── index.html
├── dashboard.html
├── customers.html
├── invoices.html
├── suppliers.html
├── purchases.html
├── mistris.html
├── assets/
├── css/
│   └── style.css
├── js/
│   └── app.js
└── backend/
```

## API

Frontend API base is fixed in `js/app.js`:

```js
const API_BASE = "/api";
```

No API setting box is included.

## Preserved calculation logic

The JavaScript conversion follows the uploaded Flutter source formulas:

- Invoice subtotal = sum(qty × price)
- Invoice total = max(subtotal − discount, 0)
- Invoice total payable = total + previous due
- Invoice remaining due = total payable − paid
- Purchase subtotal = sum(qty × price)
- Purchase total = max(subtotal − discount + labour cost + transport cost, 0)
- Purchase total payable = total + previous due
- Customer statement running balance = opening balance + bills − payments
- Supplier statement running balance = opening balance + purchases − payments
- Quantity parsing follows the Dart logic by extracting the first numeric part from a quantity string.

## Run frontend

Open `index.html`, or run:

```bash
python3 -m http.server 8080
```

Then open:

```text
http://localhost:8080/index.html
```

## Run backend locally

The backend source is copied from the uploaded backend project. `node_modules` is not included; install dependencies again:

```bash
cd backend
npm install
node index.js
```

Keep `.env` private. Do not upload this project publicly if `.env` contains live credentials.

## Database-ready full system update

This copy includes the completed backend inside `backend/` and keeps existing business view/calculation system unchanged.
Events, Settings Users and Settings Roles now have backend database API support with local fallback.


## Mistri Portal Login
- User ID: Mistri phone number
- Password: first 5 digits of phone number + first 2 letters of first name
- Mistri users are redirected to `mistri-dashboard.html` and can only view their profile, points, reward, payment and memo history.


## Mistri pagination endpoint fixed

Fast Mistri list endpoint:

```txt
/api/mistris?page=1&limit=10
```

The list endpoint returns lightweight records only. Full profile/photo/NID/reward/payment data still loads from the individual Mistri profile endpoint.


## Report Generate module
Added Reports page and backend report APIs for sales, purchases, expenses, profit/loss, customer due, supplier due, stock, payments and daily summary. Existing modules are unchanged.

## Fixed build notes

- Copy `backend/.env.example` to `backend/.env`; the real `.env` is intentionally not distributed.
- Use the MongoDB Atlas `Connect > Drivers > Node.js` URI, not an Atlas SQL Interface endpoint ending in `.query.mongodb.net`.
- See `BUG_FIX_REPORT.md` for the completed fixes and validation summary.

## Bank Management

Open `bank-management.html` from the sidebar to manage bank account profiles and debit/credit transactions. Each list loads 20 records at a time to preserve system performance. See `BANK_MANAGEMENT_UPDATE.md` for details.
