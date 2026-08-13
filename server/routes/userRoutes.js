const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");

const db = require("../config/db");


// ============================================================
// SIGNUP API
// ============================================================

router.post("/signup", async (req, res) => {

    const { name, email, phone, password } = req.body;

    try {

        db.query(
            "SELECT * FROM users WHERE email = ?",
            [email],
            async (err, results) => {

                if (err) {

                    console.log(err);

                    return res.status(500).json({
                        message: "Database Error"
                    });

                }

                if (results.length > 0) {

                    return res.status(400).json({
                        message: "Email already exists. Please login."
                    });

                }

                const hashedPassword =
                    await bcrypt.hash(password, 10);

                db.query(
                    "INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)",
                    [
                        name,
                        email,
                        phone,
                        hashedPassword
                    ],
                    (err, result) => {

                        if (err) {

                            console.log(err);

                            return res.status(500).json({
                                message: "Signup Failed"
                            });

                        }

                        return res.status(201).json({
                            message: "Signup Successful"
                        });

                    }
                );

            }
        );

    } catch (error) {

        console.log(error);

        res.status(500).json({
            message: "Something went wrong"
        });

    }

});


// ============================================================
// LOGIN API
// ============================================================

router.post("/login", (req, res) => {

    const { email, password } = req.body;

    db.query(
        "SELECT * FROM users WHERE email = ?",
        [email],
        async (err, results) => {

            if (err) {

                return res.status(500).json({
                    message: "Database Error"
                });

            }

            if (results.length === 0) {

                return res.status(401).json({
                    message: "Invalid Email or Password"
                });

            }

            const user = results[0];

            const isMatch =
                await bcrypt.compare(
                    password,
                    user.password
                );

            if (!isMatch) {

                return res.status(401).json({
                    message: "Invalid Email or Password"
                });

            }

            return res.status(200).json({

                message: "Login Successful",

                user: {

                    id: user.user_id,

                    name: user.name,

                    email: user.email,

                    role: user.role

                }

            });

        }
    );

});


// ============================================================
// GET USER ROLE
// ============================================================

router.get("/users/:userId/role", (req, res) => {

    db.query(
        "SELECT role FROM users WHERE user_id = ?",
        [req.params.userId],
        (err, results) => {

            if (err) {

                return res.status(500).json({
                    message: "Database Error"
                });

            }

            if (results.length === 0) {

                return res.status(404).json({
                    message: "User not found"
                });

            }

            return res.json({
                role: results[0].role
            });

        }
    );

});


// ============================================================
// ADMIN CHECK
// ============================================================
//
// IMPORTANT:
// This keeps the existing admin logic.
//
// It checks the admin_id supplied by the frontend against
// the users table.
//
// Only users whose role is exactly "admin" are allowed.
//

function requireAdminId(req, res, next) {

    const adminId =
        (req.body && req.body.admin_id) ||
        req.params.adminId;

    if (!adminId) {

        return res.status(403).json({
            message: "Admin access is required"
        });

    }

    db.query(
        "SELECT role FROM users WHERE user_id = ?",
        [adminId],
        (err, users) => {

            if (err) {

                console.log("Admin check error:", err);

                return res.status(500).json({
                    message: "Database Error"
                });

            }

            if (
                !users.length ||
                users[0].role !== "admin"
            ) {

                return res.status(403).json({
                    message: "Admin access is required"
                });

            }

            next();

        }
    );

}


// ============================================================
// PRODUCT VALIDATION
// ============================================================

function validProduct(product) {

    return (
        typeof product.name === "string" &&
        product.name.trim() &&
        Number.isFinite(Number(product.price)) &&
        Number(product.price) >= 0 &&
        typeof product.image_url === "string" &&
        product.image_url.trim()
    );

}


// ============================================================
// GET ALL PRODUCTS
// ============================================================
//
// PUBLIC.
//
// Customers can use this.
//
// Admin can also use this.
//
// Static HTML products are NOT deleted or replaced here.
//
// The database only contains:
// 1. products added by admin
// 2. static products that have been modified by admin
//

router.get("/products", (req, res) => {

    const sql = `
        SELECT
            product_id,
            product_name,
            price,
            COALESCE(image_url, image) AS image_url,
            name,
            category
        FROM products
        WHERE
            product_name IS NOT NULL
            OR name IS NOT NULL
        ORDER BY product_id ASC
    `;

    db.query(
        sql,
        (err, products) => {

            if (err) {

                console.error(
                    "Load products error:",
                    err
                );

                return res.status(500).json({
                    message: "Unable to load products"
                });

            }

            /*
             * Normalize the result.
             *
             * Your existing products table has both
             * product_name and name columns.
             *
             * Some existing rows may use one or the other.
             */

            const normalizedProducts =
                products.map((product) => {

                    const productName =
                        product.name ||
                        product.product_name;

                    const staticKey =
                        typeof product.category === "string" &&
                        product.category.startsWith("__static__:")
                            ? product.category.slice("__static__:".length)
                            : null;

                    return {

                        product_id:
                            product.product_id,

                        name:
                            productName,

                        price:
                            Number(product.price),

                        image_url:
                            product.image_url,

                        static_key:
                            staticKey

                    };

                });

            return res.json(normalizedProducts);

        }
    );

});


// ============================================================
// ADD PRODUCT
// ============================================================
//
// Used for genuinely NEW products.
//
// Static products are handled separately below.
//

router.post(
    "/products",
    requireAdminId,
    (req, res) => {

        const {
            name,
            price,
            image_url
        } = req.body;

        if (
            !validProduct({
                name,
                price,
                image_url
            })
        ) {

            return res.status(400).json({
                message: "Name, price, and image are required"
            });

        }

        const sql = `
            INSERT INTO products
            (
                product_name,
                name,
                price,
                image_url
            )
            VALUES (?, ?, ?, ?)
        `;

        db.query(
            sql,
            [
                name.trim(),
                name.trim(),
                Number(price),
                image_url.trim()
            ],
            (err, result) => {

                if (err) {

                    console.error(
                        "Add product error:",
                        err
                    );

                    return res.status(500).json({
                        message:
                            `Unable to add product: ${err.code}`
                    });

                }

                return res.status(201).json({

                    product_id:
                        result.insertId,

                    name:
                        name.trim(),

                    price:
                        Number(price),

                    image_url:
                        image_url.trim()

                });

            }
        );

    }
);


// ============================================================
// UPDATE PRODUCT BY PRODUCT ID
// ============================================================
//
// Keeps your existing update API.
//
// Used for products that already exist in DB.
//

router.put(
    "/products/:productId",
    requireAdminId,
    (req, res) => {

        const {
            name,
            price,
            image_url
        } = req.body;

        if (
            !validProduct({
                name,
                price,
                image_url
            })
        ) {

            return res.status(400).json({
                message: "Name, price, and image are required"
            });

        }

        const sql = `
            UPDATE products
            SET
                product_name = ?,
                name = ?,
                price = ?,
                image_url = ?
            WHERE product_id = ?
        `;

        db.query(
            sql,
            [
                name.trim(),
                name.trim(),
                Number(price),
                image_url.trim(),
                req.params.productId
            ],
            (err, result) => {

                if (err) {

                    console.error(
                        "Update product error:",
                        err
                    );

                    return res.status(500).json({
                        message:
                            `Unable to update product: ${err.code}`
                    });

                }

                if (!result.affectedRows) {

                    return res.status(404).json({
                        message: "Product not found"
                    });

                }

                return res.json({

                    message:
                        "Product updated",

                    product_id:
                        Number(req.params.productId),

                    name:
                        name.trim(),

                    price:
                        Number(price),

                    image_url:
                        image_url.trim()

                });

            }
        );

    }
);


// ============================================================
// UPDATE STATIC PRODUCT
// ============================================================
//
// THIS IS THE IMPORTANT NEW ROUTE.
//
// Your original products are static HTML.
//
// When admin edits one of those cards, there is no
// product_id because it didn't originally come from DB.
//
// This route finds the product by its ORIGINAL name.
//
// If it exists in DB:
//      update it.
//
// If it does not exist in DB:
//      create a DB record.
//
// Therefore the original HTML product is preserved.
//

router.put(
    "/products/static",
    requireAdminId,
    (req, res) => {

        const {
            original_name,
            name,
            price,
            image_url
        } = req.body;

        if (
            typeof original_name !== "string" ||
            !original_name.trim()
        ) {

            return res.status(400).json({
                message: "Original product name is required"
            });

        }

        if (
            !validProduct({
                name,
                price,
                image_url
            })
        ) {

            return res.status(400).json({
                message: "Name, price, and image are required"
            });

        }

        const originalName =
            original_name.trim();

        const newName =
            name.trim();

        const numericPrice =
            Number(price);

        const image =
            image_url.trim();

        const staticCategory =
            `__static__:${originalName}`;


        // ----------------------------------------------------
        // First check whether this static product was already
        // saved in the database.
        // ----------------------------------------------------

        const findSql = `
            SELECT product_id
            FROM products
            WHERE
                category = ?
                OR (
                    category IS NULL
                    AND (product_name = ? OR name = ?)
                )
            LIMIT 1
        `;

        db.query(
            findSql,
            [
                staticCategory,
                originalName,
                originalName
            ],
            (findError, rows) => {

                if (findError) {

                    console.error(
                        "Find static product error:",
                        findError
                    );

                    return res.status(500).json({
                        message: "Database Error"
                    });

                }


                // ------------------------------------------------
                // EXISTING DB PRODUCT
                // ------------------------------------------------

                if (rows.length > 0) {

                    const productId =
                        rows[0].product_id;

                    const updateSql = `
                        UPDATE products
                        SET
                            product_name = ?,
                            name = ?,
                            price = ?,
                            image_url = ?,
                            category = ?
                        WHERE product_id = ?
                    `;

                    db.query(
                        updateSql,
                        [
                            newName,
                            newName,
                            numericPrice,
                            image,
                            staticCategory,
                            productId
                        ],
                        (updateError) => {

                            if (updateError) {

                                console.error(
                                    "Update static product error:",
                                    updateError
                                );

                                return res.status(500).json({
                                    message:
                                        "Unable to update product"
                                });

                            }

                            return res.json({

                                message:
                                    "Static product updated",

                                product_id:
                                    productId,

                                name:
                                    newName,

                                price:
                                    numericPrice,

                                image_url:
                                    image,

                                static_key:
                                    originalName

                            });

                        }
                    );

                    return;

                }


                // ------------------------------------------------
                // PRODUCT DOES NOT EXIST IN DB YET
                //
                // Create it.
                // ------------------------------------------------

                const insertSql = `
                    INSERT INTO products
                    (
                        product_name,
                        name,
                        price,
                        image_url,
                        category
                    )
                    VALUES (?, ?, ?, ?, ?)
                `;

                db.query(
                    insertSql,
                    [
                        newName,
                        newName,
                        numericPrice,
                        image,
                        staticCategory
                    ],
                    (insertError, result) => {

                        if (insertError) {

                            console.error(
                                "Save static product error:",
                                insertError
                            );

                            return res.status(500).json({
                                message:
                                    `Unable to save product: ${insertError.code}`
                            });

                        }

                        return res.status(201).json({

                            message:
                                "Static product saved",

                            product_id:
                                result.insertId,

                            name:
                                newName,

                            price:
                                numericPrice,

                            image_url:
                                image,

                            static_key:
                                originalName

                        });

                    }
                );

            }
        );

    }
);


// ============================================================
// DELETE PRODUCT
// ============================================================
//
// Only admin can delete.
//
// Static HTML cards are not deleted from product.html.
// Only their DB override is deleted.
//

router.delete(
    "/products/:productId/:adminId",
    requireAdminId,
    (req, res) => {

        db.query(
            "DELETE FROM products WHERE product_id = ?",
            [req.params.productId],
            (err, result) => {

                if (err) {

                    console.error(
                        "Delete product error:",
                        err
                    );

                    return res.status(500).json({
                        message: "Unable to delete product"
                    });

                }

                if (!result.affectedRows) {

                    return res.status(404).json({
                        message: "Product not found"
                    });

                }

                return res.json({
                    message: "Product deleted"
                });

            }
        );

    }
);


// ============================================================
// ADD TO CART API
// ============================================================
//
// Normal users can add products to THEIR OWN cart.
//

router.post("/cart/add", (req, res) => {

    const {
        user_id,
        product_name,
        price
    } = req.body;

    console.log("POST /cart/add called");
    console.log(req.body);

    if (!user_id || !product_name) {

        return res.status(400).json({
            message: "User and product are required"
        });

    }

    const checkSql = `
        SELECT *
        FROM cart
        WHERE user_id = ?
        AND product_name = ?
    `;

    db.query(
        checkSql,
        [
            user_id,
            product_name
        ],
        (err, results) => {

            if (err) {

                console.log(err);

                return res.status(500).json({
                    message: "Database Error"
                });

            }

            if (results.length > 0) {

                const updateSql = `
                    UPDATE cart
                    SET quantity = quantity + 1,
                        price = ?
                    WHERE user_id = ?
                    AND product_name = ?
                `;

                db.query(
                    updateSql,
                    [
                        price,
                        user_id,
                        product_name
                    ],
                    (err) => {

                        if (err) {

                            console.log(err);

                            return res.status(500).json({
                                message:
                                    "Unable to update cart"
                            });

                        }

                        return res.json({
                            message: "Cart updated"
                        });

                    }
                );

            }

            else {

                const insertSql = `
                    INSERT INTO cart
                    (
                        user_id,
                        product_name,
                        price
                    )
                    VALUES (?, ?, ?)
                `;

                db.query(
                    insertSql,
                    [
                        user_id,
                        product_name,
                        price
                    ],
                    (err) => {

                        if (err) {

                            console.log(err);

                            return res.status(500).json({
                                message:
                                    "Unable to add product"
                            });

                        }

                        return res.json({
                            message:
                                "Product added to cart"
                        });

                    }
                );

            }

        }
    );

});


// ============================================================
// INCREASE CART QUANTITY
// ============================================================

router.put("/cart/increase", (req, res) => {

    const {
        user_id,
        product_name
    } = req.body;

    const sql = `
        UPDATE cart
        SET quantity = quantity + 1
        WHERE user_id = ?
        AND product_name = ?
    `;

    db.query(
        sql,
        [
            user_id,
            product_name
        ],
        (err) => {

            if (err) {

                console.log(err);

                return res.status(500).json({
                    message:
                        "Unable to update quantity"
                });

            }

            return res.json({
                message: "Quantity updated"
            });

        }
    );

});


// ============================================================
// DECREASE CART QUANTITY
// ============================================================

router.put("/cart/decrease", (req, res) => {

    const {
        user_id,
        product_name
    } = req.body;

    const checkSql = `
        SELECT quantity
        FROM cart
        WHERE user_id = ?
        AND product_name = ?
    `;

    db.query(
        checkSql,
        [
            user_id,
            product_name
        ],
        (err, results) => {

            if (err) {

                console.log(err);

                return res.status(500).json({
                    message: "Database Error"
                });

            }

            if (results.length === 0) {

                return res.status(404).json({
                    message:
                        "Product not found in cart"
                });

            }

            const currentQuantity =
                results[0].quantity;

            if (currentQuantity > 1) {

                const updateSql = `
                    UPDATE cart
                    SET quantity = quantity - 1
                    WHERE user_id = ?
                    AND product_name = ?
                `;

                db.query(
                    updateSql,
                    [
                        user_id,
                        product_name
                    ],
                    (err) => {

                        if (err) {

                            console.log(err);

                            return res.status(500).json({
                                message:
                                    "Unable to decrease quantity"
                            });

                        }

                        return res.json({
                            message:
                                "Quantity decreased"
                        });

                    }
                );

            }

            else {

                const deleteSql = `
                    DELETE FROM cart
                    WHERE user_id = ?
                    AND product_name = ?
                `;

                db.query(
                    deleteSql,
                    [
                        user_id,
                        product_name
                    ],
                    (err) => {

                        if (err) {

                            console.log(err);

                            return res.status(500).json({
                                message:
                                    "Unable to remove product"
                            });

                        }

                        return res.json({
                            message:
                                "Product removed from cart"
                        });

                    }
                );

            }

        }
    );

});


// ============================================================
// GET USER CART
// ============================================================
//
// IMPORTANT:
//
// A customer can ONLY request their own cart.
//
// We compare the requested userId with the logged-in user
// stored in the request header.
//
// This prevents simply changing /cart/5 to /cart/6.
//
// Admin can still view all carts through the separate
// /admin/carts/:adminId endpoint below.
//

router.get("/cart/:userId", (req, res) => {

    const userId =
        String(req.params.userId);

    const requestedUserId =
        String(req.headers["x-user-id"] || "");

    if (!requestedUserId) {

        return res.status(401).json({
            message: "Login required"
        });

    }

    if (requestedUserId !== userId) {

        return res.status(403).json({
            message:
                "You can only view your own cart"
        });

    }

    const sql = `
        SELECT
            product_name,
            quantity,
            price
        FROM cart
        WHERE user_id = ?
    `;

    db.query(
        sql,
        [userId],
        (err, results) => {

            if (err) {

                console.log(err);

                return res.status(500).json({
                    message: "Database Error"
                });

            }

            return res.json(results);

        }
    );

});


// ============================================================
// ADMIN VIEW OF CUSTOMER CARTS
// ============================================================
//
// ONLY ADMIN.
//
// This preserves your existing admin-only purpose.
//
// A normal customer cannot use this endpoint.
//

router.get(
    "/admin/carts/:adminId",
    requireAdminId,
    (req, res) => {

        const sql = `
            SELECT
                users.name AS customer_name,
                users.email AS customer_email,
                cart.product_name,
                cart.quantity,
                cart.price
            FROM cart
            INNER JOIN users
                ON users.user_id = cart.user_id
            ORDER BY
                users.name,
                cart.product_name
        `;

        db.query(
            sql,
            (cartError, results) => {

                if (cartError) {

                    console.log(
                        "Admin cart error:",
                        cartError
                    );

                    return res.status(500).json({
                        message:
                            "Unable to load customer carts"
                    });

                }

                return res.json(results);

            }
        );

    }
);


module.exports = router;
