

async function loadCart() {

    const user = JSON.parse(localStorage.getItem("user"));

    if (!user) {

        alert("Please login first.");

        window.location.href = "../index.html";

        return;
    }

    try {

        const response = await fetch(`http://localhost:3000/cart/${user.id}`, {
            headers: { "X-User-Id": user.id }
        });

        const cartItems = await response.json();
        if (!response.ok) {
            throw new Error(cartItems.message || "Unable to load cart");
        }
        if (cartItems.length === 0) {

            document.getElementById("cart-items").innerHTML = `
                <h2>Your cart is empty.</h2>
            `;
        
            document.getElementById("total-price").textContent = "0";
        
            return;
        }
        console.log(cartItems);
        console.log(typeof cartItems[0].price);

        const cartContainer = document.getElementById("cart-items");

cartContainer.innerHTML = "";

let totalPrice = 0;
cartItems.forEach(item => {

    const subtotal = Number(item.price) * Number(item.quantity);

    console.log(subtotal);

    totalPrice += subtotal;

    cartContainer.innerHTML += `

<div class="cart-item">

    <div class="cart-info">

        <h3>${item.product_name}</h3>

        <p><strong>Price:</strong> ₹${item.price}</p>

        <p><strong>Subtotal:</strong> ₹${subtotal}</p>

    </div>

    <div class="cart-actions">

    <div class="quantity-box">

    <button
        class="minus-btn"
        data-name="${item.product_name}">
        −
    </button>

    <span class="quantity">${item.quantity}</span>

    <button
        class="plus-btn"
        data-name="${item.product_name}">
        +
    </button>

</div>

        <button class="remove-btn">Remove</button>

    </div>

</div>

`;

});

console.log(totalPrice);
const plusButtons = document.querySelectorAll(".plus-btn");

plusButtons.forEach(button => {

    button.addEventListener("click", async () => {

        const productName = button.dataset.name;

        await fetch("http://localhost:3000/cart/increase", {

            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                user_id: user.id,
                product_name: productName

            })

        });

        loadCart();

    });

});

const minusButtons = document.querySelectorAll(".minus-btn");

minusButtons.forEach(button => {

    button.addEventListener("click", async () => {

        const productName = button.dataset.name;

        await fetch("http://localhost:3000/cart/decrease", {

            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                user_id: user.id,
                product_name: productName

            })

        });

        loadCart();

    });

});

document.getElementById("total-price").textContent = totalPrice;

// cartItems.forEach(item => {

//     totalPrice += item.price * item.quantity;

//     cartContainer.innerHTML += `

//         <div class="cart-item">

//             <div>

//                 <h3>${item.product_name}</h3>

//                 <p>Price: ₹${item.price}</p>

//                 <p>Quantity: ${item.quantity}</p>

//                 <p>Subtotal: ₹${item.price * item.quantity}</p>

//             </div>

//         </div>

//     `;

// });

document.getElementById("total-price").textContent = totalPrice;

    } catch (error) {

        console.log(error);

    }

}

loadCart();
