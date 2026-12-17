# Part 2 — Student authentication with JWT

## What this part adds

- `POST /api/v1/auth/register`: creates a Student account and returns a JWT.
- `POST /api/v1/auth/login`: checks email and password and returns a JWT.
- `GET /api/v1/auth/me`: returns the identity of the user holding the token.
- Passwords are stored as bcrypt hashes. Public registration always assigns the Student role.
- Roles are stored in a `roles` table and users reference them; the three default role rows are created automatically at startup.
- Request DTOs are validated; unexpected request fields are rejected.

## Setup

1. In `.env`, set `JWT_SECRET` to a long, random, private value. Do not commit `.env` or share the secret.
2. From this folder run `npm.cmd install` and then `npm.cmd run build`.
3. Start PostgreSQL and run `npm.cmd run start:dev`.

## Try it

Register a student:

```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "fullName": "Student Name",
  "email": "student@university.edu",
  "password": "password123"
}
```

Login uses the same `email` and `password` fields. Both operations return `access_token` and a safe user summary. Use the token with:

```http
GET /api/v1/auth/me
Authorization: Bearer <access_token>
```

An invalid login returns `401`; duplicate registration email returns `409`; calling `/auth/me` without a valid token returns `401`.
