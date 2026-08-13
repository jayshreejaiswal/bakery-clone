document.addEventListener("DOMContentLoaded", async () => {
    let user;

    try {
        user = JSON.parse(localStorage.getItem("user"));
    } catch {
        return;
    }

    if (!user?.id) return;

    try {
        const roleResponse = await fetch(`http://localhost:3000/users/${user.id}/role`);
        const roleData = await roleResponse.json();
        if (!roleResponse.ok || roleData.role !== "admin") return;

        const response = await fetch(`http://localhost:3000/admin/carts/${user.id}`);
        const cartItems = await response.json();
        if (!response.ok) throw new Error(cartItems.message);

        const section = document.getElementById("admin-carts");
        const container = document.getElementById("admin-cart-items");
        section.hidden = false;

        if (!cartItems.length) {
            container.textContent = "No products have been added to customer carts yet.";
            return;
        }

        cartItems.forEach((item) => {
            const row = document.createElement("div");
            row.className = "admin-cart-row";
            row.textContent = `${item.customer_name} (${item.customer_email}) — ${item.product_name} × ${item.quantity} — ₹${item.price}`;
            container.append(row);
        });
    } catch (error) {
        console.error("Unable to load customer carts", error);
    }
});
