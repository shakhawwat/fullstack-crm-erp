# Pre-edit invoice audit and action inventory

Inspected existing models/invoice, invoicePayment; invoiceRoutes and invoiceService; invoices.html, invoices.js, invoice CSS; shared invoice print/form/modals; customer canonical balance and statement; stock sale movement and reversal; salesReturnRoutes and model; mistriRewards; existing Bank/Mobile transactions; reportRoutes/dashboardData; authentication and permission middleware.

Existing invoice actions: View; Print (A4/direct print, actual invoice-number Code128 barcode); Record Payment (Cash/Bank/Mobile, date/reference, explicit advance); Return Product (existing modal/voucher); Edit; Delete (unsafe financial history rejected); New Invoice; Save Invoice; Save & Print; Back/Cancel editor; Add Item; Remove Item; customer/product/Mistri selection; payment-only collection; advance toggle; invoice/returns tabs; Refresh; invoice search; date/customer/payment-status/Mistri/payment-method filters; page size/Previous/Next; return search; return View/Print/Cancel. Existing shared dashboard barcode/QR camera/image/result actions remain untouched.

Current gaps: invoice list omits direct Payment/Return and phone/return/net/method columns; some Edit/Delete actions are hidden for history rather than left accessible with a clear safety explanation; detail lacks separate return history and points/qualifying memo; payments lack printable receipts, notes input and invoice/outstanding context; returned filter absent; product suggestions lack arrow/Enter navigation; stock warnings delayed until save; explicit barcode-to-product entry missing. Invoice-level discount is the only supported persisted discount; retain it. No invoice cancellation status exists; do not invent one.

Scope: additive invoice UI/read-only receipt/filter integration, preserving current validated invoice, stock, customer, account, reward and return algorithms. All old actions must remain permission gated and discoverable. Financial history conflicts remain blocked by the backend.

## Final action comparison

| Existing action | Result | Final behavior |
|---|---|---|
| View | PRESERVED | Direct list and detail button |
| Print | PRESERVED | Existing protected A4/direct print and Code128 invoice barcode |
| Payment / Record Payment | PRESERVED | Direct list and detail button; same atomic receipt mutation |
| Return Product | PRESERVED | Direct list/detail button; original return modal and engines |
| Edit | PRESERVED | Visible for authorized users; backend rejects protected history |
| Delete | PRESERVED | Visible for authorized users; backend blocks unsafe deletion and retains audit for eligible deletes |
| New Invoice | PRESERVED | Existing validated create route |
| Save Invoice | PRESERVED | Existing single save path and idempotency key |
| Save & Print | PRESERVED | Same save path, print only after successful save |
| Back / Cancel editor | PRESERVED | Returns to invoice list without saving |
| Add Item / Remove Item | PRESERVED | Existing form rows; Add Item focuses product entry |
| Product selection | PRESERVED | Bounded backend catalog lookup, barcode, stock and metadata |
| Manual item entry | PRESERVED | Intentional Manual / Service Item with no stock effect |
| Customer selection and due handling | PRESERVED | Existing customer only; reload/clear stale balance on change |
| Mistri reference | PRESERVED | Stable ID and legacy phone compatibility; formula unchanged |
| Payment-only collection | PRESERVED | Zero revenue/stock/reward; existing ledger mutation |
| Intentional advance credit | PRESERVED | Explicit checkbox; normal overpayments rejected |
| Invoice / Sales Returns tabs | PRESERVED | Original return table/modal/voucher actions |
| Refresh | PRESERVED | Reloads current invoice or return list |
| Invoice search | PRESERVED | Existing backend invoice/customer/phone/Mistri/reference search |
| Date range filter | PRESERVED | Dhaka boundaries |
| Customer filter | PRESERVED | Existing backend name filter |
| Payment status filter | PRESERVED | Paid / Partial / Due |
| Mistri filter | PRESERVED | Existing backend reference-name filter |
| Payment method filter | PRESERVED | Existing initial invoice method filter |
| Page size / Previous / Next | PRESERVED | Backend pagination, unchanged sizes |
| Return search | PRESERVED | Existing return search |
| Return View | PRESERVED | Existing modal; also linked from invoice history |
| Return Print / voucher | PRESERVED | Original voucher print |
| Return Cancel | PRESERVED | Original permission and reversal engine; linked from history |
| Existing barcode/QR scanner actions | PRESERVED | Shared camera/image/result workflows untouched; additive keyboard product-barcode input uses no new library |

Permission gating is preserved. History protections reject unsafe operations with explicit errors rather than hiding the invoice action. No new invoice cancellation status is invented.
