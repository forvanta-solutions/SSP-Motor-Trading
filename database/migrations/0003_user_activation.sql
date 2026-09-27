ALTER TABLE `users` ADD COLUMN `password_hash` text;
--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `activated_at` integer
  CONSTRAINT `users_activation_complete`
  CHECK ((`password_hash` IS NULL) = (`activated_at` IS NULL));
