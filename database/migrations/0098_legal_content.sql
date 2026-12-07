CREATE TABLE `legal_content_publications` (
	`id` text PRIMARY KEY NOT NULL,
	`revision_id` text NOT NULL,
	`published_by` text NOT NULL,
	`published_at` integer NOT NULL,
	FOREIGN KEY (`revision_id`) REFERENCES `legal_content_revisions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `legal_content_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`version` integer NOT NULL,
	`body` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "legal_content_revisions_kind_valid" CHECK("legal_content_revisions"."kind" IN ('privacy', 'terms')),
	CONSTRAINT "legal_content_revisions_version_valid" CHECK("legal_content_revisions"."version" >= 1),
	CONSTRAINT "legal_content_revisions_body_valid" CHECK(length(trim("legal_content_revisions"."body")) BETWEEN 1 AND 50000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `legal_content_revisions_kind_version_unique` ON `legal_content_revisions` (`kind`,`version`);