# Bank Management Update

A new Bank Management module has been added without changing the existing business modules.

## Features

- Bank account profile management
- Opening balance
- Total credit amount
- Total debit amount
- Current balance
- Debit/credit transaction count
- Account-wise transaction statement
- Add, edit and delete debit/credit entries
- Printable bank statement
- Search and status filter
- 20-record lazy loading for bank account lists
- 20-record lazy loading for account statements
- Role-based Bank Management permissions

## API

- `GET /api/banks`
- `GET /api/banks/summary`
- `POST /api/banks`
- `GET /api/banks/:id`
- `PUT /api/banks/:id`
- `DELETE /api/banks/:id`
- `GET /api/banks/:id/transactions`
- `POST /api/banks/:id/transactions`
- `PUT /api/banks/:id/transactions/:transactionId`
- `DELETE /api/banks/:id/transactions/:transactionId`

Existing Admin roles receive all Bank permissions automatically when the backend starts. Other roles can be granted Bank permissions from Settings > Roles.
