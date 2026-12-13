# Create Invoice UI polish

Only two application files changed: `frontend/invoices.html` adds one stylesheet link; `frontend/css/invoice-create-polish.css` is the new stylesheet. Existing JavaScript, shared CSS, backend, models, configuration, and package manifests match their baseline hashes. Styles apply only to Create Invoice; edit, list, detail, and unrelated pages retain their styling.

The existing page keeps its field order, wording, helper notes, buttons, and workflow. The header has clearer typography and spacing. White cards have subtle borders/shadows, consistent padding, section dividers, aligned labels, comfortable inputs, clearer readonly styling, and visible focus rings. The customer fields form a balanced two-column layout on desktop and stack on mobile.

The existing item grid retains every cell, product metadata, unit input, barcode controls, and row action. Header and rows share column widths, quantities are centered, monetary values align right, totals are stronger, and rows have soft separators/hover styling. Tablet/mobile use horizontal scrolling inside the item section while preserving the table presentation. Lookup suggestions remain available.

The summary keeps its existing values, labels, editable inputs, and calculations. Consistent metric cards emphasize Total Payable and Due. Save Invoice is blue, Save & Print is dark, and Cancel/Back is neutral, with comfortable click targets and spacing. Empty Cash account layout space collapses; selecting Bank or Mobile Banking displays the existing account selector normally.

Validation: `npm run check` passed. The existing isolated integration/browser suite passed all 24 checks, including lookup, product/barcode selection, manual/unit/quantity/price entry, discount/paid preview, persistence, payments/receipts, edit/stock/returns/Mistri, permissions, reports, exports, and customer statements. Separate read-only browser checks confirmed identical fields, buttons, text, and calculation previews before/after CSS, working Add Item/Remove/Cancel, no console errors, and usable layouts at 1920, 1440, 1366, 1024, 768, 430, 390, and 360 pixels. Final CSS checks confirmed button colors, conditional account visibility, and unchanged Edit Invoice styling. Production browser checks made no database writes. Screenshots and JSON evidence are in this directory.

The reference describes an older inactive template, including Add Customer, Status, and a thirteen-column item table. The current active Create Invoice controller already uses a compact item grid with product metadata and different summary labels. Those preexisting differences remain: no fields or features were added to restore the older template. Add Customer is absent from the active form and could not be tested as an active action. No functionality bug was changed during this task.

Explicit confirmations:

- No calculation was changed.
- No route/API was changed.
- No database/model was changed.
- No button/action was removed; all original active actions were preserved.
- No stock logic was changed.
- No due logic was changed.
- No Mistri logic was changed.
- No Sales Return logic was changed.
- No Bank/Mobile Banking logic was changed.
- No business/backend logic or validation was changed.
- This was UI polish only.

Deployment: rebuilt `msliton-crm-app` and restarted the existing `msliton-crm` container using its existing environment, port 5000, and restart policy. The served HTML references the exact final stylesheet. The earlier feature-task production verification stopped at its old baseline comparison: current invoice count is one rather than two, and invoiceOperation count is one rather than zero. That earlier baseline was not overwritten. This UI task issued no production mutation requests. A separate current-state read-only verification checks the live CSS/browser/API responses and business-document hashes before/after its own checks; see `deployed-verification.json`.
