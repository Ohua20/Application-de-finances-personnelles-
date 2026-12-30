CREATE TABLE "security_rate_limits" (
  "key" text PRIMARY KEY NOT NULL,
  "hits" smallint NOT NULL,
  "expires_at" timestamp with time zone NOT NULL
);--> statement-breakpoint
CREATE INDEX "security_rate_limits_expiry_idx" ON "security_rate_limits" USING btree ("expires_at");
