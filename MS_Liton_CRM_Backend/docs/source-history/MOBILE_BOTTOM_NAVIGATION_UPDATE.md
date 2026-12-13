# Mobile Bottom Navigation Update

## Base package
`cms_qr_scanner_beep_right_side_all_popups_full.zip`

## Scope
Only the mobile navigation experience was changed. Desktop and tablet navigation, right-side popup behavior, application logic, APIs, calculations, permission algorithms, scanner behavior, and backend files remain unchanged.

## Mobile bottom bar
- Enabled below 768px only
- Floating dark glass application bar
- Safe-area support for modern phones
- Maximum of four primary destinations plus More
- Preferred primary destinations: Home, Sales, Stock, Bank
- Missing/inaccessible modules are automatically replaced by available modules
- Restricted modules are not shown
- Active page indicator with clean teal accent
- Balanced columns when a user has fewer available modules
- Minimum mobile-friendly touch targets
- Old mobile sidebar and duplicate hamburger are hidden
- Page receives bottom padding so content is not covered

## More sheet
- Contains all remaining permission-available modules
- Includes Logout through the existing logout handler
- Opens from the bottom
- Internal scrolling for small screens
- Closes by overlay, close button, Escape, or selecting a destination
- Keyboard focus trap and focus return
- Body scroll lock while open

## Responsive behavior
- Mobile widths tested: 320px, 375px, 390px, 430px
- No horizontal overflow
- Desktop/tablet load does not create the mobile bar
- Resizing from desktop to mobile creates the bar automatically
- Mistri/restricted users receive a balanced reduced navigation layout

## Files added
- `css/mobile-bottom-navigation.css`
- `js/mobile-bottom-navigation.js`

## HTML integration
The two mobile navigation files were loaded once on all 14 HTML pages. The login page safely performs no navigation setup because it has no application sidebar.

## Regression confirmation
Unchanged checksums:
- `js/app.js`
- `css/style.css`
- `css/replacement-navbar.css`
- `css/right-popup-panel.css`
- all backend files

## Validation
- Mobile navigation JavaScript syntax: passed
- Existing application JavaScript syntax: passed
- Backend JavaScript syntax: passed
- Duplicate HTML IDs: 0
- Mobile widths: passed
- Permission filtering: passed
- More sheet open/close: passed
- Escape close: passed
- Horizontal overflow: none
- ZIP integrity: passed
