# 20-Record Progressive Loading Update

The existing CMS features and UI are unchanged. List performance was updated as follows:

- Customers, invoices, suppliers, purchases, expenses, stock products, events, Mistris, users, roles, and report rows load 20 records initially.
- Reaching the bottom of the page loads the next 20 records automatically.
- A **Load next 20** button remains available as a fallback.
- Search and filters run on the server before pagination.
- Summary cards continue to use complete totals, not only the loaded 20 records.
- Print and Excel actions fetch the complete filtered dataset only when the user requests them.
- Existing unpaginated API calls remain backward compatible.
