CREATE TABLE `sale_invoice_payment_plans` (
	`invoice_version_id` text PRIMARY KEY NOT NULL,
	`advance_minor` integer NOT NULL,
	`down_payment_minor` integer NOT NULL,
	`final_settlement_source` text NOT NULL,
	FOREIGN KEY (`invoice_version_id`) REFERENCES `sale_invoice_versions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_invoice_payment_plans_amounts_valid" CHECK(
    typeof("sale_invoice_payment_plans"."advance_minor") = 'integer' AND "sale_invoice_payment_plans"."advance_minor" BETWEEN 0 AND 9007199254740991
    AND typeof("sale_invoice_payment_plans"."down_payment_minor") = 'integer'
    AND "sale_invoice_payment_plans"."down_payment_minor" BETWEEN 1 AND 9007199254740991 - "sale_invoice_payment_plans"."advance_minor"
  ),
	CONSTRAINT "sale_invoice_payment_plans_source_valid" CHECK("sale_invoice_payment_plans"."final_settlement_source" IN ('customer', 'finance_company', 'both'))
);


--> statement-breakpoint
INSERT INTO sale_invoice_payment_plans (
  invoice_version_id, advance_minor, down_payment_minor, final_settlement_source
)
SELECT original.id, COALESCE(sales.advance_minor, 0), sales.down_payment_minor, sales.final_settlement_source
FROM sale_invoice_versions AS original
JOIN sale_invoices AS invoice ON invoice.id = original.invoice_id
JOIN sales ON sales.id = invoice.sale_id
WHERE original.version = 1
  AND NOT EXISTS (
    SELECT 1 FROM sale_invoice_versions AS later
    WHERE later.invoice_id = original.invoice_id AND later.version > 1
  );
