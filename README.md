# Theobroma bakery clone

## Admin access setup

The application uses a database role rather than a hard-coded email. Run [`server/database/admin-catalog.sql`](server/database/admin-catalog.sql) once in MySQL, then change the final `UPDATE` statement to the email address of the account that should be an administrator.

The existing product markup and data are unchanged. Administrators see **Edit** and **Delete** controls on the product page after they log in. Because products stay static in HTML, those edits apply only to the open browser page; refreshing restores the original product catalog.

## Admin-added products

To save products created with **Add Product**, run [`server/database/products.sql`](server/database/products.sql) once. It safely adds the required columns to the existing `products` table and preserves all existing records and static cards in `pages/product.html`.
