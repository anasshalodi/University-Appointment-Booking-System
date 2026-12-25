# Design patterns

## 1. Repository (backend)

- **Where:** every service in `backend/src`, for example `users/users.service.ts` and `appointments/appointments.service.ts`. TypeORM provides one `Repository` per entity, and NestJS injects it with `@InjectRepository`.
- **Problem:** without it, SQL would be mixed with the booking rules, and testing a rule would need a real database.
- **Result:** services contain only business rules. The unit tests replace the repositories with an in-memory version, `test-helpers/fake-database.ts`.
- **Why not SQL in the services?** A change to a table would then affect every service that uses it.

## 2. Facade (frontend)

- **Where:** `frontend/src/lib/api/services.ts`, on top of `client.ts`.
- **Problem:** every page would need to know the URLs, the JWT header and how errors are returned.
- **Result:** a page calls `appointmentService.book(...)`. If the API changes, only these files change.
- **Why not `fetch` in each page?** The same token and error code would be repeated on every page.

## 3. Observer (frontend)

- **Where:** `frontend/src/lib/toast.ts` is the subject. `components/ToastHost.tsx` subscribes to it.
- **Problem:** many unrelated parts of the site need to show a message.
- **Result:** any code calls `toast.success(...)` without knowing what displays it.
- **Why not pass a function down through the components?** Code outside React could not use it, and every component in between would have to pass it on.

## SOLID examples

| Principle | Example |
|---|---|
| Single responsibility | Controllers handle HTTP, services hold the rules, guards check access |
| Open/closed | A new protected endpoint only needs `@Roles` and `@RequirePermission`. The guards do not change |
| Dependency inversion | Services receive their dependencies through the constructor, so tests can replace them |
