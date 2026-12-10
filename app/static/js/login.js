
// =====================================
// TeamFlow - Login JavaScript
// =====================================

// Get HTML Elements
const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");

const loginButton = document.getElementById("loginButton");
const buttonText = document.getElementById("buttonText");
const buttonLoader = document.getElementById("buttonLoader");
const messageBox = document.getElementById("messageBox");

// Show / Hide Password
togglePassword.addEventListener("click", function () {

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        togglePassword.textContent = "Hide";
        togglePassword.setAttribute("aria-label", "Hide password");
    } else {
        passwordInput.type = "password";
        togglePassword.textContent = "Show";
        togglePassword.setAttribute("aria-label", "Show password");
    }

});

// Display Messages
function showMessage(message, type) {
    messageBox.textContent = message;
    messageBox.className = "message-box " + type;
    messageBox.hidden = false;
}

// Hide Messages
function hideMessage() {
    messageBox.textContent = "";
    messageBox.className = "message-box";
    messageBox.hidden = true;
}

// Loading Button
function setLoading(isLoading) {
    loginButton.disabled = isLoading;
    buttonText.hidden = isLoading;
    buttonLoader.hidden = !isLoading;
}

// Login API Integration
loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();
    hideMessage();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        showMessage("Please enter your email and password.", "error");
        return;
    }

    setLoading(true);

    try {

        const response = await fetch("/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            showMessage(
                result.message || "Invalid email or password.",
                "error"
            );
            setLoading(false);
            return;
        }

        showMessage("Login successful! Redirecting...", "success");

        // Redirect to Dashboard HTML page
        window.location.href = "/dashboard-page";

    } catch (error) {

        console.error("Login Error:", error);

        showMessage(
            "Unable to connect to the server. Please try again.",
            "error"
        );

        setLoading(false);
    }

});
