# Mevsim authentication and dashboard integration

Based on the uploaded source archive and the Orval 8.53.0 generated client. No generated file or contract is modified.

- Admin entry: `/#/admin`; login: `/#/admin/login`; password: `/#/admin/parola`.
- Auth login, detail, refresh, revoke, change password use generated functions and generated models. Updated production hotfix: access/refresh tokens and expiry (not password or profile) are kept in tab-scoped sessionStorage. Reload requires server verification with Auth/Detail and refresh when necessary; independent tabs/browser contexts require login. Explicit logout or leaving the admin route clears the stored credentials. Expiring tokens are refreshed on protected API requests, not via a background timer.
- Requests include Bearer header only through `authorized`. Read requests opt in to one 401 retry; mutations are not automatically replayed after 401. A failed or ambiguous token rotation clears local session rather than reusing the old token.
- Both roles are admitted. Bank/settings and delivery pages are restricted to admins for this transitional UI. Backend authorization is authoritative, and granular staff permissions will be revisited as each live module is integrated.
- Dashboard is read-only and uses GetSummary and GetRecentOrders. It does not link live records into demo order details. The money formatter divides server integer kuruş by 100 once.
- Admin and storefront modules have since been migrated to the public and admin generated API. See admin-api-integration.md and storefront-api-integration.md for current implementation.
- No real account was accessed. The temporary admin password must be entered manually and changed; do not store credentials in files or commit them. Password change forces local sign-out. Logout clears local session even if revocation cannot be confirmed.
- Run `node scripts/test-auth.cjs` (mock fetch with actual generated functions; compiles session/response + generated client), then `npm run build` on the development machine. Live browser/CORS checks require authorized manual sign-in. No backend mutations are performed by the patch or tests.
