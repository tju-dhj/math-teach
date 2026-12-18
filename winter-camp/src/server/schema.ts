export const schema=`CREATE TABLE "bookings" (
	"code" text PRIMARY KEY NOT NULL,
	"key_hash" text NOT NULL,
	"course_id" text NOT NULL,
	"student" text NOT NULL,
	"student_key" text NOT NULL,
	"mobile" text NOT NULL,
	"mobile_tag" text NOT NULL,
	"fee" integer,
	"created" integer NOT NULL,
	"paid" integer,
	"cancelled" integer,
	"seat" integer NOT NULL,
	"revision" integer NOT NULL,
	FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action,
	CONSTRAINT "valid_seat" CHECK("bookings"."seat" BETWEEN 1 AND 12)
);

CREATE UNIQUE INDEX "bookings_key_hash_unique" ON "bookings" ("key_hash");
CREATE UNIQUE INDEX "active_seats" ON "bookings" ("course_id","seat") WHERE "bookings"."cancelled" IS NULL;
CREATE UNIQUE INDEX "duplicate_student" ON "bookings" ("course_id","mobile_tag","student_key") WHERE "bookings"."cancelled" IS NULL;
CREATE INDEX "booking_order" ON "bookings" ("created");
CREATE TABLE "courses" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"grade" text NOT NULL,
	"subject" text NOT NULL,
	"start" text NOT NULL,
	"end" text NOT NULL,
	"lessons" text NOT NULL,
	"intro" text NOT NULL,
	"location" text NOT NULL,
  "poster" text,
	"price" integer,
	"visible" integer NOT NULL,
	"revision" integer NOT NULL
);



CREATE TABLE "studio" (
	"id" integer PRIMARY KEY NOT NULL,
	"mode" text NOT NULL,
	"contact" text NOT NULL,
	"payment" text NOT NULL,
	"revision" integer NOT NULL
);
CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE INDEX session_expiration ON sessions(expires);
CREATE TABLE posters (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL);
`;
