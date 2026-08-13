document.addEventListener("DOMContentLoaded", () => {

    const loginForm = document.getElementById("loginForm");

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = document.getElementById("loginEmail").value;
        const password = document.getElementById("loginPassword").value;

        try {

            const response = await fetch("http://localhost:3000/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password
                })
            });

            const data = await response.json();

if (response.ok) {

    localStorage.setItem("user", JSON.stringify(data.user));

    alert(data.message);
    window.location.reload();

} else {

    alert(data.message);

}

        } catch (error) {

            console.log(error);

            alert("Something went wrong.");

        }

    });

});
