# University Appointment Booking System

A web-based system for managing appointments between university students and academic staff.

| Part | Technology | Folder |
|---|---|---|
| Website | Next.js, TypeScript | `frontend` |
| REST API | NestJS, TypeORM, JWT | `backend` |
| Database | PostgreSQL 17 | started by `docker-compose.yml` |

## Run everything with Docker

```bash
cp .env.example .env
docker compose up -d --build
```

- Website: http://localhost:3001
- API documentation (Swagger): http://localhost:3001/api/v1/docs

Development creates three test accounts:

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@uabs.local` | `Admin@12345` |
| Academic Staff | `staff.test@example.com` | `Staff@12345` |
| Student | `student.test@example.com` | `Student@12345` |

These accounts are never created in production.

To work on the website with live reload, stop its container first because both use port 3001:

```bash
docker compose stop frontend
cd frontend && npm ci && npm run dev
```

## Tests and checks

Run these in `backend`, after `npm ci`:

| Command | What it does |
|---|---|
| `npm run lint` | Checks the code for common mistakes |
| `npm test` | Unit tests. No database needed |
| `npm run test:integration` | Real HTTP requests against PostgreSQL. Uses a separate `uabs_test` database, which it recreates each time |

## CI/CD

The **UABS checks** workflow (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`: lint, unit tests with coverage, integration tests, migrations, builds, a smoke test of the running app, and the whole system in Docker. A successful run also produces a `uabs-local-*` build; see the [local build instructions](docs/local-build.md).

Render deploys `main` automatically once those checks pass. `render.yaml` describes the live database, API and website.

To go live the first time, choose **New > Blueprint** in Render, select this repository, and enter `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters). The free database expires after 30 days.

## More

- [Design patterns](docs/DESIGN-PATTERNS.md)
- [Backend](backend/README.md)
- [Database](database/README.md)
