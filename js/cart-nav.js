document.addEventListener("DOMContentLoaded", () => {

    const cartContainer = document.getElementById("cart-container");

    if (!cartContainer) {
        return;
    }

    const user = localStorage.getItem("user");

    // If user is not logged in, hide Cart
    if (!user) {
        cartContainer.style.display = "none";
    }

});