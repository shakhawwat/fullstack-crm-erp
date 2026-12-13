# Bank Management: NPSB and Cheque Update

## Added inside Bank Management only

- NPSB credit/debit entry with required NPSB transaction/reference ID.
- NPSB counterparty bank, account name and account number.
- Cheque credit/debit entry with cheque number, bank, cheque date and party name.
- Cheque statuses: Pending, Cleared, Bounced and Cancelled.
- Pending, Bounced and Cancelled cheques are stored in the statement but do not affect bank balance.
- Cleared cheques automatically affect debit/credit totals and current balance.
- NPSB count, cheque count, pending cheque count and cleared cheque count.
- Bank statement method/status/search filters.
- NPSB and cheque details in on-screen and printed statements.
- Existing 20-record lazy loading remains unchanged.

## Application files changed

- `backend/index.js`
- `backend/models/bankAccount.js`
- `backend/models/bankTransaction.js`
- `backend/routes/bankRoutes.js`
- `bank-management.html`
- `css/style.css`
- `js/app.js`

No other business module was changed.
