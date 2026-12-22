-- AlterTable
ALTER TABLE "users" ADD COLUMN "avatar_from_google" BOOLEAN NOT NULL DEFAULT false;

-- Pictures that an earlier Google sign-in left as a link; the next one replaces them with a copy.
UPDATE "users" SET "avatar_from_google" = true WHERE "avatar_url" LIKE 'https://%.googleusercontent.com/%';
