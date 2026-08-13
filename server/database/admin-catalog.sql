-- Run this once against the `theobroma` MySQL database.
-- This changes only user access; the existing static product catalog is unchanged.

ALTER TABLE users
    ADD COLUMN role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer';

-- Promote an existing account after it has signed up. Replace the placeholder email.
UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';

-- Stores only products added by an admin. Existing product.html cards are not moved or changed.
CREATE TABLE products (
    product_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    image_url VARCHAR(500) NOT NULL
);
