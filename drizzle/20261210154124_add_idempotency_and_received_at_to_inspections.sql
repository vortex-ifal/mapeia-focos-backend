ALTER TABLE "inspections" ADD COLUMN "client_request_id" uuid;--> statement-breakpoint
ALTER TABLE "inspections" ADD COLUMN "received_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "inspections_occurrence_agent_client_request_uidx" ON "inspections" USING btree ("occurrence_id","agent_id","client_request_id");