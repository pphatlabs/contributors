-- The terms of what the creator of the site gave. All are empty for what has none, such as the badge for a star.
-- The last day that it lasts, in UTC, such as 2027-01-31. Empty: forever.
ALTER TABLE awards ADD COLUMN until TEXT;
-- Why they got it. Everyone can read it.
ALTER TABLE awards ADD COLUMN reason TEXT;
-- 1 until they accept it. It shows nowhere else before that.
ALTER TABLE awards ADD COLUMN pending INTEGER NOT NULL DEFAULT 0;
