# Left-side Popup Panel Update

## Scope

Only the visual opening behavior of Bootstrap application modals was changed.
Customer/Supplier/Invoice/Purchase/Stock/Bank/Mistri/Event/Expense/Report/Settings view and form popups now open as a left-side slide-in panel.

## Added

- `css/left-popup-panel.css`
- One stylesheet loader in each HTML page

## Behavior

- Opens from the left edge instead of the center
- Full-height drawer-style panel
- Smooth horizontal slide animation
- Desktop width up to 1120px with workspace still visible
- Tablet width up to 94vw
- Mobile full-width behavior
- Scrollable modal body
- Sticky modal header
- Sticky action footer for long forms and view panels
- Existing Bootstrap backdrop, Escape key, focus handling and close buttons remain active
- Reduced-motion support
- Popup panels are hidden during printing

## Unchanged

- `js/app.js`
- `css/style.css`
- `css/replacement-navbar.css`
- Backend files
- Modal IDs and HTML structure
- API routes and data formats
- Authentication and permissions
- CRUD functions
- Calculations
- Bank/NPSB/Cheque behavior
- QR/barcode scanner
- Pagination, lazy loading and print functions

## Validation

- Application JavaScript syntax: passed
- All backend JavaScript syntax: passed
- All 12 pages containing `mainModal` load the new stylesheet
- All 14 HTML pages contain exactly one loader
- Core frontend checksums unchanged
- Backend checksums unchanged
- ZIP integrity: passed
