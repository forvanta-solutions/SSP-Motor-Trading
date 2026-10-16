ALTER TABLE `vehicles` ADD `listing_title` text;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `listing_description` text;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `listing_features` text;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `negotiable` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `internal_video_url` text;