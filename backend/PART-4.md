# Part 4 — Staff and availability

Run `npm.cmd ci` from the backend directory and use the database and JWT setup
from Part 2. Start with `npm.cmd run start:dev`. Development mode creates
`staff_profiles`, `working_hours` and `unavailable_periods` through TypeORM.
All paths below use the `/api/v1` prefix and require a Bearer token.

## Staff profiles

An administrator assigns the Academic Staff role using Part 3, then calls
`POST /admin/staff` with the account's user ID.

```json
{"staff_id": 5, "department": "Physics", "office_location": "B15"}
```

Use `PUT /admin/staff/5` with both profile fields (omit the ID) to edit it.
`DELETE /admin/staff/5` removes the profile and its schedule, keeping the account.

## Weekly hours and exceptions

Staff use `GET /staff/my-schedule` to view their own entries and IDs.
The server gets the owner from the signed-in account.

| POST path | Example body |
| --- | --- |
| `/staff/working-hours` | `{"day_of_week":"Monday","start_time":"09:00","end_time":"12:00"}` |
| `/staff/unavailable-periods` | `{"start_datetime":"2027-01-04T10:00:00","end_datetime":"2027-01-04T11:00:00","reason":"Lecture"}` |

For either path, append `/:id` and use PUT to replace or DELETE to remove an entry.
Weekly hours use Asia/Hebron time. Blocked periods accept ISO timestamps with
an explicit offset or local campus time. Adjacent work periods are allowed.
Invalid ranges return 400 and overlapping work periods return 409.

## Student directory

Students and administrators can use `GET /staff?search=physics` to search by
name or department and `GET /staff/5` to read an active profile.
Students can use `GET /staff/5/availability` for today and the next six days,
or `GET /staff/5/availability?date=2027-01-04` for one local day.
The response contains future 30-minute slots starting at the beginning of each
work period. Each slot has UTC `start_datetime` and `end_datetime` values.
Any overlap with a blocked period excludes the slot. Appointment booking
and checking existing bookings belong to Part 5.
