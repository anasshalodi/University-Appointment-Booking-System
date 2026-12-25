# University Appointment Booking System — Backend

The backend of the University Appointment Booking System (UABS). Students book
30-minute appointments with academic staff, staff accept, reject or cancel
requests, and administrators manage accounts and staff profiles.

## Technologies

- NestJS 10 with TypeScript (`strict` mode)
- PostgreSQL with TypeORM 0.3
- JWT authentication (`@nestjs/jwt`, `passport-jwt`) and bcrypt password hashing
- Role-based access control with a custom `RolesGuard`
- `class-validator` / `class-transformer` for request validation
- Luxon for time zone handling (`Asia/Hebron`)
- Jest and `@nestjs/testing` for unit tests

## Project structure

```
backend/src
├── app.module.ts            Root module: database connection and feature modules
├── main.ts                  Bootstrap: /api/v1 prefix and global ValidationPipe
├── health.controller.ts     GET /api/v1/health
├── auth/                    Register, login, JWT strategy, RolesGuard, decorators
├── users/                   User and Role entities, admin user management, role seeding
├── staff/                   Staff profiles, working hours, unavailable periods, availability
├── appointments/            Appointment entity, booking rules and status transitions
└── test-helpers/            In-memory fake database used by unit tests
```

Each feature folder contains a `*.entity.ts` (database model), `*.dto.ts`
(request validation), `*.service.ts` (business logic), `*.controller.ts` (HTTP
routes) and `*.module.ts`. Tests are `*.spec.ts` files next to the code they test.

## Installation

Requirements: Node.js 22 or later, npm, and a running PostgreSQL server (tested with PostgreSQL 16).

```bash
cd backend
npm ci            # Windows PowerShell: npm.cmd ci
```

## Database setup

Create a database and an application user (adjust names and passwords as needed):

```sql
CREATE USER uabs_user WITH PASSWORD 'uabs_dev_password';
CREATE DATABASE uabs_db OWNER uabs_user;
```

In development, TypeORM creates and updates the tables automatically when the
application starts (`synchronize` is on unless `NODE_ENV=production`). The
tables are `roles`, `users`, `staff_profiles`, `working_hours`,
`unavailable_periods` and `appointments`. The three roles are seeded on startup.

## Environment variables

Copy `backend/.env.example` to `backend/.env` and set the values:

| Variable | Default in code | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USERNAME` | `uabs_user` | Database user |
| `DB_PASSWORD` | none | Database password |
| `DATABASE_URL` | unset | Replaces the `DB_*` values on a cloud host |
| `DB_NAME` | `uabs_db` | Database name |
| `JWT_SECRET` | none, required | Secret used to sign tokens. The app will not start without it |
| `JWT_EXPIRES_IN_SECONDS` | `3600` | Token lifetime |
| `NODE_ENV` | unset | `production` uses migrations instead of automatic schema changes, and creates no test accounts |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | unset | The first administrator, in production only |

`.env` is ignored by git. Never commit real secrets.

## Running the application

```bash
npm.cmd run start:dev     # development, restarts on changes (use npm run on macOS/Linux)
npm.cmd run build         # compile to dist/
npm.cmd run start         # run the compiled build
```

The API is served under `http://localhost:3000/api/v1`. Check it with
`GET /api/v1/health`.

## Authentication and JWT

1. `POST /api/v1/auth/register` creates a Student account and returns a token.
2. `POST /api/v1/auth/login` returns a token for an active account.
3. Send the token on every protected request:
   `Authorization: Bearer <access_token>`.

The token contains the user ID (`sub`) and email. On each request the JWT
strategy loads the account again, so a deactivated or deleted account is refused
even if its token has not expired. Passwords are stored only as bcrypt hashes and
are never returned by the API. Missing or invalid tokens return `401`.

Example:

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"lina@uni.edu","password":"Passw0rd!"}'
```

```json
{
  "message": "Authentication successful",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "user_id": 4,
    "full_name": "Lina Haddad",
    "email": "lina@uni.edu",
    "role": "Student"
  }
}
```

## User roles and permissions

| Role | Who | Can |
| --- | --- | --- |
| Student | Anyone who registers | Browse staff and their availability, book appointments, view and cancel their own appointments |
| Academic Staff | Created by an administrator | Manage their own working hours and unavailable periods, view and decide on their own appointment requests |
| Administrator | Created by an administrator | Manage user accounts, roles and staff profiles |

Public registration always creates a Student. Roles can only be assigned by an
administrator, and an administrator cannot change their own role.

Access is checked by `RolesGuard` using the `@Roles(...)` decorator on each route.
Responses: `401` when there is no valid token, `403` when the role is not allowed,
`403` when a user acts on another user's resource, and `404` when the resource does not exist.

## Database entities and relationships

| Entity (table) | Key columns | Relationships |
| --- | --- | --- |
| `Role` (`roles`) | `id`, `name` (unique) | One role has many users |
| `User` (`users`) | `id`, `full_name`, `email` (unique), `password_hash`, `is_active`, `role_id` | Many users have one role (`role_id` → `roles.id`) |
| `StaffProfile` (`staff_profiles`) | `staff_id` (= `users.id`), `department`, `office_location` | One-to-one with a staff user (`staff_id` → `users.id`, cascades on delete) |
| `WorkingHour` (`working_hours`) | `id`, `staff_id`, `day_of_week`, `start_time`, `end_time` | Many hours belong to one staff profile (cascade on delete) |
| `UnavailablePeriod` (`unavailable_periods`) | `id`, `staff_id`, `start_datetime`, `end_datetime`, `reason` | Many periods belong to one staff profile (cascade on delete) |
| `Appointment` (`appointments`) | `appointment_id`, `student_id`, `staff_id`, `start_datetime`, `end_datetime`, `status`, `created_at` | `student_id` → `users.id` and `staff_id` → `staff_profiles.staff_id`, both `RESTRICT` |

Appointments are never deleted through the API. Deleting a staff profile or a user
account that has appointments returns `409`; deactivate the account instead.
Datetimes are stored as `timestamptz` (UTC).

## REST API

All paths start with `/api/v1`. Every route except register, login and health
requires `Authorization: Bearer <token>`.

### Health and authentication

| Method | Path | Role | Success | Description |
| --- | --- | --- | --- | --- |
| GET | `/health` | Public | 200 | Service status |
| POST | `/auth/register` | Public | 201 | Register a Student and return a token |
| POST | `/auth/login` | Public | 200 | Log in and return a token |
| GET | `/auth/me` | Any | 200 | The signed-in user |

### Administration

| Method | Path | Role | Success | Description |
| --- | --- | --- | --- | --- |
| GET | `/admin/roles` | Administrator | 200 | List roles and IDs |
| GET | `/admin/users` | Administrator | 200 | List all accounts |
| GET | `/admin/users/:id` | Administrator | 200 | One account |
| POST | `/admin/users` | Administrator | 201 | Create an account with a `roleId` |
| PUT | `/admin/users/:id` | Administrator | 200 | Change name or email |
| PUT | `/admin/users/:id/role` | Administrator | 200 | Assign a role (`{"roleId": 2}`) |
| PATCH | `/admin/users/:id/status` | Administrator | 200 | Activate or deactivate (`{"isActive": false}`) |
| DELETE | `/admin/users/:id` | Administrator | 204 | Delete an account without appointment history |
| POST | `/admin/staff` | Administrator | 201 | Create a staff profile for an Academic Staff account |
| PUT | `/admin/staff/:id` | Administrator | 200 | Update department and office |
| DELETE | `/admin/staff/:id` | Administrator | 204 | Delete a profile without appointment history |

### Staff schedule

| Method | Path | Role | Success | Description |
| --- | --- | --- | --- | --- |
| GET | `/staff/my-schedule` | Academic Staff | 200 | Own working hours and unavailable periods |
| POST | `/staff/working-hours` | Academic Staff | 201 | Add working hours |
| PUT | `/staff/working-hours/:id` | Academic Staff | 200 | Edit own working hours |
| DELETE | `/staff/working-hours/:id` | Academic Staff | 204 | Delete own working hours |
| POST | `/staff/unavailable-periods` | Academic Staff | 201 | Add an unavailable period |
| PUT | `/staff/unavailable-periods/:id` | Academic Staff | 200 | Edit own unavailable period |
| DELETE | `/staff/unavailable-periods/:id` | Academic Staff | 204 | Delete own unavailable period |

### Student directory and availability

| Method | Path | Role | Success | Description |
| --- | --- | --- | --- | --- |
| GET | `/staff?search=physics` | Student, Administrator | 200 | Search staff by name or department |
| GET | `/staff/:id` | Student, Administrator | 200 | One active staff profile |
| GET | `/staff/:id/availability` | Student | 200 | Open 30-minute slots for today and the next six days |
| GET | `/staff/:id/availability?date=2027-01-04` | Student | 200 | Open slots for one local day |

### Appointments

| Method | Path | Role | Success | Description |
| --- | --- | --- | --- | --- |
| POST | `/appointments` | Student | 201 | Request a 30-minute appointment |
| GET | `/appointments/my` | Student | 200 | Own appointments, including history |
| PATCH | `/appointments/:id/cancel` | Student (own, Pending or Accepted), Academic Staff (own, Accepted) | 200 | Cancel an appointment |
| GET | `/appointments/requests` | Academic Staff | 200 | All appointments for the signed-in staff member |
| GET | `/appointments/scheduled` | Academic Staff | 200 | Own accepted appointments |
| PATCH | `/appointments/:id/accept` | Academic Staff (own) | 200 | Pending → Accepted |
| PATCH | `/appointments/:id/reject` | Academic Staff (own) | 200 | Pending → Rejected |

### Notifications, permissions and settings

| Method | Path | Role | Success | Description |
| --- | --- | --- | --- | --- |
| GET | `/notifications` | Any | 200 | Own notifications, newest first |
| PATCH | `/notifications/:id/read` | Any | 200 | Mark one as read |
| GET | `/admin/permissions` | Administrator | 200 | Every permission and the roles that have it |
| PUT | `/admin/roles/:id/permissions` | Administrator | 200 | Replace a role's permissions (`{"permissionIds": [1, 2]}`) |
| GET | `/admin/settings` | Administrator | 200 | Appointment length and booking window |
| PUT | `/admin/settings` | Administrator | 200 | Change them |

Interactive documentation for every endpoint is at `/api/v1/docs`.

## Example requests and responses

Book an appointment (times without an offset are Asia/Hebron campus time):

```bash
curl -X POST http://localhost:3000/api/v1/appointments \
  -H "Authorization: Bearer $STUDENT_TOKEN" -H 'Content-Type: application/json' \
  -d '{"staff_id":2,"start_datetime":"2027-01-04T10:00:00","end_datetime":"2027-01-04T10:30:00"}'
```

```json
{
  "message": "Appointment request sent",
  "appointment": {
    "student_id": 4,
    "staff_id": 2,
    "start_datetime": "2027-01-04T08:00:00.000Z",
    "end_datetime": "2027-01-04T08:30:00.000Z",
    "status": "Pending",
    "appointment_id": 7,
    "created_at": "2026-12-19T18:37:22.760Z"
  }
}
```

Accept the request as the staff member:

```bash
curl -X PATCH http://localhost:3000/api/v1/appointments/7/accept \
  -H "Authorization: Bearer $STAFF_TOKEN"
```

```json
{
  "appointment_id": 7,
  "student_id": 4,
  "staff_id": 2,
  "start_datetime": "2027-01-04T08:00:00.000Z",
  "end_datetime": "2027-01-04T08:30:00.000Z",
  "status": "Accepted",
  "created_at": "2026-12-19T18:37:22.760Z"
}
```

Booking the same slot again returns `409`:

```json
{ "message": "You have already requested this appointment", "error": "Conflict", "statusCode": 409 }
```

Calling a staff-only route as a student returns `403`:

```json
{ "message": "Forbidden resource", "error": "Forbidden", "statusCode": 403 }
```

Available slots (UTC values for Asia/Hebron 09:00 and 09:30 on that day):

```bash
curl "http://localhost:3000/api/v1/staff/2/availability?date=2027-01-04" \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

```json
[
  { "start_datetime": "2027-01-04T07:00:00.000Z", "end_datetime": "2027-01-04T07:30:00.000Z" },
  { "start_datetime": "2027-01-04T07:30:00.000Z", "end_datetime": "2027-01-04T08:00:00.000Z" }
]
```

## Appointment business rules

- **Slots:** every appointment lasts exactly one slot (30 minutes unless an administrator
  changes it) and starts on the slot grid, counted from the start of a working period.
- **Booking window:** students can book up to 7 days ahead unless an administrator changes it.
- **Working hours:** an appointment must fit entirely inside one working period on
  its local day (`400` otherwise).
- **Past times:** a request cannot start at or before the current time (`400`).
- **Unavailable periods:** a request that overlaps an unavailable period is refused (`409`).
- **Duplicates:** the same student cannot request the same staff member at the same time twice (`409`).
- **Overlaps:** a request is refused (`409`) if it overlaps a `Pending` or `Accepted`
  appointment for the same staff member, or for the same student with another staff member.
- **Adjacent appointments** are allowed (09:00–09:30 and 09:30–10:00 can both exist).
- **Blocking:** `Pending` and `Accepted` appointments hide their slots from availability.
  `Rejected` and `Cancelled` appointments release them.
- **Status transitions:**
  - Accept and reject: `Pending` only (staff, own requests).
  - Cancel by a student: `Pending` or `Accepted` (own appointments).
  - Cancel by staff: `Accepted` only (own appointments). Use reject for pending requests.
  - Any other change returns `409`.
- **Concurrency:** booking locks the staff member's profile row and the student's
  account row inside a transaction, so simultaneous requests are handled one at a time.
  Status changes use a conditional update, so two simultaneous decisions cannot both succeed.
- **History:** nothing is deleted. Cancelled and rejected appointments stay in the database.
- **Time zone:** campus times are interpreted in `Asia/Hebron`, including the DST rules.
  Times with an explicit offset are converted correctly.

## Design pattern: Repository Pattern

**What it is.** The Repository Pattern puts all database access behind a
repository object. Code that uses the data asks the repository for rows
(`findBy`, `save`, `delete`) instead of writing SQL. In this project TypeORM
provides the repository objects, one per entity.

**Where it is used.** Every service receives its repositories through
dependency injection with `@InjectRepository(...)`. For example, `UsersService`
has `@InjectRepository(User) private readonly users: Repository<User>`, and
`findOne` calls `this.users.findOneBy({ id })`. The appointment service uses
`this.appointments.find({ where: { student_id }, order: { start_datetime: 'ASC' } })`
for a student's list.

**Why it was selected.** TypeORM already implements the pattern, so the project
gets typed queries without a custom data layer. It fits the NestJS module system
and keeps the number of abstractions low, which suits a university project.

**Layers in this project**

| Layer | Files | Responsibility |
| --- | --- | --- |
| Controllers | `*.controller.ts` | Read HTTP input, apply guards and roles, call a service, return the result. No business rules |
| Services | `*.service.ts` | Business logic such as booking rules, status transitions and ownership checks |
| Entities | `*.entity.ts` | Database models and relationships |
| Repositories | TypeORM `Repository` injected into services | All reads and writes to PostgreSQL |
| DTOs | `*.dto.ts` | Validate request bodies before they reach a service |

**Maintainability and testability.** Services depend on the repository interface,
not on a database connection, so unit tests can replace it. The project's tests
use an in-memory fake that implements the same methods (`src/test-helpers/fake-database.ts`),
so the business rules run without PostgreSQL. Changing the database access in one
place does not change the business rules.

**Architecture.** The backend is the server side of a Model-View-Controller design.
The **model** is the entities and services, the **controller** is the NestJS
controllers, and the **view** is the JSON response, because the Next.js frontend
renders the screens. In three-tier terms, the frontend is the presentation tier,
NestJS controllers and services are the application tier, and PostgreSQL with
TypeORM is the data tier. The SRS in `docs/` was not available in the repository
when this section was written, so the mapping was not checked line by line
against it.

## Unit testing

Unit tests use Jest and `@nestjs/testing` and do not need a database.

```bash
npm.cmd test              # run all unit tests
npm.cmd run test:cov     # run tests and write the coverage report to backend/coverage/
```

The test suites cover:

- **Authentication:** registration, duplicate email, login, wrong credentials,
  password hashing, disabled accounts, token validation and role assignment rules.
- **Authorization:** a role matrix that runs the real `RolesGuard` for every protected
  route as an Administrator, Academic Staff member and Student.
- **User management:** create, read, update, delete, role assignment, activation,
  invalid role IDs and self-protection.
- **Staff and availability:** working hours (valid, invalid, overlapping, adjacent),
  unavailable periods, slot generation, exclusion of blocked and booked slots, and
  ownership of schedules.
- **Appointments:** booking rules, status transitions, ownership, released slots and
  concurrent status changes.

Endpoint-level checks (register, login, RBAC, user management, staff schedules,
availability, booking and concurrency) were run against an isolated PostgreSQL
database with `curl` scripts. Those scripts are not part of the repository.

## Notes

- In development, an administrator, a staff member and a student are created automatically; see the [main README](../README.md).
- In production, the first administrator comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD`, and tables are created by the migrations.
- Parts: [PART-1.md](PART-1.md), [PART-2.md](PART-2.md), [PART-3.md](PART-3.md),
  [PART-4.md](PART-4.md), [PART-5.md](PART-5.md).
