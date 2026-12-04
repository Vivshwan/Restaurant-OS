-- The initial migration already creates this index on new databases.
CREATE UNIQUE INDEX IF NOT EXISTS "Feedback_orderId_key" ON "Feedback"("orderId");
