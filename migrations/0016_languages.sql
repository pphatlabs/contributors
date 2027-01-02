-- For the languages card of a README, see languagesCard in src/readme.ts. Filled in when a profile next refreshes.
-- [{"name": "Go", "repos": 12}, ...]: the main language of each of their own public repositories, the most repositories first.
ALTER TABLE users ADD COLUMN languages TEXT NOT NULL DEFAULT '[]';
