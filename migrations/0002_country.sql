-- ISO 3166 code worked out from the location. Empty until a user's next refresh, or if it can't be placed.
ALTER TABLE users ADD COLUMN country TEXT;
