# HR Management + Mobile Banking Database Update

## Base package

`cms_qr_scanner_beep_mobile_bottom_navigation_full.zip`

## New frontend modules

### HR Management

Page: `hr-management.html`

Features:

- Employee directory
- Employee create, view, edit and delete
- Department, designation and employment status
- Attendance records with check-in, check-out and overtime
- Leave requests with approval status and decision notes
- Monthly payroll with automatic net salary calculation
- Payroll payment status, method and reference
- Search, filters, summary cards and print support
- Existing right-side popup panel behavior
- Existing mobile bottom navigation support

### Mobile Banking

Page: `mobile-banking.html`

Features:

- bKash, Nagad, Rocket, Upay, Tap and Other providers
- Personal, Merchant, Agent, Corporate and Other account types
- Opening balance and automatically recalculated current balance
- Credit and debit transactions
- Receive Money, Cash In, Send Money, Cash Out, Payment, Mobile Recharge, Refund and Adjustment categories
- Service charge tracking
- Transaction ID/reference and counterparty details
- Wallet statement view and print
- Account and transaction create, edit and delete
- Insufficient-balance validation
- Existing right-side popup panel behavior
- Existing mobile bottom navigation support

## New MongoDB collections

Mongoose creates the collections automatically when records are first saved.

- `employees`
- `attendances`
- `leaverequests`
- `payrolls`
- `mobilebankaccounts`
- `mobilebanktransactions`

No manual database migration is required.

## New backend models

- `backend/models/employee.js`
- `backend/models/attendance.js`
- `backend/models/leaveRequest.js`
- `backend/models/payroll.js`
- `backend/models/mobileBankAccount.js`
- `backend/models/mobileBankTransaction.js`

## New backend routes

- `backend/routes/hrRoutes.js`
- `backend/routes/mobileBankRoutes.js`

### HR API

Mounted at both:

- `/api/hr`
- `/hr`

Main endpoints:

- `GET /summary`
- `GET|POST /employees`
- `GET|PUT|DELETE /employees/:id`
- `GET|POST /attendance`
- `PUT|DELETE /attendance/:id`
- `GET|POST /leaves`
- `PUT|DELETE /leaves/:id`
- `GET|POST /payroll`
- `PUT|DELETE /payroll/:id`

### Mobile Banking API

Mounted at both:

- `/api/mobile-banking`
- `/mobile-banking`

Main endpoints:

- `GET /summary`
- `GET /transactions`
- `GET|POST /accounts`
- `GET|PUT|DELETE /accounts/:id`
- `GET|POST /accounts/:id/transactions`
- `PUT|DELETE /accounts/:accountId/transactions/:id`

## New permissions

### HR Management

- `hr.view`
- `hr.create`
- `hr.edit`
- `hr.delete`
- `hr.print`

### Mobile Banking

- `mobile_banking.view`
- `mobile_banking.create`
- `mobile_banking.edit`
- `mobile_banking.delete`
- `mobile_banking.print`

The Admin role receives all new permissions automatically when the backend starts. Existing custom roles remain unchanged until the Main Admin enables the new permissions from Settings → Roles.

## Existing system protection

The following protected files and systems were checksum-verified as unchanged:

- Existing Bank/NPSB/Cheque routes and models
- Existing invoice, purchase and stock routes/models
- Authentication middleware and controller
- API environment configuration
- Main `css/style.css`
- Replacement navbar CSS
- Right-side popup CSS
- Mobile bottom navigation CSS
- QR/barcode scanner logic inside the existing application

## Validation completed

- All frontend and backend JavaScript syntax checks passed
- Backend dependency load test passed
- 50 backend modules loaded successfully
- 141 route handlers registered successfully
- 22 Mongoose models registered successfully
- No duplicate schema indexes detected
- New HR route count: 19
- New Mobile Banking route count: 12
- Employee schema validation passed
- Payroll calculation validation passed
- Mobile wallet opening-balance validation passed
- HR and Mobile Banking DOM runtime tests passed with mock database responses
- Right-side forms opened successfully in runtime tests
- Mobile bottom menu rendered successfully in runtime tests
- All HTML files passed duplicate-ID and missing-local-asset checks
- No `.env` or `node_modules` included in the package

## Deployment

1. Upload the full package.
2. Keep the existing production `.env` on the server.
3. Run `npm install` inside the `backend` directory if dependencies are not already installed.
4. Restart the Node/Passenger application.
5. Log in as Main Admin.
6. Open Settings → Roles to enable HR or Mobile Banking for custom roles.
7. Hard-refresh the browser with `Ctrl + Shift + R`.

The new MongoDB collections and indexes are created automatically by Mongoose and the existing startup index routine.
