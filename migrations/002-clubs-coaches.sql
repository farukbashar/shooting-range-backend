-- ============================================================
-- Migration 002: membership categories, club/group registration,
-- and coach assignments
--
-- Run this against an EXISTING database that already has the
-- Migration 001 (initial) schema applied. Statements are NOT
-- wrapped in an explicit transaction, because PostgreSQL cannot
-- use a newly-added enum value in the same transaction it was
-- added in (ALTER TYPE ... ADD VALUE restriction) — running each
-- statement separately (psql's default, one auto-commit per
-- statement) avoids that entirely.
-- ============================================================

-- ---------- Membership category ----------
CREATE TYPE membership_category AS ENUM ('recreational', 'hunting', 'athlete');

-- ---------- Coach role ----------
ALTER TYPE user_role ADD VALUE 'coach';

-- ---------- Add category to individual members ----------
ALTER TABLE members ADD COLUMN category membership_category NOT NULL DEFAULT 'recreational';

-- ---------- Clubs (club/group registration — its own membership) ----------
CREATE TABLE clubs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    primary_contact_user_id UUID NOT NULL REFERENCES users(id),
    category membership_category NOT NULL DEFAULT 'recreational',
    status membership_status NOT NULL DEFAULT 'active',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ,
    notes TEXT
);

-- ---------- Club roster (people belonging to a club's membership) ----------
CREATE TABLE club_rosters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (club_id, user_id)
);

-- ---------- Coach assignments (one active coach per member) ----------
CREATE TABLE coach_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    coach_id UUID NOT NULL REFERENCES users(id),
    member_id UUID NOT NULL UNIQUE REFERENCES members(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes TEXT
);

-- ============================================================
-- Notes:
-- 1. A club's membership status/expiry is independent of any
--    individual `members` row — club_rosters just says who
--    belongs to the club. Roster members can still book lanes,
--    etc. as themselves (bookings.user_id references users
--    directly), independent of club or individual membership.
-- 2. coach_assignments.member_id has a UNIQUE constraint, so
--    reassigning a coach is an upsert (delete + insert, or
--    ON CONFLICT (member_id) DO UPDATE) rather than allowing
--    multiple simultaneous coaches per member.
-- ============================================================
