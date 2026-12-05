CREATE TABLE `appointment_requests` (
	`enquiry_id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`vehicle_id` text,
	`preferred_at` integer NOT NULL,
	`notes` text,
	FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "appointment_kind_valid" CHECK("appointment_requests"."kind" IN ('showroom', 'test_drive')),
	CONSTRAINT "appointment_vehicle_valid" CHECK("appointment_requests"."kind" = 'showroom' OR "appointment_requests"."vehicle_id" IS NOT NULL),
	CONSTRAINT "appointment_preferred_at_valid" CHECK(typeof("appointment_requests"."preferred_at") = 'integer' AND "appointment_requests"."preferred_at" > 0)
);
