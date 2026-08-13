const API_URL = "http://localhost:3000";

document.addEventListener("DOMContentLoaded", async () => {
    const grid = document.querySelector(".products-grid");
    if (!grid) return;

    // Preserve each HTML card's original identity. This lets a renamed DB
    // override attach to the same static card after a page refresh.
    grid.querySelectorAll(".product-card:not(.admin-added-product)").forEach((card) => {
        if (!card.dataset.staticKey) card.dataset.staticKey = card.dataset.name || card.querySelector("h3")?.textContent.trim() || "";
    });

    function productName(product) {
        return String(product.name || product.product_name || "").trim();
    }

    function findStaticCard(product) {
        const staticKey = String(product.static_key || "").trim().toLowerCase();
        const name = productName(product).toLowerCase();

        return Array.from(grid.querySelectorAll(".product-card:not(.admin-added-product)")).find((card) => {
            const key = String(card.dataset.staticKey || card.dataset.name || "").trim().toLowerCase();
            return key === staticKey || (!staticKey && key === name);
        });
    }

    function updateCard(card, product) {
        const name = productName(product);
        const price = Number(product.price);
        const imageUrl = product.image_url || "";
        const staticKey = product.static_key || card.dataset.staticKey;

        if (staticKey) card.dataset.staticKey = staticKey;
        card.dataset.productId = product.product_id;
        card.dataset.name = name;
        card.querySelector("h3").textContent = name;
        card.querySelector(".price").textContent = `₹${price}`;
        const image = card.querySelector("img");
        image.src = imageUrl;
        image.alt = name;
        const button = card.querySelector(".add-to-cart-btn");
        button.dataset.name = name;
        button.dataset.price = String(price);
    }

    function createProductCard(product) {
        const name = productName(product);
        const card = document.createElement("div");
        card.className = "product-card admin-added-product";
        card.dataset.productId = product.product_id;
        card.dataset.name = name;

        const image = document.createElement("img");
        image.src = product.image_url || "";
        image.alt = name;
        const title = document.createElement("h3");
        title.textContent = name;
        const footer = document.createElement("div");
        footer.className = "product-footer";
        const price = document.createElement("p");
        price.className = "price";
        price.textContent = `₹${Number(product.price)}`;
        const cartContainer = document.createElement("div");
        cartContainer.className = "cart-container";
        const addButton = document.createElement("button");
        addButton.className = "add-to-cart-btn";
        addButton.dataset.name = name;
        addButton.dataset.price = String(product.price);
        addButton.textContent = "🛒 Add to Cart";
        const quantityControls = document.createElement("div");
        quantityControls.className = "quantity-controls";
        quantityControls.innerHTML = '<button class="minus-btn">−</button><span class="quantity">1</span><button class="plus-btn">+</button>';

        cartContainer.append(addButton, quantityControls);
        footer.append(price, cartContainer);
        card.append(image, title, footer);
        return card;
    }

    try {
        const response = await fetch(`${API_URL}/products`);
        if (!response.ok) throw new Error("Unable to load products");

        const products = await response.json();
        products.forEach((product) => {
            const staticCard = findStaticCard(product);
            if (staticCard) {
                updateCard(staticCard, product);
                return;
            }

            const existing = grid.querySelector(`.admin-added-product[data-product-id="${product.product_id}"]`);
            if (!existing) {
                const card = createProductCard(product);
                grid.append(card);
                document.dispatchEvent(new CustomEvent("product:added", { detail: card }));
            }
        });
    } catch (error) {
        // The static product.html catalog remains usable when the API or DB is unavailable.
        console.error("Unable to sync products:", error);
    } finally {
        document.dispatchEvent(new CustomEvent("products:loaded"));
    }
});
