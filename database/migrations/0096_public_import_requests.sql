CREATE TABLE `public_import_requests` (
	`enquiry_id` text PRIMARY KEY NOT NULL,
	`vehicle_requirements` text NOT NULL,
	FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "public_import_requests_requirements_valid" CHECK(length(trim("public_import_requests"."vehicle_requirements")) > 0)
);
