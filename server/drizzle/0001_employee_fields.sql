ALTER TABLE `employees` ADD `employee_code` text;
--> statement-breakpoint
ALTER TABLE `employees` ADD `join_date` text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `idx_employees_employee_code` ON `employees` (`employee_code`) WHERE `employee_code` IS NOT NULL;
