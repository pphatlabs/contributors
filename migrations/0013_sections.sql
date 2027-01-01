-- The order of the sections of a profile, as its owner chose it: ["stats", "calendar", ...]. Empty until they choose.
ALTER TABLE claims ADD COLUMN sections TEXT;
