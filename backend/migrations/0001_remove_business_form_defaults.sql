-- D1 は外部キーの検査を切れないため、検査を遅らせてビジネスのテーブルを作り直し、最後に遅らせた分を解除する
PRAGMA defer_foreign_keys = on;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
-- SQLite のバージョンによっては、名前の変更で CHECK 制約の表名の修飾が書き換わらないため、列名だけで書く
CREATE TABLE `__new_business` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`business_model_id` text NOT NULL,
	`industry_id` text NOT NULL,
	`has_sales_form` integer NOT NULL,
	`has_contract_form` integer NOT NULL,
	`display_order` integer NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`business_model_id`) REFERENCES `business_model`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`industry_id`) REFERENCES `industry`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_has_sales_form_check" CHECK("has_sales_form" IN (0, 1)),
	CONSTRAINT "business_has_contract_form_check" CHECK("has_contract_form" IN (0, 1))
);
--> statement-breakpoint
INSERT INTO `__new_business`("id", "name", "business_model_id", "industry_id", "has_sales_form", "has_contract_form", "display_order", "deleted_at") SELECT "id", "name", "business_model_id", "industry_id", "has_sales_form", "has_contract_form", "display_order", "deleted_at" FROM `business`;--> statement-breakpoint
DROP TABLE `business`;--> statement-breakpoint
ALTER TABLE `__new_business` RENAME TO `business`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `business_name_unique` ON `business` (`name`) WHERE deleted_at IS NULL;
--> statement-breakpoint
PRAGMA defer_foreign_keys = off;
