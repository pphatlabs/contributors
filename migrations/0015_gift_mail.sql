-- Who was asked whether we may email them about badges and borders they are given. No row: not asked yet.
CREATE TABLE gift_mail (
  github_id INTEGER PRIMARY KEY,
  -- From GitHub, once they accepted the policy. Empty if they said no, or turned it off.
  email TEXT,
  -- Random. In the link that unsubscribes.
  token TEXT NOT NULL UNIQUE,
  answered_at INTEGER NOT NULL
);
