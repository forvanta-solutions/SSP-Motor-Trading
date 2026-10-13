ALTER TABLE "vehicles" ADD COLUMN "version" integer DEFAULT 1 NOT NULL CONSTRAINT "vehicles_version_positive" CHECK (typeof("version") = 'integer' AND "version" >= 1);
