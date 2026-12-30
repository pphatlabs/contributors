-- Badges that the creator of the site gave someone. Which there are is in AWARDS in public/shared.js.
CREATE TABLE awards (
  github_id INTEGER NOT NULL,
  award TEXT NOT NULL,
  given_at INTEGER NOT NULL,
  PRIMARY KEY (github_id, award)
) WITHOUT ROWID;
