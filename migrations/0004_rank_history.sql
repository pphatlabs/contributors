-- One row for each day that has been saved.
CREATE TABLE snapshots (
  -- UTC, like 2026-12-30.
  day TEXT PRIMARY KEY,
  taken_at INTEGER NOT NULL,
  -- How many users there were, which the ranks are out of.
  tracked INTEGER NOT NULL
) WITHOUT ROWID;

-- Where everyone stood on that day. Without a rowid or a second index, each row counts as one write.
CREATE TABLE rank_history (
  github_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  -- As it was then. With the counts, ranks within a country can be worked out.
  country TEXT,
  r_24h INTEGER NOT NULL,
  r_7d INTEGER NOT NULL,
  r_1m INTEGER NOT NULL,
  r_1y INTEGER NOT NULL,
  r_total INTEGER NOT NULL,
  c_24h INTEGER NOT NULL,
  c_7d INTEGER NOT NULL,
  c_1m INTEGER NOT NULL,
  c_1y INTEGER NOT NULL,
  c_total INTEGER NOT NULL,
  PRIMARY KEY (github_id, day)
) WITHOUT ROWID;
