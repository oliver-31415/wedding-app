ALTER TABLE `guests` ADD `invited_to` text DEFAULT 'ceremony_reception' NOT NULL;--> statement-breakpoint
ALTER TABLE `guests` ADD `ceremony_status` text;--> statement-breakpoint
-- Everyone already on the list is invited to both; their existing status applies to the ceremony too.
UPDATE `guests` SET `ceremony_status` = `list_status`;