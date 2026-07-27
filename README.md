# Shooting Range Management — Backend (Scaffold)

Phase 1 scaffold: auth (register/login) + lane booking with overlap prevention.
Payment processing is intentionally not wired in yet (Phase 3).

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your values:
   ```
   cp .env.example .env
   ```

3. Create the database and run the schema (from the requirements/schema doc):
   ```
   createdb shooting_range
   psql shooting_range -f path/to/shooting-range-schema.sql
   ```

4. Start the dev server:
   ```
   npm run dev
   ```

   Or for production:
   ```
   npm start
   ```

5. Health check: `GET http://localhost:4000/health`

## Endpoints so far

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | /api/auth/register | none | Create a member account (public signup) |
| POST | /api/auth/register-staff | Bearer token (super_admin) | Create an account with any role |
| POST | /api/auth/login | none | Get a JWT |
| GET | /api/lanes | Bearer token | List all lanes |
| POST | /api/lanes | Bearer token (super_admin) | Create a lane |
| PATCH | /api/lanes/:id/status | Bearer token (super_admin, front_desk, rso) | Update lane status |
| GET | /api/lanes/:laneId/availability?date=YYYY-MM-DD | Bearer token | List bookings for a lane on a date |
| GET | /api/dashboard/summary | Bearer token | Aggregate stats: today's bookings, active members, lane status breakdown, open incidents, low stock items, upcoming courses, recent incidents |
| POST | /api/bookings | Bearer token | Create a booking (checks for overlap) |
| GET | /api/bookings/mine | Bearer token | Current user's own booking history |
| PATCH | /api/bookings/:id/cancel | Bearer token (owner or staff) | Cancel a booking |
| POST | /api/members | Bearer token (super_admin, front_desk) | Create a member record for a user (category: recreational, hunting, or athlete) |
| GET | /api/members/mine | Bearer token | Current user's own membership record |
| GET | /api/members/:id | Bearer token | Fetch a member's profile |
| POST | /api/clubs | Bearer token (super_admin, front_desk) | Register a club/group membership |
| GET | /api/clubs | Bearer token | List clubs |
| GET | /api/clubs/:id | Bearer token | Club details plus roster |
| PATCH | /api/clubs/:id/renew | Bearer token (super_admin, front_desk) | Renew a club's membership |
| POST | /api/clubs/:id/roster | Bearer token (super_admin, front_desk) | Add a person to a club's roster |
| DELETE | /api/clubs/:id/roster/:rosterId | Bearer token (super_admin, front_desk) | Remove a person from a club's roster |
| GET | /api/coaches | Bearer token | List users with the coach role |
| GET | /api/users/search?q= | Bearer token (super_admin, front_desk) | Search accounts by name or email (min 2 chars, max 10 results) |
| GET | /api/coach-assignments | Bearer token | List all current coach-member assignments |
| POST | /api/coach-assignments | Bearer token (super_admin, front_desk) | Assign (or reassign) a coach to a member |
| DELETE | /api/coach-assignments/:memberId | Bearer token (super_admin, front_desk) | Remove a member's coach assignment |
| PATCH | /api/members/:id/renew | Bearer token (super_admin, front_desk) | Renew membership |
| POST | /api/waivers | Bearer token | Record a signed waiver |
| GET | /api/firearms?status= | Bearer token | List firearms, optionally by status |
| POST | /api/firearms/:id/checkout | Bearer token (staff) | Check out a rental firearm |
| POST | /api/firearms/:id/checkin | Bearer token (staff) | Check in a rental firearm |
| GET | /api/inventory | Bearer token | List inventory items |
| POST | /api/inventory | Bearer token (super_admin, armorer) | Create a tracked inventory item |
| POST | /api/inventory/:id/adjust | Bearer token (staff) | Restock or consume inventory |
| POST | /api/incidents | Bearer token (staff) | File an incident report |
| GET | /api/incidents?severity= | Bearer token (super_admin, rso) | List incident reports |
| PATCH | /api/incidents/:id/resolve | Bearer token (super_admin, rso) | Resolve an incident |
| GET | /api/courses | Bearer token | List courses |
| POST | /api/courses | Bearer token (super_admin, instructor) | Create a course |
| POST | /api/courses/:id/enroll | Bearer token | Enroll a member in a course |
| POST | /api/rso-shifts | Bearer token (super_admin, front_desk) | Schedule an RSO shift |
| GET | /api/rso-shifts?date= | Bearer token | List RSO shifts |
| PATCH | /api/rso-shifts/:id/end | Bearer token (super_admin, front_desk, rso) | Close out an RSO shift |
| POST | /api/staff-shifts | Bearer token (super_admin, front_desk) | Schedule a staff shift |
| GET | /api/staff-shifts?date= | Bearer token (super_admin, front_desk) | List staff shifts |
| POST | /api/safety-checklists | Bearer token (staff) | Submit an opening/closing/periodic checklist |
| GET | /api/safety-checklists?type=&date= | Bearer token (staff) | List submitted checklists |

## Applying schema migrations

New database changes since the initial schema live in `migrations/`,
numbered in order. Apply them against your existing database with psql,
e.g. (Windows, adjust the PostgreSQL path/version to match yours):
```
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d shooting_range -f "migrations\002-clubs-coaches.sql"
```
`shooting-range-schema.sql` (the original full schema) has also been
updated to include these changes, so a brand-new database created from
it doesn't need the migration applied separately — only existing
databases do.

## Notes / TODO

- Bootstrapping: `POST /api/auth/register-staff` requires an existing
  `super_admin`, so the very first admin account can't be created through
  the API. Create it directly in the database instead:
  ```sql
  -- generate a bcrypt hash for the password first (e.g. via `node -e
  -- "console.log(require('bcrypt').hashSync('yourpassword', 12))"`)
  INSERT INTO users (full_name, email, password_hash, role)
  VALUES ('Admin Name', 'admin@example.com', '<bcrypt-hash>', 'super_admin');
  ```

- Add a PostgreSQL `EXCLUDE` constraint (`btree_gist` extension) on
  `bookings (lane_id WITH =, tstzrange(start_time, end_time) WITH &&)`
  for database-level double-booking protection under concurrency,
  in addition to the application-level `FOR UPDATE` lock currently used.
- Add ownership check so members can only cancel their own bookings.
- The firearm check-in flow auto-flags a firearm for `maintenance` if the
  condition notes contain words like "damage"/"jam"/"crack" — a simple
  heuristic; consider a manual staff-set flag instead for reliability.
- Add input validation (e.g. via `zod` or `express-validator`).
- Add automated tests.
- All schema-backed modules now have routes. Payment gateway integration
  is the remaining Phase 3 item (transactions table is ready to receive
  a `gateway_pending` → real status once a processor is chosen).
