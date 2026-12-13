# Database Design

## 1. Database Technology

The system uses MongoDB through Mongoose.

The data model combines ObjectId references, embedded transaction snapshots, ledger-style transaction collections, inventory movement history, idempotency records and indexed operational collections.

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    USER }o--o| MISTRI : mistriId
    CUSTOMER ||--o{ INVOICE : customerId
    MISTRI ||--o{ INVOICE : mistriReference

    INVOICE ||--o{ INVOICE_PAYMENT : has
    INVOICE ||--o{ INVOICE_OPERATION : operations
    INVOICE ||--o{ SALES_RETURN : returns

    PRODUCT ||--o{ STOCK_MOVEMENT : movements
    PRODUCT ||--o{ STOCK_ADJUSTMENT : adjustments
    PRODUCT ||--o{ REWARD_TOKEN : optional_product

    BANK_ACCOUNT ||--o{ BANK_TRANSACTION : transactions
    MOBILE_ACCOUNT ||--o{ MOBILE_TRANSACTION : transactions

    LOAN ||--o{ LOAN_PAYMENT : payments
    LOAN ||--o{ LOAN_OPERATION : operations
    LOAN ||--o{ BANK_TRANSACTION : sourceLoan
    LOAN ||--o{ MOBILE_TRANSACTION : sourceLoan

    BANK_ACCOUNT ||--o{ INVOICE_PAYMENT : optional
    MOBILE_ACCOUNT ||--o{ INVOICE_PAYMENT : optional

    REWARD_COMPANY ||--o{ REWARD_TOKEN : owns
    REWARD_COMPANY ||--o{ REWARD_TOKEN_TRANSACTION : company
    REWARD_COMPANY ||--o{ REWARD_TOKEN_COUNT_MOVEMENT : count_history
    REWARD_TOKEN ||--o{ REWARD_TOKEN_TRANSACTION : history

    EMPLOYEE ||--o{ ATTENDANCE : has
    EMPLOYEE ||--o{ LEAVE : has
    EMPLOYEE ||--o{ PAYROLL : has
```

## 3. Model Catalog

| Model | Purpose | Main Relationship |
|---|---|---|
| `User` | Login/user identity | optional Mistri |
| `Role` | Permission definition | linked by role name |
| `Customer` | Customer master and balance | optional Invoice ref |
| `Supplier` | Supplier master and embedded payout details | purchase snapshot |
| `Product` | Product master/current stock | stock ledgers |
| `StockCategory` | Product category master | logical product key |
| `StockSize` | Product size master | logical product key |
| `StockMovement` | Inventory IN/OUT ledger | Product |
| `StockAdjustment` | Stock correction history | Product |
| `Invoice` | Sales transaction | Customer, Mistri |
| `InvoiceCounter` | Invoice sequence | internal |
| `InvoiceOperation` | Invoice idempotency/audit receipt | Invoice |
| `InvoicePayment` | Invoice payment ledger | Invoice + finance |
| `Purchase` | Purchase transaction | embedded supplier/items |
| `SalesReturn` | Return transaction | Invoice + Product |
| `Expense` | Expense ledger | operational finance |
| `BankAccount` | Bank account state | BankTransaction |
| `BankTransaction` | Bank/NPSB/Cheque ledger | BankAccount, optional Loan |
| `MobileAccount` | Mobile finance account | MobileTransaction |
| `MobileTransaction` | Mobile finance ledger | MobileAccount, optional Loan |
| `Loan` | Loan master | party + finance accounts |
| `LoanPayment` | Loan cash-flow ledger | Loan + financial transaction |
| `LoanOperation` | Loan idempotency receipt | Loan |
| `Mistri` | Mistri profile/portal/rewards | User, Invoice |
| `RewardCompany` | Token company/count | token subsystem |
| `RewardToken` | Individual token lifecycle | Company, optional Product |
| `RewardTokenTransaction` | Token audit history | Token + Company |
| `RewardTokenCountMovement` | Physical token count ledger | Company |
| `Employee` | Employee master | HR children |
| `Attendance` | Attendance | Employee |
| `Leave` | Leave request/history | Employee |
| `Payroll` | Payroll | Employee |
| `Event` | Event and sponsor snapshots | embedded sponsors |

## 4. Authentication & RBAC

### User
Key fields: `name`, unique/sparse `email`, unique/sparse `phone`, hidden-by-default `password`, `role`, `userType`, optional `mistriId`, and `status`.

### Role
Key fields: unique `name`, `description`, optional login metadata, hidden default password hash, `permissions[]`, and `status`.

Users link to roles logically by role name rather than ObjectId.

## 5. Customers & Suppliers

### Customer
Stores name, unique phone, email, emergency phone, category, opening balance, current balance, address and opening date.

### Supplier
Stores identity/company data, opening/current balance, plus embedded bank and mobile-banking payout details. These embedded details are not the same as the system financial-ledger BankAccount/MobileAccount collections.

## 6. Product & Inventory

### Product
Important fields include unique `product_id`, unique/sparse `barcode`, name, brand, category, colour, size, unit, purchase/sale prices, opening/current/minimum stock and status.

Derived status rules:

```text
stock <= 0                 -> Out of Stock
0 < stock <= minimum       -> Low Stock
stock > minimum            -> Available
explicit inactive          -> Inactive
```

### StockMovement
Stores movement ID, Product ref, IN/OUT type, quantity, source, reference, before/after stock and operator.

### StockAdjustment
Stores Add/Reduce/Damage/Expired/Correction operations with Product ref and before/after stock.

## 7. Sales & Invoice

### Invoice
References optional Customer and Mistri records while embedding customer/item transaction snapshots.

Financial fields include `subtotal`, `discount`, `amount`, `prev_due`, `total_payable`, `paid`, `due`, `isPaid` and `paymentMethod`.

### InvoicePayment
References Invoice and can link BankAccount/MobileAccount plus the resulting BankTransaction/MobileTransaction.

Kinds are `INITIAL`, `PAYMENT`, and `LEGACY`.

### InvoiceOperation
Uses a unique operation key/hash to preserve idempotency/audit information.

### SalesReturn
References the source Invoice. Return items may reference Product and store sold/returned quantity, original sale/cost price, condition and stock action.

Refund methods include due reduction, cash, bank, mobile banking, store credit or none.

## 8. Purchase

Purchase documents embed supplier and item snapshots. Financial fields include subtotal, discount, amount, paid, due, previous due, labour cost, transport cost and total payable.

## 9. Expenses

Expense documents store unique expense ID, date, category, title, amount, payment method, payer/receiver, reference, attachment, payment status, notes and operator.

## 10. Bank Ledger

### BankAccount
Stores account identity, opening/current balance, total credit/debit, transaction counts, NPSB/cheque counters and status.

### BankTransaction
References BankAccount and optionally Loan. Supports Credit/Debit and Bank/NPSB/Cheque channels.

Cheque states are Pending, Cleared, Bounced and Cancelled. Only cleared cheque transactions affect balance.

## 11. Mobile Banking Ledger

### MobileAccount
Supports bKash, Nagad, Rocket, Upay, Tap and Other, with Personal/Merchant/Agent/Corporate/Other account types.

### MobileTransaction
References MobileAccount and optionally Loan. Stores Credit/Debit, category, amount, charge, counterparty, description, reference and balance-after value.

## 12. Loans

### Loan
Supports GIVEN/TAKEN, party types CUSTOMER/SUPPLIER/MISTRI/EMPLOYEE/OTHER, optional interest, maturity, installment schedule, Cash/Bank/Mobile Banking, cancellation, versioning and audit history.

The party ObjectId is generic because party type varies.

### LoanPayment
References Loan, optional financial accounts and generated financial transactions. Kinds: INITIAL, REPAYMENT, REVERSAL. Payments can self-reference through `reverses`.

### LoanOperation
Stores unique operation key/hash and links to Loan/LoanPayment for durable idempotency.

## 13. Mistri Rewards

Mistri stores identity, portal-login fields, profile/NID media, reward entries, reward payment entries and calculated totals.

Reward totals include memo amount, points, earned reward, paid reward and remaining balances.

This memo-reward subsystem is separate from physical reward tokens.

## 14. Reward Tokens

### RewardCompany
Stores company identity, reward calculation configuration and physical token count.

### RewardToken
References RewardCompany and optionally Product. Lifecycle states: Available, Claimed, Redeemed, Expired, Cancelled.

### RewardTokenTransaction
Stores token lifecycle audit actions such as TOKEN_CREATED, CLAIMED, REDEEMED, CANCELLED, STATUS_CHANGED and EDITED.

### RewardTokenCountMovement
Stores physical token ADD/REMOVE operations with previous/new count, unique operation key and fingerprint.

## 15. HR

### Employee
Employee ID, identity/contact, department, designation, employment type, join date, basic salary, status and emergency contact.

### Attendance
References Employee and stores date, Present/Absent/Late/Half Day/Leave, check-in/out and overtime.

### Leave
References Employee and stores leave type, date range, total days, status, reason and decision metadata.

### Payroll
References Employee and stores month, salary components, calculated net salary, status, payment method/date/reference.

## 16. Events

Events store title, type, status, date/time, location, description, photos and embedded sponsor snapshots. Sponsor type can be Customer, Supplier or Mistri.

## 17. Embedded vs Referenced Data

Embedded documents are used when transaction-time snapshot integrity matters: invoice items, purchase items, return items, Mistri rewards/payments, loan installments/audit, event sponsors and supplier payout details.

ObjectId references are used when cross-record lifecycle/history matters: Invoice-Customer/Mistri, stock-Product, payments-Invoice, returns-Invoice, bank/mobile transactions-account, loan payments-Loan, reward tokens-company and HR child records-Employee.

## 18. Index Strategy

The schemas use unique indexes for identifiers, sparse unique indexes for optional login/product keys, compound indexes for account/date/status queries, text indexes for product search, recent-first indexes using `createdAt`/`_id`, and partial unique indexes where lifecycle conditions require them.

## 19. Integrity Patterns

Integrity mechanisms in the source include schema enums, numeric minimums, unique keys, before/after stock values, balance-after transaction values, dedicated idempotency collections, transaction support utilities, linked financial transaction IDs, historical item snapshots, and audit histories.

## 20. Reporting Source of Truth

There is no separate reporting warehouse in this source. Reports aggregate operational collections such as Invoice, InvoicePayment, SalesReturn, Purchase, Expense, Product, StockMovement, Customer, Supplier and LoanPayment.
