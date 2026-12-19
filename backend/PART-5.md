# Part 5 — Appointment booking and management

Use the setup from Part 4. Development mode creates the `appointments` table
through TypeORM. All paths use the `/api/v1` prefix and require a Bearer token.

## Booking

Students book a 30-minute slot from `GET /staff/5/availability` with
`POST /appointments`. The request must use an active academic staff member:

```json
{"staff_id": 5, "start_datetime": "2027-01-04T09:00:00", "end_datetime": "2027-01-04T09:30:00"}
```

Times without an offset are local campus time (Asia/Hebron). Times with an
offset, such as the UTC values returned by availability, are converted correctly.
A new request is `Pending` and returns `201` with `{ "message", "appointment" }`.

A booking is refused when it:

- starts in the past, lasts a length other than 30 minutes, or does not start on the
  staff member's 30-minute grid inside one working period (`400`);
- falls in an unavailable period (`409`);
- duplicates the student's own request or overlaps a `Pending` or `Accepted`
  appointment for the staff member or the student (`409`).

Adjacent appointments are allowed. Bookings for one staff member, or by one
student, are serialized with database row locks, so simultaneous requests for
the same slot result in one success and the rest `409`.

## Student views and cancellation

| Method | Path | Result |
| --- | --- | --- |
| GET | `/appointments/my` | The student's appointments, including `Rejected` and `Cancelled` history |
| PATCH | `/appointments/:id/cancel` | Cancels a `Pending` or `Accepted` appointment that belongs to the student |

## Staff requests and decisions

| Method | Path | Result |
| --- | --- | --- |
| GET | `/appointments/requests` | All appointments for the signed-in staff member |
| GET | `/appointments/scheduled` | Only that staff member's `Accepted` appointments |
| PATCH | `/appointments/:id/accept` | `Pending` → `Accepted` |
| PATCH | `/appointments/:id/reject` | `Pending` → `Rejected` |
| PATCH | `/appointments/:id/cancel` | `Accepted` → `Cancelled` |

Staff can only act on their own appointments. Other appointments return `403`,
unknown IDs return `404`, and invalid status changes return `409`.

## Status and availability

Appointments have the statuses `Pending`, `Accepted`, `Rejected` and `Cancelled`.
`Pending` and `Accepted` appointments hide their slot from
`GET /staff/:id/availability`. `Rejected` and `Cancelled` appointments release it.
Cancelled and rejected appointments are kept in the table, so history is preserved.

Deleting a staff profile or a user account that has appointment history returns
`409`; deactivate the account instead.
