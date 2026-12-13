# Material 3 Menu Bar Fix Report

## Fixed problems

- Legacy `.app-shell{display:block!important}` was overriding the Material workspace grid.
- Legacy fixed content margin was causing menu/content overlap.
- Multiple contextual menu links could appear active at the same time.
- Tablet screens were too narrow for both permanent navigation panels.
- Mobile More menu showed only the current contextual section.
- Permission-limited bottom navigation kept a fixed five-column layout.
- Some contextual links pointed to the same page without opening a useful section.
- Create menu used an invalid icon class and did not close reliably.
- Action-menu enhancement targeted overly broad `.action-row` containers.
- Cached v1 UI assets could continue loading after deployment.

## New behavior

- Desktop: icon rail + contextual navigation + main workspace align without overlap.
- Tablet: icon rail stays visible; contextual navigation opens as a drawer.
- Mobile: full-width workspace + bottom navigation + all-module More drawer.
- Exactly one contextual item is active.
- Same-page section links scroll to and activate the correct section/control.
- Mistri users receive only their permitted workspace navigation.
- Create menu closes on selection, outside click, or Escape.
- Bottom navigation columns adapt to available permitted items.

## Protected logic

- `js/app.js` unchanged.
- `css/style.css` unchanged.
- All backend files unchanged.
- API routes, calculations, permissions, CRUD, scanner, NPSB, cheque, pagination and lazy loading unchanged.

## Validation

- Frontend JavaScript syntax passed.
- Backend JavaScript syntax passed.
- 14 HTML files checked.
- Duplicate HTML IDs: none.
- Missing local assets: none.
- Material CSS brace validation passed.
- Desktop shell measured with no menu/content overlap.
- Tablet drawer open/close measured successfully.
- Mobile full-width content and bottom navigation measured successfully.
- ZIP integrity passed.
