# Corporate Navigation Redesign

## Scope
Only the navigation UI layer was redesigned. Business pages, calculations, APIs, scanner logic, CRUD functions, permissions, and backend files were not changed.

## New desktop navigation architecture

1. Full-width dark corporate brand and module bar
2. Horizontal primary module navigation
3. Active module underline and restrained teal accent
4. Full-width white workspace submenu strip
5. Separate sticky page command bar for title, search, create, date, notifications, settings, and user profile
6. Full-width workspace without permanent left-side navigation

## Desktop behavior

- Workspace submenu stays visible on desktop.
- Clicking the current primary module no longer collapses the workspace.
- Long primary navigation and submenu rows scroll horizontally instead of overlapping content.
- Content begins below the two fixed corporate navigation bars.
- Page command bar remains sticky below navigation.
- Create dropdown remains above page content.

## Responsive behavior

The existing tablet drawer and mobile bottom navigation are preserved. The new corporate horizontal structure applies to desktop widths above 1180px.

## Files changed

- `css/md3-workspace.css`
- `js/md3-workspace.js`
- HTML files: cache-version references only

## Protected files

- `js/app.js`: unchanged
- `css/style.css`: unchanged
- backend: unchanged

## Validation

- Frontend JavaScript syntax: passed
- Existing app JavaScript syntax: passed
- Duplicate HTML IDs: none
- Missing local assets: none
- CSS brace validation: passed
- Backend comparison: unchanged
- ZIP integrity: passed
