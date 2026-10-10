CREATE TABLE `business_reference_counters` (
	`prefix` text NOT NULL,
	`year` integer NOT NULL,
	`last_issued` integer NOT NULL,
	PRIMARY KEY(`prefix`, `year`),
	CONSTRAINT "business_reference_counters_scope" CHECK(
    typeof("business_reference_counters"."year") = 'integer' AND (
      ("business_reference_counters"."prefix" = 'CUS' AND "business_reference_counters"."year" = 0)
      OR ("business_reference_counters"."prefix" IN ('VEH', 'RES', 'IMP', 'QUO', 'SAL', 'INV', 'PAY', 'REF', 'COM', 'ENQ')
        AND "business_reference_counters"."year" BETWEEN 1000 AND 9999)
    )
  ),
	CONSTRAINT "business_reference_counters_sequence" CHECK(
    typeof("business_reference_counters"."last_issued") = 'integer' AND "business_reference_counters"."last_issued" BETWEEN 1 AND 999999
  )
);
