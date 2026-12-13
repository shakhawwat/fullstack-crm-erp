# Desktop Menu Fix Report

Scope: desktop menu bar, Create dropdown, Workspace submenu, and workspace content alignment only.

Fixed:
- Replaced conflicting desktop grid/margin positioning with an explicit navigation-space reservation on the application shell.
- The icon rail, Workspace submenu, and main content now meet exactly without overlap or blank gaps.
- Added a working desktop Workspace toggle in the top application bar.
- Clicking the active icon-rail module toggles its Workspace submenu.
- Desktop submenu state is retained in local storage.
- Create dropdown is layered above the application bar and stays inside the viewport.
- Escape, outside click, scrolling, and resizing close the Create dropdown reliably.
- Responsive tablet/mobile behavior remains separate.

Desktop widths tested: 1280, 1366, 1440, and 1920 pixels.

Protected and unchanged:
- js/app.js
- css/style.css
- backend files
- API routes
- calculations and business rules
- permissions
- QR/barcode scanner logic
- Bank/NPSB/Cheque logic
