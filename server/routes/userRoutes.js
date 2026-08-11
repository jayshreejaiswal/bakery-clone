const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");

const db = require("../config/db");

// Signup API
router.post("/signup", async (req, res) => {

    const { name, email, phone, password } = req.body;

    try {

        // Check if email already exists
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

                // Hash password
                const hashedPassword = await bcrypt.hash(password, 10);

                // Save user
                db.query(
                    "INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)",
                    [name, email, phone, hashedPassword],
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

// Login API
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

            const isMatch = await bcrypt.compare(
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
                    email: user.email
                }
            });

        }
    );

});

// Add to Cart API
// Add to Cart API
router.post("/cart/add", (req, res) => {

    const { user_id, product_name, price } = req.body;
    console.log("POST /cart/add called");
    console.log(req.body);

    // Check if product already exists in cart
    const checkSql = `
        SELECT * FROM cart
        WHERE user_id = ? AND product_name = ?
    `;

    db.query(checkSql, [user_id, product_name], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Database Error"
            });
        }

        // Product already exists
        if (results.length > 0) {

            const updateSql = `
                UPDATE cart
                SET quantity = quantity + 1
                WHERE user_id = ? AND product_name = ?
            `;

            db.query(updateSql, [user_id, product_name], (err) => {

                if (err) {
                    console.log(err);
                    return res.status(500).json({
                        message: "Unable to update cart"
                    });
                }

                return res.json({
                    message: "Cart updated"
                });

            });

        }

        // Product not in cart
        else {

            const insertSql = `
                INSERT INTO cart(user_id, product_name, price)
                VALUES(?, ?, ?)
            `;

            db.query(insertSql,
                [user_id, product_name, price],
                (err) => {

                    if (err) {
                        console.log(err);
                        return res.status(500).json({
                            message: "Unable to add product"
                        });
                    }

                    return res.json({
                        message: "Product added to cart"
                    });

                });

        }

    });

});
// increasing quantity
router.put("/cart/increase", (req, res) => {

    const { user_id, product_name } = req.body;

    const sql = `
        UPDATE cart
        SET quantity = quantity + 1
        WHERE user_id = ? AND product_name = ?
    `;

    db.query(sql, [user_id, product_name], (err) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to update quantity"
            });
        }

        return res.json({
            message: "Quantity updated"
        });

    });

});
//decreasing quantity
router.put("/cart/decrease", (req, res) => {

    const { user_id, product_name } = req.body;

    // First check current quantity
    const checkSql = `
        SELECT quantity
        FROM cart
        WHERE user_id = ? AND product_name = ?
    `;

    db.query(checkSql, [user_id, product_name], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Database Error"
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Product not found in cart"
            });
        }

        const currentQuantity = results[0].quantity;

        // If quantity is greater than 1, decrease it
        if (currentQuantity > 1) {

            const updateSql = `
                UPDATE cart
                SET quantity = quantity - 1
                WHERE user_id = ? AND product_name = ?
            `;

            db.query(updateSql, [user_id, product_name], (err) => {

                if (err) {
                    console.log(err);
                    return res.status(500).json({
                        message: "Unable to decrease quantity"
                    });
                }

                return res.json({
                    message: "Quantity decreased"
                });

            });

        }

        // If quantity is 1, remove the product
        else {

            const deleteSql = `
                DELETE FROM cart
                WHERE user_id = ? AND product_name = ?
            `;

            db.query(deleteSql, [user_id, product_name], (err) => {

                if (err) {
                    console.log(err);
                    return res.status(500).json({
                        message: "Unable to remove product"
                    });
                }

                return res.json({
                    message: "Product removed from cart"
                });

            });

        }

    });

});

router.get("/cart/:userId", (req, res) => {

    const userId = req.params.userId;

    const sql = `
        SELECT product_name, quantity,price
        FROM cart
        WHERE user_id = ?
    `;

    db.query(sql, [userId], (err, results) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Database Error"
            });
        }

        return res.json(results);

    });

});



module.exports = router;