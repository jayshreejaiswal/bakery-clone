const db=require("./config/db")
const express = require("express");
const cors = require("cors");
const userRoutes = require("./routes/userRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(userRoutes);

// Test Route
app.get("/", (req, res) => {
    res.send("Theobroma Backend is Running!");
});

// Start Server
const PORT = 3000;

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});