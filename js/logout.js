document.addEventListener("DOMContentLoaded", () => {

    const logoutBtn = document.getElementById("logoutBtn");

    if (!logoutBtn) {
        return;
    }

    const user = localStorage.getItem("user");

    // Hide logout button if user is not logged in
    if (!user) {
        logoutBtn.parentElement.style.display = "none";
        return;
    }

    logoutBtn.addEventListener("click", (event) => {

        event.preventDefault();

        localStorage.removeItem("user");

        alert("You have been logged out.");

        // Go to home page
        window.location.href =
            window.location.pathname.includes("/pages/")
                ? "../index.html"
                : "index.html";
    });

});
