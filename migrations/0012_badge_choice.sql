-- Which achievements the owner shows, and in what order: {"order": ["streak", ...], "hidden": ["years", ...]}. Empty until they choose.
ALTER TABLE claims ADD COLUMN badges TEXT;
