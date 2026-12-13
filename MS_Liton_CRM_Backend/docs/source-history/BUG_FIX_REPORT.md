# CMS Bug Fix Report

The existing pages, modules, API base, visual layout and business workflow were preserved. The changes focus on errors, security, validation and data consistency.

## Fixed areas

### Authentication and permissions

- Removed hardcoded JWT and Admin-password fallbacks.
- Disabled public self-registration as an Admin.
- Added active-user and active-role checks on authenticated requests.
- Revalidated Mistri portal sessions against the database.
- Removed query-string fallback authentication from the Mistri portal.
- Prevented portal responses from exposing stored portal passwords.
- Prevented deletion of roles that are still assigned to users.
- Protected the system from removing the final active Admin.

### MongoDB configuration and indexes

- Added required environment validation.
- Added a clear error for Atlas SQL Interface addresses used as a Mongoose URI.
- Removed conflicting duplicate startup indexes.
- Removed duplicate Mongoose schema index warnings.

### Invoice, purchase and stock consistency

- Added transaction-based invoice, purchase, product and stock updates.
- Added rollback when any stock or balance step fails.
- Fixed invoice-sale stock deduction metadata.
- Fixed purchase stock-in, invoice stock-out, update reversal and delete reversal.
- Prevented deleting/reversing purchased stock that has already been consumed.
- Fixed opening-stock updates and partial product status updates.
- Added quantity, price, payment, reward and stock validation.
- Kept customer and supplier balances synchronized.
- Propagated customer, supplier, category and size renames safely.

### Reports and dashboard

- Fixed multi-item invoice/purchase totals being counted more than once.
- Fixed cumulative due values being counted as per-record due.
- Fixed customer and supplier opening balance at report start dates.
- Fixed customer, supplier, status, category and payment filters.
- Fixed Low Stock Only and Out of Stock Only matching.
- Fixed payment, profit/loss and daily summary fallback calculations.

### QR scanner and frontend reliability

- Preserved the existing scanner beep behavior.
- Added QR library retry/timeout handling.
- Added image-scan fallback and guaranteed resource cleanup.
- Fixed expired-session handling and redirect guards.
- Removed insecure local settings-login fallback.

## Validation completed

- All project JavaScript files pass Node syntax checking.
- All backend models load without duplicate-index warnings.
- Installed backend dependency tree is valid.
- All 13 frontend pages pass the mocked API initialization smoke test.
- Local HTML/CSS/JavaScript references are checked before packaging.

Live Atlas connectivity is environment-dependent and could not be proven from the isolated test environment because its DNS request to the configured SRV host was refused. Use a valid Atlas Drivers connection string, correct credentials, and appropriate Atlas Network Access settings on the deployment server.
