CREATE TABLE `sale_handover_completions` (
	`handover_id` text PRIMARY KEY NOT NULL,
	`handover_version` integer NOT NULL,
	`reference` text NOT NULL,
	`finalized_by` text NOT NULL,
	`finalized_at` integer NOT NULL,
	FOREIGN KEY (`handover_id`) REFERENCES `sale_handovers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`finalized_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_handover_completions_reference_unique` ON `sale_handover_completions` (`reference`);
--> statement-breakpoint
CREATE TRIGGER handover_completed_sale_payment_insert BEFORE INSERT ON sale_payments
WHEN EXISTS (SELECT 1 FROM sale_handover_completions c JOIN sale_handovers h ON h.id = c.handover_id WHERE h.sale_id = NEW.sale_id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks payment changes'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_sale_payment_update BEFORE UPDATE ON sale_payments
WHEN EXISTS (SELECT 1 FROM sale_handover_completions c JOIN sale_handovers h ON h.id = c.handover_id WHERE h.sale_id = OLD.sale_id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks payment changes'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_sale_decision_insert BEFORE INSERT ON sale_payment_decisions
WHEN EXISTS (SELECT 1 FROM sale_payments p JOIN sale_handovers h ON h.sale_id = p.sale_id JOIN sale_handover_completions c ON c.handover_id = h.id WHERE p.id = NEW.payment_id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks payment verification'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_sale_price_update BEFORE UPDATE OF selling_price_minor ON sales
WHEN EXISTS (SELECT 1 FROM sale_handovers h JOIN sale_handover_completions c ON c.handover_id = h.id WHERE h.sale_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks price revision'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_refund_insert BEFORE INSERT ON payment_refunds
WHEN EXISTS (
  SELECT 1 FROM sale_handovers h JOIN sale_handover_completions c ON c.handover_id = h.id
  LEFT JOIN sale_payments sp ON sp.id = NEW.sale_payment_id
  LEFT JOIN sale_import_payment_transfers t ON t.payment_id = NEW.import_payment_id
  WHERE h.sale_id = COALESCE(sp.sale_id, t.sale_id)
)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks refund'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_correction_insert BEFORE INSERT ON payment_corrections
WHEN EXISTS (
  SELECT 1 FROM sale_handovers h JOIN sale_handover_completions c ON c.handover_id = h.id
  LEFT JOIN sale_payments sp ON sp.id = NEW.sale_payment_id
  LEFT JOIN sale_import_payment_transfers t ON t.payment_id = NEW.import_payment_id
  WHERE h.sale_id = COALESCE(sp.sale_id, t.sale_id)
)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks payment correction'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_transfer_insert BEFORE INSERT ON sale_import_payment_transfers
WHEN EXISTS (SELECT 1 FROM sale_handovers h JOIN sale_handover_completions c ON c.handover_id = h.id WHERE h.sale_id = NEW.sale_id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks payment transfer'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_import_payment_update BEFORE UPDATE ON import_payments
WHEN EXISTS (SELECT 1 FROM sale_import_payment_transfers t JOIN sale_handovers h ON h.sale_id = t.sale_id JOIN sale_handover_completions c ON c.handover_id = h.id WHERE t.payment_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks transferred payment changes'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_import_decision_insert BEFORE INSERT ON import_payment_decisions
WHEN EXISTS (SELECT 1 FROM sale_import_payment_transfers t JOIN sale_handovers h ON h.sale_id = t.sale_id JOIN sale_handover_completions c ON c.handover_id = h.id WHERE t.payment_id = NEW.payment_id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks transferred payment verification'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_refund_decision_insert BEFORE INSERT ON payment_refund_decisions
WHEN EXISTS (
  SELECT 1 FROM payment_refunds r
  LEFT JOIN sale_payments sp ON sp.id = r.sale_payment_id
  LEFT JOIN sale_import_payment_transfers t ON t.payment_id = r.import_payment_id
  JOIN sale_handovers h ON h.sale_id = COALESCE(sp.sale_id, t.sale_id)
  JOIN sale_handover_completions c ON c.handover_id = h.id WHERE r.id = NEW.refund_id
)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks refund decision'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_refund_execution_insert BEFORE INSERT ON payment_refund_executions
WHEN EXISTS (
  SELECT 1 FROM payment_refunds r
  LEFT JOIN sale_payments sp ON sp.id = r.sale_payment_id
  LEFT JOIN sale_import_payment_transfers t ON t.payment_id = r.import_payment_id
  JOIN sale_handovers h ON h.sale_id = COALESCE(sp.sale_id, t.sale_id)
  JOIN sale_handover_completions c ON c.handover_id = h.id WHERE r.id = NEW.refund_id
)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks refund execution'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_sale_status_update BEFORE UPDATE OF status ON sales
WHEN EXISTS (SELECT 1 FROM sale_handovers h JOIN sale_handover_completions c ON c.handover_id = h.id WHERE h.sale_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks sale status changes'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_allocation_update BEFORE UPDATE ON vehicle_allocations
WHEN OLD.owner_type = 'sale' AND EXISTS (SELECT 1 FROM sale_handovers h JOIN sale_handover_completions c ON c.handover_id = h.id WHERE h.sale_id = OLD.owner_id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks allocation changes'); END;
--> statement-breakpoint
CREATE TRIGGER handover_completed_preparation_update BEFORE UPDATE ON sale_handovers
WHEN EXISTS (SELECT 1 FROM sale_handover_completions c WHERE c.handover_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks preparation changes'); END;
