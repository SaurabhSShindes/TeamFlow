/* =========================================
   TEAMFLOW - DARK / LIGHT MODE
========================================= */

(function () {

    const THEME_KEY = "teamflow_theme";

    // Apply saved theme. Light is default.
    function applyTheme(theme) {

        const selectedTheme = theme === "dark" ? "dark" : "light";

        document.documentElement.setAttribute("data-theme", selectedTheme);

        localStorage.setItem(THEME_KEY, selectedTheme);

        updateToggleButton(selectedTheme);
    }

    // Update toggle icon and accessibility text.
    function updateToggleButton(theme) {

        const button = document.getElementById("themeToggle");

        if (!button) return;

        if (theme === "dark") {
            button.innerHTML = '<i class="bi bi-sun-fill"></i>';
            button.title = "Switch to Light Mode";
            button.setAttribute("aria-label", "Switch to Light Mode");
        } else {
            button.innerHTML = '<i class="bi bi-moon-stars-fill"></i>';
            button.title = "Switch to Dark Mode";
            button.setAttribute("aria-label", "Switch to Dark Mode");
        }
    }

    // Apply theme immediately to avoid page flashing.
    const savedTheme = localStorage.getItem(THEME_KEY) || "light";

    document.documentElement.setAttribute(
        "data-theme",
        savedTheme === "dark" ? "dark" : "light"
    );

    // Create floating theme button.
    function createThemeButton() {

        if (document.getElementById("themeToggle")) return;

        const button = document.createElement("button");

        button.type = "button";
        button.id = "themeToggle";
        button.className = "theme-toggle";

        button.style.position = "fixed";
        button.style.right = "24px";
        button.style.bottom = "24px";
        button.style.zIndex = "2000";

        document.body.appendChild(button);

        updateToggleButton(savedTheme);

        button.addEventListener("click", function () {

            const currentTheme =
                document.documentElement.getAttribute("data-theme");

            const newTheme = currentTheme === "dark" ? "light" : "dark";

            applyTheme(newTheme);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", createThemeButton);
    } else {
        createThemeButton();
    }

})();
