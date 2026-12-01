CREATE TABLE `commission_payout_approvals` (
	`sale_id` text PRIMARY KEY NOT NULL,
	`representative_id` text NOT NULL,
	`policy_id` text NOT NULL,
	`selling_price_minor` integer NOT NULL,
	`approved_amount_minor` integer NOT NULL,
	`approved_by` text NOT NULL,
	`approved_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`representative_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`policy_id`) REFERENCES `commission_policies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commission_payout_approvals_amount_valid" CHECK("commission_payout_approvals"."approved_amount_minor" >= 0
    AND "commission_payout_approvals"."approved_amount_minor" <= "commission_payout_approvals"."selling_price_minor")
);
