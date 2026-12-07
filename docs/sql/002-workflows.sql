ALTER TABLE support.tickets ADD COLUMN resolution_remaining_minutes int CHECK(resolution_remaining_minutes>=0);
ALTER TABLE support.conversations ADD COLUMN requester_email text;
