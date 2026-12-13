# API Modules & Routes

## API Convention

The frontend uses `/api` as the canonical API base. Protected endpoints use JWT authentication and module-specific permission middleware. Selected non-`/api` aliases are also mounted for hosting compatibility.

## Authentication — `/api/auth`

```text
POST /register
POST /login
POST /mistri-login
GET  /me
```

## Customers — `/api/customers`

```text
GET /summary
GET /
GET /:id
POST /
PUT /:id
DELETE /:id
```

Permission family: `customer.*`

## Invoices — `/api/invoices`

```text
GET /lookups
GET /print-access
GET /
GET /:id
GET /:id/print
GET /:id/returnable-items
GET /:id/payments/:paymentId/receipt
POST /
PUT /:id
POST /:id/payments
DELETE /:id
```

Permission family: `sales.*`

## Sales Returns — `/api/sales-returns`

```text
GET /summary
GET /invoice/:invoiceId/returnable-items
GET /
GET /:id
POST /
POST /:id/cancel
```

Permission family: `sales_returns.*` with compatibility checks against relevant sales permissions.

## Suppliers — `/api/suppliers`

```text
GET /summary
GET /
GET /:id
POST /
PUT /:id
DELETE /:id
POST /:id/bank
POST /:id/mobile
```

Permission family: `supplier.*`

## Purchases — `/api/purchases`

```text
GET /summary
GET /
GET /:id
POST /
PUT /:id
DELETE /:id
```

Permission family: `purchase.*`

## Stock — `/api/stock`

```text
GET /meta
GET /summary
GET /low-stock
GET /out-of-stock
POST /barcode/generate
GET /barcode/:barcode
GET /categories
POST /categories
PUT /categories/:id
DELETE /categories/:id
GET /sizes
POST /sizes
PUT /sizes/:id
DELETE /sizes/:id
GET /products/search
GET /products
POST /products
GET /products/:id
PUT /products/:id
DELETE /products/:id
GET /movements
GET /products/:id/movements
POST /adjustments
```

Permission family: `stock.*`

## Expenses — `/api/expenses`

```text
GET /summary
GET /
GET /:id
POST /
PUT /:id
DELETE /:id
```

Permission family: `expense.*`

## Bank Management

Compatible bases include `/api/banks`, `/api/bank`, `/api/bank-management`, `/api/stock/banks`, `/api/stock/bank`, and `/api/stock/bank-management`.

```text
GET /health
GET /summary
GET /
GET /:id
GET /:id/transactions
POST /:id/transactions
POST /
PUT /:id
DELETE /:id
```

Permission family: `bank.*`

## Mobile Banking

Compatible bases: `/api/mobile-banking`, `/api/mobile-banks`, `/api/mobile-bank`.

```text
GET /health
GET /summary
GET /accounts/:id
POST /accounts
PUT /accounts/:id
DELETE /accounts/:id
GET /transactions
GET /accounts/:accountId/transactions
POST /accounts/:accountId/transactions
POST /transactions
PUT /accounts/:accountId/transactions/:id
PUT /transactions/:id
DELETE /accounts/:accountId/transactions/:id
DELETE /transactions/:id
```

Permission family: `mobile_banking.*`

## Loans — `/api/loans`

```text
GET /summary
GET /options
GET /
POST /
GET /:id/statement
GET /:id/payments
GET /:id
PUT /:id
POST /:id/payments
POST /:id/cancel
```

Permission family: `loans.*`

## Mistri — `/api/mistris`

```text
GET /
GET /reference-search
POST /sync-rewards
GET /portal/me
GET /portal/profile
POST /:id/login-user
POST /:id/reward-payment
GET /summary
GET /:id
POST /
PUT /:id
DELETE /:id
```

Permission family: `mistri.*`

## Reward Tokens — `/api/reward-tokens`

```text
GET /health
GET /summary
GET /transactions
GET /scan/:code
GET /mistri/:mistriId
GET /
GET /:id
POST /
PUT /:id
DELETE /:id
POST /:id/claim
POST /:id/redeem
POST /:id/cancel
POST /batch-claim
POST /batch-redeem
```

Permission family: `reward_tokens.*`

## Reward Companies — `/api/reward-token-companies`

```text
GET /health
GET /summary
GET /
GET /:id/history
GET /:id
POST /
POST /:id/add
POST /:id/remove
PUT /:id
DELETE /:id
```

## HR — `/api/hr` and `/api/hr-management`

```text
GET /health
GET /summary

GET /employees
GET /employees/:id
POST /employees
PUT /employees/:id
DELETE /employees/:id

GET /attendance
GET /attendance/:id
POST /attendance
PUT /attendance/:id
DELETE /attendance/:id

GET /leaves
GET /leaves/:id
POST /leaves
PUT /leaves/:id
DELETE /leaves/:id

GET /payroll
GET /payroll/:id
POST /payroll
PUT /payroll/:id
DELETE /payroll/:id
```

Permission family: `hr.*`

## Reports — `/api/reports`

```text
GET /loans
GET /options
GET /sales
GET /purchases
GET /expenses
GET /profit-loss
GET /sales-returns
GET /customer-due
GET /supplier-due
GET /stock
GET /payments
GET /daily-summary
```

Top-level permission: `reports.view`

## Users — `/api/users`

```text
GET /
GET /:id
POST /
PUT /:id
DELETE /:id
```

Permission family: `users.*`

## Roles — `/api/roles`

```text
GET /
GET /:id
POST /
PUT /:id
DELETE /:id
```

Permission family: `roles.*`

Settings aliases also exist at `/api/settings/users` and `/api/settings/roles`.

## Dashboard — `/api/dashboard`

```text
GET /summary
```

Permission: `dashboard.view`

## Events — `/api/events`

```text
GET /summary
GET /
GET /:id
POST /
PUT /:id
PATCH /:id/members
PATCH /:id/complete
DELETE /:id
```

## Health

```text
GET /health
GET /api/health
```

Additional module health routes exist for bank management, HR, mobile banking and reward tokens.
