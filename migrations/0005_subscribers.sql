-- Who gets the weekly email. Unsubscribing deletes the row.
CREATE TABLE subscribers (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  -- Random. In the links that confirm and unsubscribe, so that only who reads the mail can do either.
  token TEXT NOT NULL UNIQUE,
  -- When the email that asks them to confirm was last sent. 0 if that failed.
  asked_at INTEGER NOT NULL,
  -- Empty until they confirm. Nobody gets the weekly email before.
  confirmed_at INTEGER,
  -- The last week they were sent, as its Monday, and when.
  week TEXT,
  sent_at INTEGER
);
