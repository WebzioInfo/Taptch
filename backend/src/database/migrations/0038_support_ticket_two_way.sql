-- Two-way Support Ticket & Customer Communication enhancements
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS order_id varchar(64);
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS card_id varchar(64);
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS last_message_at timestamp NOT NULL DEFAULT now();
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS last_message_by_role varchar(32) DEFAULT 'user';
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS unread_for_customer boolean NOT NULL DEFAULT false;
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS unread_for_admin boolean NOT NULL DEFAULT true;
