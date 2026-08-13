const ADMIN_API_URL = "http://localhost:3000";

document.addEventListener("DOMContentLoaded", async () => {
    let user;
    try {
        user = JSON.parse(localStorage.getItem("user"));
    } catch {
        return;
    }
    if (!user?.id) return;

    try {
        const response = await fetch(`${ADMIN_API_URL}/users/${user.id}/role`);
        const data = await response.json();
        if (!response.ok || data.role !== "admin") return;
        user.role = "admin";
        localStorage.setItem("user", JSON.stringify(user));
        document.body.classList.add("is-admin");
    } catch (error) {
        console.error("Unable to check admin role:", error);
        return;
    }

    const grid = document.querySelector(".products-grid");
    const panel = document.getElementById("admin-product-panel");
    const form = document.getElementById("product-form");
    const title = document.getElementById("product-form-title");
    const nameInput = document.getElementById("product-name");
    const priceInput = document.getElementById("product-price");
    const imageInput = document.getElementById("product-image");
    const addButton = document.getElementById("add-product-btn");
    const cancelButton = document.getElementById("cancel-product-form");
    if (!grid || !panel || !form || !title || !nameInput || !priceInput || !imageInput || !addButton || !cancelButton) return;

    let editingCard = null;
    panel.hidden = false;

    function addActions(card) {
        if (card.querySelector(".admin-product-actions")) return;
        const actions = document.createElement("div");
        actions.className = "admin-product-actions";
        actions.innerHTML = '<button type="button" class="edit-product-btn">Edit</button><button type="button" class="delete-product-btn">Delete</button>';
        actions.querySelector(".edit-product-btn").addEventListener("click", () => startEdit(card));
        actions.querySelector(".delete-product-btn").addEventListener("click", () => deleteProduct(card));
        card.append(actions);
    }

    function addActionsToAll() {
        grid.querySelectorAll(".product-card").forEach(addActions);
    }

    function startEdit(card) {
        editingCard = card;
        title.textContent = "Edit Product";
        nameInput.value = card.querySelector("h3").textContent.trim();
        priceInput.value = card.querySelector(".price").textContent.replace("₹", "").trim();
        imageInput.value = card.querySelector("img").getAttribute("src") || "";
        form.hidden = false;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    function applyProduct(card, product) {
        const name = product.name;
        const price = Number(product.price);
        card.dataset.productId = product.product_id;
        if (product.static_key) card.dataset.staticKey = product.static_key;
        card.dataset.name = name;
        card.querySelector("h3").textContent = name;
        card.querySelector(".price").textContent = `₹${price}`;
        const image = card.querySelector("img");
        image.src = product.image_url;
        image.alt = name;
        const cartButton = card.querySelector(".add-to-cart-btn");
        cartButton.dataset.name = name;
        cartButton.dataset.price = String(price);
    }

    async function deleteProduct(card) {
        const isStatic = Boolean(card.dataset.staticKey);
        if (!card.dataset.productId) {
            alert("Static products remain available as part of the catalog.");
            return;
        }
        if (!confirm(`Remove “${card.querySelector("h3").textContent.trim()}”?`)) return;

        try {
            const response = await fetch(`${ADMIN_API_URL}/products/${card.dataset.productId}/${user.id}`, { method: "DELETE" });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to delete product");
            if (isStatic) {
                window.location.reload();
            } else {
                card.remove();
            }
        } catch (error) {
            alert(error.message || "Unable to delete product");
        }
    }

    addButton.addEventListener("click", () => {
        editingCard = null;
        title.textContent = "Add Product";
        form.reset();
        form.hidden = false;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    cancelButton.addEventListener("click", () => {
        editingCard = null;
        form.hidden = true;
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const name = nameInput.value.trim();
        const price = priceInput.value;
        const image_url = imageInput.value.trim();
        if (!name || price === "" || Number(price) < 0 || !image_url) {
            alert("Name, a valid price, and an image URL are required.");
            return;
        }
        const body = { admin_id: user.id, name, price, image_url };
        const isStatic = editingCard && Boolean(editingCard.dataset.staticKey);
        const url = !editingCard ? `${ADMIN_API_URL}/products` : isStatic && !editingCard.dataset.productId ? `${ADMIN_API_URL}/products/static` : `${ADMIN_API_URL}/products/${editingCard.dataset.productId}`;
        if (isStatic && !editingCard.dataset.productId) body.original_name = editingCard.dataset.staticKey;
        const method = editingCard ? "PUT" : "POST";

        try {
            const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            const product = await response.json();
            if (!response.ok) throw new Error(product.message || "Unable to save product");
            if (editingCard) {
                applyProduct(editingCard, product);
            } else {
                const card = document.createElement("div");
                card.className = "product-card admin-added-product";
                card.dataset.productId = product.product_id;
                card.dataset.name = product.name;
                card.innerHTML = `<img src="${product.image_url}" alt=""><h3></h3><div class="product-footer"><p class="price"></p><div class="cart-container"><button class="add-to-cart-btn">🛒 Add to Cart</button><div class="quantity-controls"><button class="minus-btn">−</button><span class="quantity">1</span><button class="plus-btn">+</button></div></div></div>`;
                applyProduct(card, product);
                grid.append(card);
                addActions(card);
                document.dispatchEvent(new CustomEvent("product:added", { detail: card }));
            }
            form.hidden = true;
            editingCard = null;
        } catch (error) {
            alert(error.message || "Unable to save product");
        }
    });

    addActionsToAll();
    document.addEventListener("products:loaded", addActionsToAll);
    document.addEventListener("product:added", (event) => addActions(event.detail));
});
