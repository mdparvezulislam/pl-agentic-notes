ALTER TABLE "assets" ADD COLUMN "original_name" text;--> statement-breakpoint
ALTER TABLE "connections" ADD COLUMN "account_email" text;--> statement-breakpoint
ALTER TABLE "notebook_shares" ADD COLUMN "accepted_by_user_id" text;--> statement-breakpoint
ALTER TABLE "notebook_shares" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "scheduled_tasks" ADD COLUMN "last_status" text;--> statement-breakpoint
ALTER TABLE "scheduled_tasks" ADD COLUMN "last_error" text;--> statement-breakpoint
ALTER TABLE "notebook_shares" ADD CONSTRAINT "notebook_shares_accepted_by_user_id_users_id_fk" FOREIGN KEY ("accepted_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;