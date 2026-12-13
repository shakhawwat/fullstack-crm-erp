# English and Bangla Language Update

## Base system

The language feature was added to the existing full system without modifying business logic, backend behavior, calculations, API routes, database schemas, authentication, permissions, scanner logic, navigation behavior, popup direction, or existing page design.

## New language setting

Open:

`Settings → Language & Region → Display Language`

Available options:

- English
- বাংলা

The selected language is stored in the browser using:

`mlt_language`

No sensitive information is stored.

## Bangla coverage

Bangla mode translates:

- Login page
- Desktop sidebar and top bar
- Mobile bottom navigation and More menu
- Dashboard cards, alerts, scanner and actions
- Customers and customer statements
- Invoices, forms, view panels and printing
- Suppliers and supplier statements
- Purchases, forms, view panels and printing
- Stock, categories, sizes, adjustments and reports
- Expenses and expense reports
- Bank, NPSB and cheque interfaces
- Mobile Banking wallets, transactions and statements
- HR employees, attendance, leave and payroll
- Events and Mistri management
- Reports, filters, print views and Excel headers
- Settings, users, roles and permission labels
- Right-side popup panels
- Toasts, confirmation dialogs, loading states and permission errors
- Dynamically rendered API content labels

Names, phone numbers, IDs, barcodes, references, database values and financial numbers are not modified.

## Files added

- `css/language-manager.css`
- `js/language-manager.js`

## Existing files changed

Only the language CSS/JavaScript loader lines were added to the 16 HTML pages.

No existing application JavaScript or CSS file was edited.

## Protected files confirmed unchanged

- `js/app.js`
- `js/hr-management.js`
- `js/mobile-banking.js`
- `js/mobile-bottom-navigation.js`
- `css/style.css`
- `css/replacement-navbar.css`
- `css/right-popup-panel.css`
- `css/mobile-bottom-navigation.css`
- `css/business-modules.css`
- All backend files

## Validation

- Language JavaScript syntax: passed
- Existing frontend JavaScript syntax: passed
- Backend JavaScript syntax: passed
- Runtime English → Bangla switching: passed
- Runtime Bangla → English restoration: passed
- Dynamic MutationObserver translation: passed
- Placeholder and accessibility-label translation: passed
- Excel HTML header localization: passed
- Static text coverage on all 16 HTML pages: passed
- Dynamic template phrase coverage: 556 of 556 tested phrases
- Duplicate HTML ID check: passed
- Missing local asset check: passed
- ZIP integrity: passed

## Deployment

For the safest deployment, extract the language-only overlay ZIP over the existing project root. It does not contain or modify the backend folder or `.env`.

After upload, refresh the browser with:

`Ctrl + Shift + R`
