const productCards = document.querySelectorAll(".product-card");

function attachCartControls(card) {
    if (card.dataset.cartControlsAttached) return;
    card.dataset.cartControlsAttached = "true";
    const addButton = card.querySelector(".add-to-cart-btn");
    const plusBtn = card.querySelector(".plus-btn");
    const minusBtn = card.querySelector(".minus-btn");
    const quantityControls = card.querySelector(".quantity-controls");
    const quantityText = card.querySelector(".quantity");

    addButton.addEventListener("click", async () => {
        const user = localStorage.getItem("user");
        if (!user) {
            alert("Please login first.");
            return;
        }
        const loggedInUser = JSON.parse(user);
        try {
            const response = await fetch("http://localhost:3000/cart/add", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ user_id: loggedInUser.id, product_name: addButton.dataset.name, price: addButton.dataset.price })
            });
            const data = await response.json();
            alert(data.message);
            addButton.style.display = "none";
            quantityControls.style.display = "flex";
            quantityText.textContent = "1";
        } catch (error) {
            console.log(error);
            alert("Unable to add product.");
        }
    });

    plusBtn.addEventListener("click", async () => updateQuantity(1));
    minusBtn.addEventListener("click", async () => updateQuantity(-1));

    async function updateQuantity(change) {
        const loggedInUser = JSON.parse(localStorage.getItem("user"));
        try {
            await fetch(`http://localhost:3000/cart/${change > 0 ? "increase" : "decrease"}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ user_id: loggedInUser.id, product_name: addButton.dataset.name })
            });
            const quantity = Number(card.dataset.quantity || 1) + change;
            if (quantity <= 0) {
                card.dataset.quantity = "1";
                quantityControls.style.display = "none";
                addButton.style.display = "block";
            } else {
                card.dataset.quantity = quantity;
                quantityText.textContent = quantity;
            }
        } catch (error) {
            console.log(error);
        }
    }
}

productCards.forEach(attachCartControls);
document.addEventListener("product:added", (event) => attachCartControls(event.detail));
document.addEventListener("product:added", loadCart);

async function loadCart() {
    const user = JSON.parse(localStorage.getItem("user"));
    if (!user) return;
    try {
        const response = await fetch(`http://localhost:3000/cart/${user.id}`, {
            headers: { "X-User-Id": user.id }
        });
        if (!response.ok) throw new Error("Unable to load cart");
        const cartItems = await response.json();
        cartItems.forEach(item => {
            const card = document.querySelector(`.product-card[data-name="${item.product_name}"]`);
            if (!card) return;
            card.dataset.quantity = item.quantity;
            card.querySelector(".add-to-cart-btn").style.display = "none";
            card.querySelector(".quantity-controls").style.display = "flex";
            card.querySelector(".quantity").textContent = item.quantity;
        });
    } catch (error) {
        console.log(error);
    }
}

loadCart();
