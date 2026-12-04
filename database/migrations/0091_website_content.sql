CREATE TABLE `website_content_publications` (
	`id` text PRIMARY KEY NOT NULL,
	`revision_id` text NOT NULL,
	`published_by` text NOT NULL,
	`published_at` integer NOT NULL,
	FOREIGN KEY (`revision_id`) REFERENCES `website_content_revisions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `website_content_publications_time_idx` ON `website_content_publications` (`published_at`);--> statement-breakpoint
CREATE TABLE `website_content_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`page_key` text NOT NULL,
	`section_key` text NOT NULL,
	`version` integer NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "website_content_revisions_version_positive" CHECK("website_content_revisions"."version" > 0),
	CONSTRAINT "website_content_revisions_title_valid" CHECK(length(trim("website_content_revisions"."title")) BETWEEN 1 AND 160),
	CONSTRAINT "website_content_revisions_body_valid" CHECK(length(trim("website_content_revisions"."body")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `website_content_revisions_section_version_unique` ON `website_content_revisions` (`page_key`,`section_key`,`version`);--> statement-breakpoint
CREATE INDEX `website_content_revisions_section_time_idx` ON `website_content_revisions` (`page_key`,`section_key`,`created_at`);