-- People who showed that a profile is theirs, by signing in with GitHub.
CREATE TABLE claims (
  github_id INTEGER PRIMARY KEY,
  claimed_at INTEGER NOT NULL
);

-- People who took themselves off the leaderboard. Only the account's number, so that nobody can add them again.
CREATE TABLE removed (
  github_id INTEGER PRIMARY KEY,
  removed_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  -- SHA-256 of the cookie, so that reading this table lets nobody in.
  hash TEXT PRIMARY KEY,
  github_id INTEGER NOT NULL,
  login TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;

-- Someone wants their own rank in the weekly email. It waits here until the owner of the address agrees.
CREATE TABLE email_links (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  token TEXT NOT NULL UNIQUE,
  github_id INTEGER NOT NULL,
  -- 0 if the email couldn't be sent.
  asked_at INTEGER NOT NULL
) WITHOUT ROWID;

-- Whose rank is in their weekly email, if anyone's.
ALTER TABLE subscribers ADD COLUMN github_id INTEGER;
