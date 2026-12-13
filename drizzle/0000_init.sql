CREATE TYPE "public"."beneficiary_category" AS ENUM('child', 'pregnant', 'lactating');--> statement-breakpoint
CREATE TYPE "public"."concern_kind" AS ENUM('worker_reported', 'weight_decrease', 'missing_follow_up', 'inconsistent_record');--> statement-breakpoint
CREATE TYPE "public"."concern_status" AS ENUM('open', 'reviewed', 'closed');--> statement-breakpoint
CREATE TYPE "public"."lang" AS ENUM('en', 'hi', 'ta', 'te');--> statement-breakpoint
CREATE TYPE "public"."priority" AS ENUM('routine', 'soon', 'urgent');--> statement-breakpoint
CREATE TYPE "public"."review_action" AS ENUM('reviewed', 'feedback', 'clarification_requested', 'follow_up_assigned', 'closed');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('pending', 'reviewed', 'clarification_requested', 'changed_after_review');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('worker', 'supervisor', 'admin');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('assigned', 'in_progress', 'completed', 'reviewed', 'reopened', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."task_type" AS ENUM('home_visit', 'follow_up', 'verification', 'record_clarification', 'daily_record');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"centre_id" text,
	"meta" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "beneficiaries" (
	"id" text PRIMARY KEY NOT NULL,
	"display_id" text NOT NULL,
	"centre_id" text NOT NULL,
	"name" text NOT NULL,
	"aliases" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"category" "beneficiary_category" NOT NULL,
	"date_of_birth" date,
	"expected_delivery_date" date,
	"guardian_name" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"client_op_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "beneficiaries_display_id_unique" UNIQUE("display_id"),
	CONSTRAINT "beneficiaries_client_op_id_unique" UNIQUE("client_op_id")
);
--> statement-breakpoint
CREATE TABLE "beneficiary_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"beneficiary_id" text NOT NULL,
	"worker_id" text NOT NULL,
	"assigned_by" text NOT NULL,
	"reason" text,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "blocks" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"district" text NOT NULL,
	"state" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "centres" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"village" text NOT NULL,
	"block_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "centres_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "concern_flags" (
	"id" text PRIMARY KEY NOT NULL,
	"centre_id" text NOT NULL,
	"beneficiary_id" text,
	"record_type" text NOT NULL,
	"record_id" text NOT NULL,
	"record_version" integer NOT NULL,
	"kind" "concern_kind" NOT NULL,
	"detail" jsonb NOT NULL,
	"status" "concern_status" DEFAULT 'open' NOT NULL,
	"superseded_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_records" (
	"id" text PRIMARY KEY NOT NULL,
	"centre_id" text NOT NULL,
	"worker_id" text NOT NULL,
	"record_date" date NOT NULL,
	"attendance" integer NOT NULL,
	"hot_meals" integer NOT NULL,
	"thr_distributed" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"evidence" jsonb,
	"client_op_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "daily_records_client_op_id_unique" UNIQUE("client_op_id")
);
--> statement-breakpoint
CREATE TABLE "home_visits" (
	"id" text PRIMARY KEY NOT NULL,
	"centre_id" text NOT NULL,
	"worker_id" text NOT NULL,
	"beneficiary_id" text NOT NULL,
	"task_id" text,
	"visit_date" date NOT NULL,
	"weight_kg" numeric(5, 2),
	"observations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"version" integer DEFAULT 1 NOT NULL,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"evidence" jsonb,
	"client_op_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "home_visits_client_op_id_unique" UNIQUE("client_op_id")
);
--> statement-breakpoint
CREATE TABLE "memberships" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"centre_id" text NOT NULL,
	"role" "role" NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_events" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"layer" text NOT NULL,
	"ok" boolean NOT NULL,
	"error_kind" text,
	"latency_ms" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "record_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"record_type" text NOT NULL,
	"record_id" text NOT NULL,
	"version" integer NOT NULL,
	"data" jsonb NOT NULL,
	"changed_by" text NOT NULL,
	"reason" text,
	"client_op_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "record_versions_client_op_id_unique" UNIQUE("client_op_id")
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" text PRIMARY KEY NOT NULL,
	"record_type" text NOT NULL,
	"record_id" text NOT NULL,
	"record_version" integer NOT NULL,
	"concern_id" text,
	"supervisor_id" text NOT NULL,
	"worker_id" text NOT NULL,
	"action" "review_action" NOT NULL,
	"feedback" text,
	"follow_up_task_id" text,
	"seen_by_worker_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "sync_ops" (
	"client_op_id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"op_type" text NOT NULL,
	"status" text NOT NULL,
	"result" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"centre_id" text NOT NULL,
	"type" "task_type" NOT NULL,
	"status" "task_status" DEFAULT 'assigned' NOT NULL,
	"priority" "priority" DEFAULT 'routine' NOT NULL,
	"assignee_id" text NOT NULL,
	"created_by" text NOT NULL,
	"beneficiary_id" text,
	"due_date" date NOT NULL,
	"instructions" text,
	"completed_record_type" text,
	"completed_record_id" text,
	"completed_at" timestamp,
	"parent_review_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"response_lang" "lang",
	"quiet_mode" boolean DEFAULT false NOT NULL,
	"noisy_mode" boolean DEFAULT false NOT NULL,
	"hands_free" boolean DEFAULT true NOT NULL,
	"memory_opt_in" boolean DEFAULT false NOT NULL,
	"sim_flags" jsonb,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "role" DEFAULT 'worker' NOT NULL,
	"preferred_lang" "lang" DEFAULT 'hi' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"phone" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beneficiaries" ADD CONSTRAINT "beneficiaries_centre_id_centres_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beneficiaries" ADD CONSTRAINT "beneficiaries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beneficiary_assignments" ADD CONSTRAINT "beneficiary_assignments_beneficiary_id_beneficiaries_id_fk" FOREIGN KEY ("beneficiary_id") REFERENCES "public"."beneficiaries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beneficiary_assignments" ADD CONSTRAINT "beneficiary_assignments_worker_id_users_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beneficiary_assignments" ADD CONSTRAINT "beneficiary_assignments_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "centres" ADD CONSTRAINT "centres_block_id_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."blocks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concern_flags" ADD CONSTRAINT "concern_flags_centre_id_centres_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concern_flags" ADD CONSTRAINT "concern_flags_beneficiary_id_beneficiaries_id_fk" FOREIGN KEY ("beneficiary_id") REFERENCES "public"."beneficiaries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_records" ADD CONSTRAINT "daily_records_centre_id_centres_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_records" ADD CONSTRAINT "daily_records_worker_id_users_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_visits" ADD CONSTRAINT "home_visits_centre_id_centres_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_visits" ADD CONSTRAINT "home_visits_worker_id_users_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_visits" ADD CONSTRAINT "home_visits_beneficiary_id_beneficiaries_id_fk" FOREIGN KEY ("beneficiary_id") REFERENCES "public"."beneficiaries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_visits" ADD CONSTRAINT "home_visits_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_centre_id_centres_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_versions" ADD CONSTRAINT "record_versions_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_concern_id_concern_flags_id_fk" FOREIGN KEY ("concern_id") REFERENCES "public"."concern_flags"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_supervisor_id_users_id_fk" FOREIGN KEY ("supervisor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_worker_id_users_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_ops" ADD CONSTRAINT "sync_ops_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_centre_id_centres_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_beneficiary_id_beneficiaries_id_fk" FOREIGN KEY ("beneficiary_id") REFERENCES "public"."beneficiaries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "beneficiaries_centre_idx" ON "beneficiaries" USING btree ("centre_id");--> statement-breakpoint
CREATE INDEX "assign_beneficiary_idx" ON "beneficiary_assignments" USING btree ("beneficiary_id");--> statement-breakpoint
CREATE INDEX "assign_worker_idx" ON "beneficiary_assignments" USING btree ("worker_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assign_active_uq" ON "beneficiary_assignments" USING btree ("beneficiary_id") WHERE "beneficiary_assignments"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "centres_block_idx" ON "centres" USING btree ("block_id");--> statement-breakpoint
CREATE INDEX "concerns_centre_idx" ON "concern_flags" USING btree ("centre_id","status");--> statement-breakpoint
CREATE INDEX "concerns_record_idx" ON "concern_flags" USING btree ("record_type","record_id");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_centre_date_uq" ON "daily_records" USING btree ("centre_id","record_date");--> statement-breakpoint
CREATE INDEX "daily_worker_idx" ON "daily_records" USING btree ("worker_id");--> statement-breakpoint
CREATE INDEX "visits_beneficiary_idx" ON "home_visits" USING btree ("beneficiary_id","visit_date");--> statement-breakpoint
CREATE INDEX "visits_worker_idx" ON "home_visits" USING btree ("worker_id");--> statement-breakpoint
CREATE INDEX "visits_centre_idx" ON "home_visits" USING btree ("centre_id");--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_user_centre_uq" ON "memberships" USING btree ("user_id","centre_id");--> statement-breakpoint
CREATE INDEX "memberships_centre_idx" ON "memberships" USING btree ("centre_id");--> statement-breakpoint
CREATE INDEX "provider_events_idx" ON "provider_events" USING btree ("provider","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "versions_record_version_uq" ON "record_versions" USING btree ("record_type","record_id","version");--> statement-breakpoint
CREATE INDEX "reviews_record_idx" ON "reviews" USING btree ("record_type","record_id");--> statement-breakpoint
CREATE INDEX "reviews_worker_idx" ON "reviews" USING btree ("worker_id");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "tasks_assignee_idx" ON "tasks" USING btree ("assignee_id","status");--> statement-breakpoint
CREATE INDEX "tasks_centre_idx" ON "tasks" USING btree ("centre_id","due_date");--> statement-breakpoint
CREATE INDEX "verifications_identifier_idx" ON "verifications" USING btree ("identifier");