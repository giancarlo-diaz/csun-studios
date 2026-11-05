const API_BASE_URL = "http://localhost:8000";

const container = document.querySelector(".container");
const registerBtn = document.querySelector(".register-btn");
const loginBtn = document.querySelector(".login-btn");

const loginForm = document.querySelector(".form-box.login form");
const registerForm = document.querySelector(".form-box.register form");


registerBtn.addEventListener("click", () => {
    container.classList.add("active");
});


loginBtn.addEventListener("click", () => {
    container.classList.remove("active");
});


function showMessage(form, messageText, isError = false) {
    let message = form.querySelector(".form-message");

    if (!message) {
        message = document.createElement("p");
        message.className = "form-message";
        form.appendChild(message);
    }

    message.textContent = messageText;
    message.style.color = isError ? "#ff6b6b" : "#ce0e2d";
};


registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const inputs = registerForm.querySelectorAll("input");
    const email = inputs[0].value.trim();
    const password = inputs[1].value;

    try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                email: email,
                password: password,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Registration failed.");
        }

        showMessage(
            registerForm,
            "Registration successful. You can now log in."
        );

        registerForm.reset();
        container.classList.remove("active");

    } catch (error) {
        showMessage(registerForm, error.message, true);
    }
});


loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const inputs = loginForm.querySelectorAll("input");
    const email = inputs[0].value.trim();
    const password = inputs[1].value;

    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                email: email,
                password: password,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Login failed.");
        }

        sessionStorage.setItem("access_token", data.access_token);

        showMessage(loginForm, "Login successful.");

        setTimeout(() => {
            window.location.href = "index.html";
        }, 500);

    } catch (error) {
        showMessage(loginForm, error.message, true);
    }
});