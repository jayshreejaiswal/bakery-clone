const productCards = document.querySelectorAll(".product-card");



productCards.forEach(card => {

    const addButton = card.querySelector(".add-to-cart-btn");
    const plusBtn = card.querySelector(".plus-btn");
    const minusBtn = card.querySelector(".minus-btn");
    const quantityControls = card.querySelector(".quantity-controls");
    const quantityText = card.querySelector(".quantity");

    let quantity = 1;
    addButton.addEventListener("click", async () => {
        console.log("Add button clicked");
        
        const user = localStorage.getItem("user");
    
        if (!user) {
            alert("Please login first.");
            return;
        }
    
        const loggedInUser = JSON.parse(user);
    
        const productName = addButton.dataset.name;
        const price = addButton.dataset.price;
        console.log(productName);
        console.log(price);
        console.log(loggedInUser.id);
    
        try {
    
            const response = await fetch("http://localhost:3000/cart/add", {
    
                method: "POST",
    
                headers: {
                    "Content-Type": "application/json"
                },
    
                body: JSON.stringify({
    
                    user_id: loggedInUser.id,
                    product_name: productName,
                    price: price
    
                })
    
            });
    
            console.log(response);

            const data = await response.json();

            console.log(data);
    
            alert(data.message);
    
            addButton.style.display = "none";
            quantityControls.style.display = "flex";
    
            quantity = 1;
            quantityText.textContent = quantity;
    
        } catch (error) {
    
            console.log(error);
            alert("Unable to add product.");
    
        }
    
    });
    plusBtn.addEventListener("click", async () => {

        const loggedInUser = JSON.parse(localStorage.getItem("user"));
    
        const productName = addButton.dataset.name;
    
        try {
    
            const response = await fetch("http://localhost:3000/cart/increase", {
    
                method: "PUT",
    
                headers: {
                    "Content-Type": "application/json"
                },
    
                body: JSON.stringify({
    
                    user_id: loggedInUser.id,
                    product_name: productName
    
                })
    
            });
    
            const data = await response.json();
    
            console.log(data.message);
    
            let quantity = Number(card.dataset.quantity || 1);

            quantity++;

           card.dataset.quantity = quantity;

           quantityText.textContent = quantity;
    
        } catch (error) {
    
            console.log(error);
    
        }
    
    });
    minusBtn.addEventListener("click", async () => {

        const loggedInUser = JSON.parse(localStorage.getItem("user"));
    
        const productName = addButton.dataset.name;
    
        try {
    
            const response = await fetch("http://localhost:3000/cart/decrease", {
    
                method: "PUT",
    
                headers: {
                    "Content-Type": "application/json"
                },
    
                body: JSON.stringify({
    
                    user_id: loggedInUser.id,
                    product_name: productName
    
                })
    
            });
    
            const data = await response.json();
    
            console.log(data.message);
    
            let quantity = Number(card.dataset.quantity || 1);

quantity--;

if (quantity <= 0) {

    card.dataset.quantity = 1;

    quantityControls.style.display = "none";
    addButton.style.display = "block";

    return;
}

card.dataset.quantity = quantity;

quantityText.textContent = quantity;
    
        } catch (error) {
    
            console.log(error);
    
        }
    
    });

});

async function loadCart() {

    const user = JSON.parse(localStorage.getItem("user"));

    // If user is not logged in, do nothing
    if (!user) return;

    try {

        const response = await fetch(`http://localhost:3000/cart/${user.id}`);

        const cartItems = await response.json();

        cartItems.forEach(item => {

            const card = document.querySelector(
                `.product-card[data-name="${item.product_name}"]`
            );
        
            if (!card) return;
            card.dataset.quantity = item.quantity;
        
            const addButton = card.querySelector(".add-to-cart-btn");
            const quantityControls = card.querySelector(".quantity-controls");
            const quantityText = card.querySelector(".quantity");
        
            addButton.style.display = "none";
            quantityControls.style.display = "flex";
        
            quantityText.textContent = item.quantity;
        
        });

    } catch (error) {

        console.log(error);

    }

}

loadCart();




