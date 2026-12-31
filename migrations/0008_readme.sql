-- For the profile README, see readmeView in public/shared.js. Filled in when a profile next refreshes.
-- [{"name": "repo", "url": "https://github.com/...", "description": "...", "stars": 12, "language": "Go"}, ...]: the most stars first.
ALTER TABLE users ADD COLUMN top_repos TEXT NOT NULL DEFAULT '[]';
-- [{"provider": "TWITTER", "name": "@ann", "url": "https://..."}, ...]: as on the GitHub profile.
ALTER TABLE users ADD COLUMN socials TEXT NOT NULL DEFAULT '[]';
