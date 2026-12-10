ALTER TABLE "occurrences" ADD COLUMN "territory_id" uuid;--> statement-breakpoint
ALTER TABLE "occurrences" ADD CONSTRAINT "occurrences_territory_id_territories_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."territories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "occurrences_territory_id_idx" ON "occurrences" USING btree ("territory_id");