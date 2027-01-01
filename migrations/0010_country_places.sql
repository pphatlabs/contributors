-- Who ended a calendar month or year in the top 3 of their country, for the badges in badgesOf (public/shared.js).
-- Saved with the ranks of the 1st, and of 1 January for the year. scripts/backfill-places.ts filled in 2026.
CREATE TABLE country_places (
  github_id INTEGER NOT NULL,
  -- UTC: 2026-03 for a month, 2026 for a year.
  period TEXT NOT NULL,
  -- As it was then.
  country TEXT NOT NULL,
  rank INTEGER NOT NULL,
  PRIMARY KEY (github_id, period)
) WITHOUT ROWID;
