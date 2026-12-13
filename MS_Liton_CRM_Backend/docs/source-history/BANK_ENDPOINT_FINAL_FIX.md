# Bank endpoint final compatibility fix

Only the Bank endpoint compatibility path was changed.

## Added fallback endpoints

The existing top-level Bank endpoints remain available:

- `/api/banks`
- `/api/bank`
- `/api/bank-management`
- `/banks`
- `/bank`
- `/bank-management`

The same Bank router is now also available through the existing Stock router:

- `/api/stock/banks`
- `/api/stock/bank`
- `/api/stock/bank-management`
- `/stock/banks`
- `/stock/bank`
- `/stock/bank-management`

The frontend automatically tries `/stock/banks` when a top-level Bank endpoint returns 404. No Stock endpoint, Bank calculation, UI, pagination, or other module behavior was changed.
