# Part 3 — Roles and user management

Part 3 uses the `roles` table from Part 2. Every route below requires an
Administrator JWT in the `Authorization: Bearer <access_token>` header.
The JWT strategy loads the user's current role and active status on each request.
Public registration always creates a Student.

## First administrator for local development

1. Follow the setup in [Part 2](PART-2.md). In development, TypeORM adds
   `users.is_active` with a default of `true` when the application starts.
   If synchronization is disabled on an existing Part 2 database, apply
   `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;`
   before starting the new version.
2. If no administrator exists, register your own local account. Check its
   `user_id` and email in the response. Replace both sample values in this
   query and run it once in your local PostgreSQL database.

```sql
UPDATE users AS u
SET role_id = r.id
FROM roles AS r
WHERE r.name = 'Administrator'
  AND u.id = 42 AND u.email = 'your-account@example.edu'
  AND NOT EXISTS (
    SELECT 1 FROM users WHERE role_id = r.id AND is_active
  )
RETURNING u.id, u.email, r.name;
```

3. Confirm the returned account and check `GET /api/v1/auth/me` with its token.
   The role should be `Administrator`. Use `GET /api/v1/admin/roles` to find
   the actual role IDs for your database.

## Admin API

All paths below start with `/api/v1/admin`.

| Method | Path | Request body or result |
| --- | --- | --- |
| GET | `/roles` | Available role IDs and names |
| GET | `/users` | All accounts, including inactive accounts |
| GET | `/users/:id` | One account |
| POST | `/users` | `fullName`, `email`, `password` and numeric `roleId` |
| PUT | `/users/:id` | `fullName`, `email` or both |
| PUT | `/users/:id/role` | `{"roleId": 2}` with an existing role ID |
| PATCH | `/users/:id/status` | `{"isActive": false}` to disable or `true` to enable |
| DELETE | `/users/:id` | Deletes the account and returns 204 |

Admins cannot change their own role, deactivate themselves or delete their own account.
Disabled accounts cannot log in or use existing tokens while disabled.
Missing or invalid authentication returns 401. Other roles receive 403.
Unknown users or roles return 404 and duplicate email addresses return 409.
