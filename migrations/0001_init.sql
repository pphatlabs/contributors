CREATE TABLE users (
  github_id INTEGER PRIMARY KEY,
  -- Refreshes look the account up by this, so a renamed user keeps their entry.
  node_id TEXT NOT NULL,
  login TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT NOT NULL,
  bio TEXT,
  company TEXT,
  location TEXT,
  website TEXT,
  followers INTEGER NOT NULL,
  repos INTEGER NOT NULL,
  joined_at TEXT NOT NULL,
  -- Contributions in each period.
  c_24h INTEGER NOT NULL,
  c_7d INTEGER NOT NULL,
  c_1m INTEGER NOT NULL,
  c_1y INTEGER NOT NULL,
  c_total INTEGER NOT NULL,
  -- {"2025": 123, ...}
  years TEXT NOT NULL,
  -- Years GitHub hasn't answered for yet, so c_total is still too low.
  missing_years INTEGER NOT NULL DEFAULT 0,
  -- {"start": "2025-12-28", "counts": [0, 4, ...]}: one count per day.
  days TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  refreshed_at INTEGER NOT NULL,
  -- Last attempt, successful or not, so a failing user goes to the back of the queue.
  checked_at INTEGER NOT NULL
);

CREATE INDEX users_login ON users (login COLLATE NOCASE);
CREATE INDEX users_checked ON users (checked_at);
