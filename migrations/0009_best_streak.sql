-- GitHub's calendar only goes back a year, so the longest streak is kept here, and grows from the first refresh on.
ALTER TABLE users ADD COLUMN best_streak INTEGER NOT NULL DEFAULT 0;
-- UTC, like 2026-12-30: the first day of the streak that was still going at the last refresh. Empty if there was none.
-- A streak that began before the calendar keeps this start, so it doesn't stop growing after a year.
ALTER TABLE users ADD COLUMN streak_since TEXT;
