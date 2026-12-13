# Right-side Popup Update

All Bootstrap View panels and application modals now open as right-side drawers.

## Changed

- Drawer anchored to the right edge
- Closed state begins outside the right side of the viewport
- Opening animation slides from right to left
- Desktop and tablet rounding moved to the left edge of the drawer
- Drawer shadow now falls toward the workspace on the left
- HTML cache key updated to `right-panel-v1`

## Preserved

- Existing modal markup and IDs
- Existing JavaScript open/close behavior
- Bootstrap backdrop and focus handling
- Escape-key closing
- Internal scrolling
- Sticky headers and action footers
- Mobile full-width behavior
- Print exclusions
- Navigation, APIs, calculations, permissions, scanner and backend behavior
