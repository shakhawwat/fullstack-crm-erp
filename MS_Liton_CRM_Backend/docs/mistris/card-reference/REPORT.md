# Mistri Directory reference cards

The Directory cards follow the supplied screenshot: a white rounded card, soft blue/green header, circular avatar, rating badge, three metric boxes, contact row, two NID boxes, and the six existing buttons in two rows. Values come from existing APIs and reward helpers; reference names/numbers are not hard-coded.

1. **Files modified:** `frontend/mistris.html` adds Directory-only CSS/photo loading and a cache version; `frontend/js/app.js` changes only `renderMistris`; new files are `frontend/css/mistri-directory-cards.css` and `frontend/js/mistri-directory-cards.js`. QA scripts and evidence are scoped to this task.
2. **Card UI:** approximately 14px card corners, 48px circular avatar, 72px soft header tint, 72px equal stat boxes, muted contact text, 98px NID boxes, compact colored buttons, and the reference's generous vertical spacing. Long values wrap safely. Actions align at the bottom without absolute positioning.
3. **Actions preserved:** row one is **Profile / User / Add Memo Reward**; row two is **Pay Reward / Edit / Delete**. Permission-hidden actions retain their original row grouping. No dropdown or renamed action was introduced.
4. **Wiring:** existing handlers and inline per-record IDs remain unchanged. No new action listeners are registered during rendering. The image check uncovered a list API omission: NID photos are not included in paginated records. A Directory-only observer now lazily reads the existing full-profile GET endpoint for visible cards, with at most three simultaneous requests and per-ID caching. It uses existing image/cache/preview helpers. Failures show unavailable instead of asserting an image is absent. Upload logic is unchanged.
5. **IDs:** every card exposes `data-mistri-id` for inspection. Every original action uses that card's ID. Tests exercise three different records and repeated rendering to check one execution per click.
6. **Responsive:** three columns on large desktop, two on medium screens, one on mobile. Seven required widths are tested: 1920, 1440, 1366, 1024, 768, 430, and 390. Buttons remain accessible and long text stays inside cards.
7. **Permissions:** existing `mistri.view`, `mistri.edit`, and `mistri.delete` checks are unchanged. View-only rendering exposes Profile and hides edit/login/reward/delete actions. Backend authorization remains unchanged and authoritative.
8. **Action results:** see the table below and `test-results.json`. QA runs against a disposable database and removes its fixtures afterward.
9. **Rewards:** `mistriRewardStats`, all reward helpers, points/memo formulas, payment calculations, token rules, invoice links, and return adjustments are unchanged byte for byte.
10. **Backend:** no routes, models, utilities, API business rules, delete behavior, or payment behavior changed. Profile-photo/NID hydration uses the existing read-only API without `sync=1`.
11. **Other modules:** source hashes confirm that unrelated frontend modules are unchanged. Shared `app.js` differs only inside `renderMistris`; new styling is scoped to `#mistrisList`. Profile forms and unrelated cards retain their styles.

| Button | Existing flow tested | Result |
| --- | --- | --- |
| Profile | Correct record's profile opens with its real name | Pass |
| User | Existing login API creates credentials for the correct record | Pass |
| Add Memo Reward | Existing memo reward form opens for the clicked record | Pass |
| Pay Reward | Existing payment form opens with the clicked record's actual due | Pass |
| Edit | Existing form loads the clicked record's name | Pass |
| Delete | Existing confirmation opens for the clicked record; historical fixtures are not deleted | Pass |

Search and pagination are tested with 25 real isolated fixtures, including nonzero memo, point and reward balances, images, missing contacts and long text. No payments, rewards or deletion rules were rewritten to make the UI pass.

Evidence: `scope-verification.json`, `test-results.json`, `production-verification.json`, `deployed-card.png`, `deployed-1440.png`, and `deployed-390.png`.

Final validation: **8 QA groups passed**, including 18 action clicks across three different IDs and all seven required widths. `npm run check` passed (70 modules, 192 routes, 32 models). Browser exceptions: none. Stored avatar/NID photos and preview were tested in a fresh browser against actual isolated API records.

Deployment: rebuilt and restarted `msliton-crm` on port 5000. Live sources match the workspace. Read-only production verification passed; business collection counts/hashes are unchanged, including Mistris and financial history. The existing startup seeding changed hashes only in `roles` and `users` with unchanged counts (`index.js` already saves admin records and updates default roles at startup). Read-only verification itself changed no collection. No production reward, payment, login-user creation or deletion was performed for QA.

[Deployed card](deployed-card.png) · [Desktop](deployed-1440.png) · [Mobile](deployed-390.png)
