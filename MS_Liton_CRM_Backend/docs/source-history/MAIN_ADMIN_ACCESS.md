# Main Admin Access

The backend can create or verify the Main Admin account when it starts.
No hardcoded login or default password is used.

Configure the account through backend environment variables:

```env
ADMIN_NAME=Main Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PHONE=
ADMIN_PASSWORD=replace_with_a_strong_password
ADMIN_FORCE_RESET=false
```

- Set either `ADMIN_EMAIL` or `ADMIN_PHONE`, plus `ADMIN_PASSWORD`.
- With `ADMIN_FORCE_RESET=false`, an existing Admin password is preserved.
- Set `ADMIN_FORCE_RESET=true` only when you intentionally need to replace it with the configured password.
- The Admin role receives full permissions and at least one active Admin must remain.
