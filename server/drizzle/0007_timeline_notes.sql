CREATE TABLE IF NOT EXISTS `timeline_notes` (
  `id` text PRIMARY KEY NOT NULL,
  `employee_id` text NOT NULL REFERENCES `employees`(`id`) ON DELETE CASCADE,
  `note_date` text NOT NULL,
  `note` text NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_timeline_notes_employee_date` ON `timeline_notes` (`employee_id`, `note_date`);
