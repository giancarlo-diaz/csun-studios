const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    message.textContent = "Logging in...";

    try {
        const response = await fetch(
            "http://localhost:3000/api/login",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            }
        );

        const data = await response.json();

        if (response.ok) {
            message.textContent = "Login successful!";
            // You could redirect the user to the editor here.
        } else {
            message.textContent =
                data.message || "Login failed.";
        }
    } catch (error) {
        message.textContent =
            "Could not connect to the server.";
        console.error("Login request failed:", error);
    }
});