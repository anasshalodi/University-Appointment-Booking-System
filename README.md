# University-Appointment-Booking-System
A web-based system for managing appointments between university students and academic staff

## Student Login Feature
This feature will handle student authentication.

## Run locally

Use Node.js 22 and a local PostgreSQL database. In `backend`, copy
`.env.example` to `.env` and set your database credentials and a private
`JWT_SECRET`. Run `npm.cmd ci` and `npm.cmd run start:dev` in PowerShell.
With Docker, `docker compose up --build` starts the backend and database instead.

In a second PowerShell terminal, open `frontend`, run `npm.cmd ci`, then run
`npm.cmd run dev`. Open http://localhost:3001. The frontend forwards API
requests to the backend on port 3000 by default.

## Continuous integration

The **UABS checks** workflow runs on pull requests, pushes to `main`, and
manual dispatch. It builds both apps, runs Jest, applies the database
migrations to a fresh PostgreSQL service, then checks login and permissions
through the running frontend. Coverage is available as a workflow artifact.

Successful runs also produce a `uabs-local-*` artifact with both compiled apps.
Download it from the run and follow the [local build instructions](docs/local-build.md).

To repeat the smoke check locally with both apps running, execute
`node scripts/smoke-test.mjs` from the repository root. It creates a test
student, so use a development or test database.
