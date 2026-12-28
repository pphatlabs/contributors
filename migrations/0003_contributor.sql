-- 1 if the user has commits in this project's own repository.
ALTER TABLE users ADD COLUMN contributor INTEGER NOT NULL DEFAULT 0;
