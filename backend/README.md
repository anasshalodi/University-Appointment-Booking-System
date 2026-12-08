# Part 1 — Backend foundation

## What this part adds

- A NestJS application written in TypeScript.
- PostgreSQL connection settings read from environment variables.
- TypeORM registration and a starter `User` entity.
- `GET /api/v1/health`, which returns `{ "status": "ok" }`.

## Run it

1. Install Node.js 20 or newer and PostgreSQL.
2. Create a database named `uabs`.
3. In this folder run `npm install`.
4. Copy `.env.example` to `.env` and enter your local PostgreSQL password.
5. Start the app with `npm run start:dev`.
6. Open `http://localhost:3000/api/v1/health`.

`synchronize` is enabled only outside production to keep this first step easy to run. Later, it should be replaced with a database migration before deployment.

## Files to review for this part

- `src/main.ts`: starts NestJS and sets the API prefix.
- `src/app.module.ts`: connects the app to PostgreSQL and loads the user module.
- `src/users/user.entity.ts`: maps the first database entity with TypeORM.
- `src/health.controller.ts`: adds a small route to confirm the API is running.

Understand those files and make any changes you need before committing this part yourself. Suggested truthful commit message: `Add NestJS backend foundation`.
