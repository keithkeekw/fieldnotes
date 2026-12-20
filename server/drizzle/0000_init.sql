CREATE TABLE IF NOT EXISTS `auth_credentials` (
  `id` text PRIMARY KEY NOT NULL,
  `username` text NOT NULL DEFAULT 'admin',
  `password_hash` text NOT NULL,
  `failed_attempts` integer NOT NULL DEFAULT 0,
  `locked_until` text,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `sessions` (
  `id` text PRIMARY KEY NOT NULL,
  `token_hash` text NOT NULL UNIQUE,
  `expires_at` text NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `settings` (
  `key` text PRIMARY KEY NOT NULL,
  `value` text NOT NULL,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `entry_types` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL UNIQUE,
  `color` text NOT NULL DEFAULT '#64748b',
  `sort_order` integer NOT NULL DEFAULT 0,
  `is_active` integer NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `employees` (
  `id` text PRIMARY KEY NOT NULL,
  `full_name` text NOT NULL,
  `role_title` text,
  `department_or_tier` text,
  `email` text,
  `status` text NOT NULL DEFAULT 'active',
  `created_at` text DEFAULT CURRENT_TIMESTAMP,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `entries` (
  `id` text PRIMARY KEY NOT NULL,
  `employee_id` text NOT NULL REFERENCES `employees`(`id`) ON DELETE CASCADE,
  `entry_type_id` text NOT NULL REFERENCES `entry_types`(`id`),
  `entry_date` text NOT NULL,
  `content_html` text NOT NULL,
  `content_markdown` text NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `follow_ups` (
  `id` text PRIMARY KEY NOT NULL,
  `entry_id` text NOT NULL REFERENCES `entries`(`id`) ON DELETE CASCADE,
  `title` text NOT NULL,
  `status` text NOT NULL DEFAULT 'Backlog',
  `due_date` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `links` (
  `id` text PRIMARY KEY NOT NULL,
  `parent_type` text NOT NULL,
  `parent_id` text NOT NULL,
  `label` text,
  `url` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attachments` (
  `id` text PRIMARY KEY NOT NULL,
  `parent_type` text NOT NULL,
  `parent_id` text NOT NULL,
  `original_name` text NOT NULL,
  `stored_rel_path` text NOT NULL,
  `mime_type` text NOT NULL,
  `size_bytes` integer NOT NULL CHECK (`size_bytes` <= 10485760),
  `extracted_text` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_entries_employee_date` ON `entries` (`employee_id`, `entry_date`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_follow_ups_status_due` ON `follow_ups` (`status`, `due_date`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_follow_ups_entry` ON `follow_ups` (`entry_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_links_parent` ON `links` (`parent_type`, `parent_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_attachments_parent` ON `attachments` (`parent_type`, `parent_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_sessions_token` ON `sessions` (`token_hash`);
