-- Not required when using the current backend: it adds these columns safely.
-- For older MySQL versions, run each statement individually only if that column
-- does not already appear in `DESCRIBE products`.
ALTER TABLE products ADD COLUMN name VARCHAR(120) NULL;
ALTER TABLE products ADD COLUMN price DECIMAL(10, 2) NULL;
ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NULL;
