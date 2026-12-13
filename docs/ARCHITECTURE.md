# Full System Architecture

## 1. Architecture Summary

This project is a modular monolithic CRM/ERP application implemented with a static web frontend, a Node.js/Express backend, and MongoDB through Mongoose.

The repository keeps frontend and backend delivery packages separate for clarity, while the runtime backend is designed to serve both the static frontend and REST API from one Node.js process.

### Architectural Style

- Modular monolith
- REST API
- Same-origin frontend/API
- Layered backend organization
- MongoDB document model
- Role-based and permission-based authorization
- Domain-specific ledgers for stock and finance
- Transaction-aware/idempotent critical workflows

## 2. High-Level Architecture

```mermaid
flowchart TB
    USER[User] --> BROWSER[Browser]
    BROWSER --> UI[HTML/CSS/JavaScript Frontend]
    UI -->|/api/*| EXPRESS[Express Application]
    EXPRESS --> AUTH[JWT Authentication]
    AUTH --> PERM[Permission Middleware]

    PERM --> SALES[Sales / Invoice]
    PERM --> PURCHASE[Purchase]
    PERM --> STOCK[Inventory]
    PERM --> FINANCE[Bank / Mobile / Expense]
    PERM --> LOANS[Loans]
    PERM --> HR[HR]
    PERM --> MISTRI[Mistri]
    PERM --> REWARDS[Reward Tokens]
    PERM --> REPORTS[Reports]
    PERM --> ADMIN[Users / Roles / Settings]

    SALES --> DOMAIN[Domain Services & Utilities]
    PURCHASE --> DOMAIN
    STOCK --> DOMAIN
    FINANCE --> DOMAIN
    LOANS --> DOMAIN
    HR --> DOMAIN
    MISTRI --> DOMAIN
    REWARDS --> DOMAIN
    REPORTS --> DOMAIN
    ADMIN --> DOMAIN

    DOMAIN --> MONGOOSE[Mongoose Models]
    MONGOOSE --> DB[(MongoDB)]
```

## 3. Frontend Architecture

The frontend is a multi-page static web application. Primary pages include login, dashboard, customers, invoices, suppliers, purchases, stock, expenses, bank management, mobile banking, loans, Mistri directory/dashboard, reward tokens, HR management, reports, sales returns, events, and settings.

The API configuration is:

```js
window.MLT_API_BASE = '/api';
```

so the browser does not require a separate backend domain.

## 4. Backend Layering

```text
index.js
  ├── middleware/     authentication + permission enforcement
  ├── routes/         HTTP endpoints by business module
  ├── controllers/    controller-level request handling
  ├── utils/          domain services, transactions, stock, rewards, pagination
  ├── models/         Mongoose schemas
  └── config/         environment validation + permissions
```

`index.js` loads environment configuration, initializes Express, serves static assets, validates MongoDB/JWT configuration, initializes default roles and admin access, mounts protected business routes, exposes health endpoints, connects to MongoDB, and starts the server.

## 5. Request Lifecycle

```mermaid
sequenceDiagram
    participant B as Browser
    participant E as Express
    participant A as JWT Auth
    participant P as Permission Middleware
    participant R as Route
    participant S as Domain Service
    participant M as Mongoose
    participant D as MongoDB

    B->>E: HTTP request
    E->>A: Validate token
    A->>P: Attach authenticated user
    P->>P: Check permission
    P->>R: Authorized request
    R->>S: Execute business workflow
    S->>M: Query / update models
    M->>D: MongoDB operation
    D-->>M: Result
    M-->>S: Documents
    S-->>R: Domain result
    R-->>B: JSON response
```

## 6. Security Architecture

Authentication endpoints are under `/api/auth`. The backend uses JWT and bcryptjs.

Authorization is granular. Permission groups cover Dashboard, Sales, Purchase, Expense, Customers, Suppliers, Mistri, Stock, Payment, Bank Management, Mobile Banking, Loan, Reward Tokens, HR Management, Reports, Barcode Scanner, Users, Roles, and Settings.

Examples include:

```text
sales.create
sales.edit
sales.buy_rate.view
sales_returns.create
stock.adjust
stock.movement.view
bank.create
mobile_banking.edit
loans.payment
reward_tokens.manage_companies
reports.profit_loss.view
roles.permission_manage
```

Admin role names receive the full permission set.

The application validates required JWT and MongoDB configuration before startup and rejects Atlas SQL `*.query.mongodb.net` endpoints because Mongoose requires a MongoDB Drivers connection string.

## 7. Business Module Architecture

```mermaid
flowchart LR
    CUSTOMER[Customer] --> SALES[Sales / Invoice]
    SALES --> PAYMENT[Invoice Payment]
    SALES --> RETURN[Sales Return]
    SALES --> STOCKOUT[Stock OUT]

    SUPPLIER[Supplier] --> PURCHASE[Purchase]
    PURCHASE --> STOCKIN[Stock IN]

    STOCKIN --> INVENTORY[Product Inventory]
    STOCKOUT --> INVENTORY
    RETURN --> INVENTORY

    PAYMENT --> BANK[Bank Ledger]
    PAYMENT --> MOBILE[Mobile Ledger]
    RETURN --> BANK
    RETURN --> MOBILE

    LOAN[Loan] --> LOANPAY[Loan Payment]
    LOANPAY --> BANK
    LOANPAY --> MOBILE

    SALES --> MISTRI[Mistri Reward]
    MISTRI --> MRPAY[Mistri Reward Payment]

    COMPANY[Reward Company] --> TOKEN[Reward Token]
    TOKEN --> TOKENTX[Token Transaction]
    COMPANY --> COUNTMOVE[Token Count Movement]

    EMP[Employee] --> ATT[Attendance]
    EMP --> LEAVE[Leave]
    EMP --> PAYROLL[Payroll]
```

## 8. Sales & Invoice Architecture

Invoices keep transaction-time item snapshots for product identity, barcode, brand, category, size, colour, unit, purchase price and sale price. This preserves historical invoice meaning even if product master data changes later.

Relationships include optional `customerId -> Customer`, optional `mistriReference -> Mistri`, `InvoicePayment -> Invoice`, and `SalesReturn -> Invoice`.

`InvoiceOperation` records provide idempotency/audit support for critical invoice operations. `InvoiceCounter` supports generated invoice numbering.

## 9. Inventory Architecture

`Product.current_stock` stores the operational quantity.

History is preserved using:

- `StockMovement` for IN/OUT movements;
- `StockAdjustment` for add/reduce/damage/expired/correction operations.

Stock status is derived from current and minimum quantities, while explicit inactive status is preserved.

Product categories and sizes have dedicated collections.

## 10. Financial Architecture

### Bank

`BankAccount` stores account metadata, current balance and aggregate counters.

`BankTransaction` stores Credit/Debit movements, amount, balance-after state, Bank/NPSB/Cheque channel, cheque lifecycle and an optional originating loan.

Cheque transactions affect the account balance only when cleared.

### Mobile Banking

`MobileAccount` stores provider/account state and aggregate balances.

`MobileTransaction` stores Credit/Debit, category, amount, charge, counterparty, balance-after state and optional originating loan.

### Expenses

`Expense` stores category, amount, payment method, status, receiver, reference and attachment metadata.

## 11. Loan Architecture

Loans support GIVEN/TAKEN, multiple party types, fixed or percentage interest, maturity dates, optional installment schedules, Cash/Bank/Mobile Banking, cancellation and audit history.

`LoanPayment` records INITIAL, REPAYMENT and REVERSAL flows. A loan payment can link to BankTransaction or MobileTransaction.

`LoanOperation` stores durable idempotency receipts.

## 12. Mistri Architecture

Mistri records contain identity/profile information, portal-login metadata, ratings, profile/NID images, memo rewards, reward payments and calculated reward balances.

Mistri memo rewards are separate from the physical reward-token subsystem.

## 13. Reward Token Architecture

The reward-token subsystem contains:

- `RewardCompany` — company and token-count state;
- `RewardToken` — individual token lifecycle;
- `RewardTokenTransaction` — token audit history;
- `RewardTokenCountMovement` — physical ADD/REMOVE count history.

## 14. HR Architecture

HR is split into:

- `Employee`;
- `Attendance`;
- `Leave`;
- `Payroll`.

Attendance, leave and payroll reference employees through ObjectIds.

Payroll computes:

```text
netSalary = basicSalary + allowances + overtimePay + bonus - deductions
```

with a non-negative floor.

## 15. Reporting Architecture

Reports are calculated from operational source collections instead of a separate reporting warehouse.

Available families include sales, purchases, expenses, profit/loss, sales returns, customer due, supplier due, stock, payments, loans, and daily summary.

## 16. Deployment Architecture

The backend Dockerfile uses Node 20 Bookworm Slim and exposes port `5000`.

```mermaid
flowchart LR
    C[Client Browser] --> HTTPS[HTTPS / Hosting Layer]
    HTTPS --> NODE[Node.js Express App]
    NODE --> STATIC[Frontend Static Files]
    NODE --> API[REST API]
    API --> DB[(MongoDB / Atlas)]
```

The runtime backend expects a `frontend/` directory beside `index.js`. With this repository layout:

```bash
cp -r MS_Liton_CRM_Frontend/frontend MS_Liton_CRM_Backend/frontend
```

then run the backend.

## 17. Performance Design

The source defines indexes for user login, product/barcode search, invoice dates and Mistri references, stock movement history, expense filtering, bank/mobile transactions, loans, HR, reward tokens and Mistri list/portal queries.

This keeps the deployment simple while preserving strong module boundaries and audit-friendly transaction records.
