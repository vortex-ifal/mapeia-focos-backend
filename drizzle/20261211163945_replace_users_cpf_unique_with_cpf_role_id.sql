ALTER TABLE "users" DROP CONSTRAINT "users_cpf_unique";--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_cpf_role_id_unique" UNIQUE("cpf","role_id");