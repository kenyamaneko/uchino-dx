CREATE TABLE `business` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`business_model_id` text NOT NULL,
	`industry_id` text NOT NULL,
	`has_sales_form` integer DEFAULT 0 NOT NULL,
	`has_contract_form` integer DEFAULT 0 NOT NULL,
	`display_order` integer NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`business_model_id`) REFERENCES `business_model`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`industry_id`) REFERENCES `industry`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_has_sales_form_check" CHECK("business"."has_sales_form" IN (0, 1)),
	CONSTRAINT "business_has_contract_form_check" CHECK("business"."has_contract_form" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_name_unique` ON `business` (`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `business_form` (
	`id` text PRIMARY KEY NOT NULL,
	`form_group` text NOT NULL,
	`name` text NOT NULL,
	`display_order` integer NOT NULL,
	`deleted_at` text,
	CONSTRAINT "business_form_group_check" CHECK("business_form"."form_group" IN ('sales', 'contract'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_form_group_name_unique` ON `business_form` (`form_group`,`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `business_model` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`display_order` integer NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_model_name_unique` ON `business_model` (`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `business_product` (
	`business_id` text NOT NULL,
	`product_id` text NOT NULL,
	`capability_summary` text NOT NULL,
	`deleted_at` text,
	PRIMARY KEY(`business_id`, `product_id`),
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `business_product_evidence_url` (
	`business_id` text NOT NULL,
	`product_id` text NOT NULL,
	`sequence_number` integer NOT NULL,
	`url` text NOT NULL,
	`deleted_at` text,
	PRIMARY KEY(`business_id`, `product_id`, `sequence_number`),
	FOREIGN KEY (`business_id`,`product_id`) REFERENCES `business_product`(`business_id`,`product_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_product_evidence_url_sequence_number_check" CHECK("business_product_evidence_url"."sequence_number" >= 1)
);
--> statement-breakpoint
CREATE TABLE `indirect_product` (
	`product_id` text NOT NULL,
	`indirect_product_category_id` text NOT NULL,
	`capability_summary` text NOT NULL,
	`evidence_url` text NOT NULL,
	`deleted_at` text,
	PRIMARY KEY(`product_id`, `indirect_product_category_id`),
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`indirect_product_category_id`) REFERENCES `indirect_product_category`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `indirect_product_category` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `indirect_product_category_name_unique` ON `indirect_product_category` (`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `indirect_task` (
	`id` text PRIMARY KEY NOT NULL,
	`category` text NOT NULL,
	`name` text NOT NULL,
	`check_content` text NOT NULL,
	`adoption_ease_rank` integer NOT NULL,
	`display_order` integer NOT NULL,
	`deleted_at` text,
	CONSTRAINT "indirect_task_adoption_ease_rank_check" CHECK("indirect_task"."adoption_ease_rank" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `indirect_task_name_unique` ON `indirect_task` (`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `indirect_task_adoption_ease_rank_unique` ON `indirect_task` (`adoption_ease_rank`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `industry` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `industry_code_unique` ON `industry` (`code`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `industry_name_unique` ON `industry` (`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `process` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`stage_id` text NOT NULL,
	`name` text NOT NULL,
	`diagnosis_type` text NOT NULL,
	`display_order` integer NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`business_id`) REFERENCES `business`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`stage_id`) REFERENCES `stage`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "process_diagnosis_type_check" CHECK("process"."diagnosis_type" IN ('value_creation', 'labor_saving'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `process_business_name_unique` ON `process` (`business_id`,`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `process_business_display_order_unique` ON `process` (`business_id`,`display_order`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `process_form` (
	`process_id` text NOT NULL,
	`business_form_id` text NOT NULL,
	`deleted_at` text,
	PRIMARY KEY(`process_id`, `business_form_id`),
	FOREIGN KEY (`process_id`) REFERENCES `process`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`business_form_id`) REFERENCES `business_form`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `product` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`reference_url` text NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `product_name_unique` ON `product` (`name`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `stage` (
	`id` text PRIMARY KEY NOT NULL,
	`number` integer NOT NULL,
	`name` text NOT NULL,
	`deleted_at` text,
	CONSTRAINT "stage_number_check" CHECK("stage"."number" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stage_number_unique` ON `stage` (`number`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `stage_name_unique` ON `stage` (`name`) WHERE deleted_at IS NULL;