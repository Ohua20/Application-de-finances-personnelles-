CREATE TYPE "public"."budget_status" AS ENUM('draft', 'active', 'closed');--> statement-breakpoint
CREATE TYPE "public"."recommendation_type" AS ENUM('alerte', 'conseil', 'encouragement');--> statement-breakpoint
CREATE TYPE "public"."settings_theme" AS ENUM('light', 'dark', 'system');--> statement-breakpoint
CREATE TABLE "ai_recommendations" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "ai_recommendations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"budget_id" bigint,
	"type" "recommendation_type" NOT NULL,
	"title" varchar(255) NOT NULL,
	"message" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_notifications" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "app_notifications_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"type" varchar(255) NOT NULL,
	"title" varchar(255) NOT NULL,
	"message" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_otps" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "email_otps_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"email" varchar(255) NOT NULL,
	"otp" varchar(255) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_otps_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_settings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"theme" "settings_theme" DEFAULT 'system' NOT NULL,
	"currency" varchar(20) DEFAULT 'FCFA' NOT NULL,
	"notifications_enabled" boolean DEFAULT true NOT NULL,
	"has_completed_onboarding" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_settings_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "categories" RENAME TO "expense_categories";--> statement-breakpoint
ALTER TABLE "expense_categories" RENAME CONSTRAINT "categories_user_id_user_id_fk" TO "expense_categories_user_id_user_id_fk";--> statement-breakpoint
ALTER INDEX "categories_user_idx" RENAME TO "expense_categories_user_idx";--> statement-breakpoint
ALTER TABLE "expense_categories" ALTER COLUMN "name" SET DATA TYPE varchar(255);--> statement-breakpoint
ALTER TABLE "expense_categories" ALTER COLUMN "icon" SET DATA TYPE varchar(100);--> statement-breakpoint
ALTER TABLE "expense_categories" ALTER COLUMN "color" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "expense_categories" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" RENAME COLUMN "salary" TO "monthly_salary";--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "year" smallint;--> statement-breakpoint
UPDATE "budgets" SET "year" = EXTRACT(YEAR FROM "month")::smallint;--> statement-breakpoint
ALTER TABLE "budgets" ALTER COLUMN "year" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ALTER COLUMN "month" SET DATA TYPE smallint USING EXTRACT(MONTH FROM "month")::smallint;--> statement-breakpoint
ALTER TABLE "budgets" ALTER COLUMN "monthly_salary" SET DATA TYPE numeric(12, 2) USING "monthly_salary"::numeric(12, 2);--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "status" "budget_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ALTER COLUMN "ai_advice" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "budget_items" ALTER COLUMN "amount" SET DATA TYPE numeric(12, 2) USING "amount"::numeric(12, 2);--> statement-breakpoint
ALTER TABLE "budget_items" ALTER COLUMN "label" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "name" SET DATA TYPE varchar(100);--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "target_amount" SET DATA TYPE numeric(15, 2) USING "target_amount"::numeric(15, 2);--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "duration_months" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "period_type" SET DEFAULT 'monthly';--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "total_periods" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
UPDATE "projects" p SET "total_periods" = GREATEST(1, (SELECT COUNT(*) FROM "project_checkins" c WHERE c."project_id" = p."id")) WHERE EXISTS (SELECT 1 FROM "project_checkins" c WHERE c."project_id" = p."id");--> statement-breakpoint
ALTER TABLE "project_checkins" ALTER COLUMN "period_index" SET DATA TYPE smallint;--> statement-breakpoint
ALTER TABLE "project_checkins" ALTER COLUMN "period_label" SET DATA TYPE varchar(50);--> statement-breakpoint
ALTER TABLE "project_checkins" ADD COLUMN "due_date" date;--> statement-breakpoint
ALTER TABLE "budget_items" DROP CONSTRAINT "budget_items_category_id_categories_id_fk";--> statement-breakpoint
DROP INDEX "budgets_user_month_uq";--> statement-breakpoint
DROP INDEX "projects_user_idx";--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_category_id_expense_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."expense_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_recommendations" ADD CONSTRAINT "ai_recommendations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_recommendations" ADD CONSTRAINT "ai_recommendations_budget_id_budgets_id_fk" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_notifications" ADD CONSTRAINT "app_notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_recommendations_user_idx" ON "ai_recommendations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "app_notifications_user_idx" ON "app_notifications" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "budget_items_budget_category_uq" ON "budget_items" USING btree ("budget_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "budgets_user_month_year_uq" ON "budgets" USING btree ("user_id","month","year");--> statement-breakpoint
CREATE INDEX "projects_user_status_idx" ON "projects" USING btree ("user_id","status");--> statement-breakpoint
INSERT INTO "expense_categories" ("name", "icon", "is_active") VALUES
	('Transport', 'car-outline', true),
	('Nourriture', 'restaurant-outline', true),
	('Loyer', 'home-outline', true),
	('Factures', 'receipt-outline', true),
	('Loisirs', 'game-controller-outline', true),
	('Dépenses personnelles', 'person-outline', true);--> statement-breakpoint
