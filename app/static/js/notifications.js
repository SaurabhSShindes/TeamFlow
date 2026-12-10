
document.addEventListener("DOMContentLoaded", () => {

    const notificationList = document.getElementById("notificationList");
    const unreadCountElement = document.getElementById("unreadCount");
    const totalNotificationsElement = document.getElementById("totalNotifications");

    const allCountElement = document.getElementById("allCount");
    const unreadFilterCountElement = document.getElementById("unreadFilterCount");
    const readCountElement = document.getElementById("readCount");

    const markAllReadBtn = document.getElementById("markAllReadBtn");
    const refreshBtn = document.getElementById("refreshBtn");
    const filterButtons = document.querySelectorAll(".filter-btn");
    const messageElement = document.getElementById("notificationMessage");

    let notifications = [];
    let currentFilter = "all";


    // SHOW MESSAGE
    function showMessage(message, type = "success") {

        messageElement.textContent = message;
        messageElement.className = `notification-message ${type}`;

        setTimeout(() => {
            messageElement.textContent = "";
            messageElement.className = "notification-message";
        }, 3500);
    }


    // LOADING STATE
    function showLoading() {

        notificationList.innerHTML = `
            <div class="loading-state">
                <div class="spinner-border text-primary" role="status"></div>
                <p>Loading notifications...</p>
            </div>
        `;
    }


    // ESCAPE HTML
    function escapeHTML(value) {

        const element = document.createElement("div");
        element.textContent = String(value ?? "");

        return element.innerHTML;
    }


    // FORMAT DATE
    function formatDate(dateValue) {

        if (!dateValue) {
            return "Date unavailable";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Date unavailable";
        }

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }


    // UPDATE COUNTS
    function updateCounts() {

        const total = notifications.length;

        const unread = notifications.filter(
            item => Number(item.is_read) === 0
        ).length;

        const read = total - unread;

        unreadCountElement.textContent = unread;
        totalNotificationsElement.textContent =
            `${total} notification${total !== 1 ? "s" : ""}`;

        allCountElement.textContent = total;
        unreadFilterCountElement.textContent = unread;
        readCountElement.textContent = read;

        markAllReadBtn.disabled = unread === 0;
    }


    // GET FILTERED NOTIFICATIONS
    function getFilteredNotifications() {

        if (currentFilter === "unread") {
            return notifications.filter(
                item => Number(item.is_read) === 0
            );
        }

        if (currentFilter === "read") {
            return notifications.filter(
                item => Number(item.is_read) === 1
            );
        }

        return notifications;
    }


    // RENDER NOTIFICATIONS
    function renderNotifications() {

        updateCounts();

        const filteredNotifications = getFilteredNotifications();

        if (filteredNotifications.length === 0) {

            let message = "No notifications available.";

            if (currentFilter === "unread") {
                message = "You are all caught up! No unread notifications.";
            } else if (currentFilter === "read") {
                message = "No read notifications found.";
            }

            notificationList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-bell-slash"></i>
                    <h6 class="mt-3 fw-bold">${message}</h6>
                    <p>New workspace updates will appear here.</p>
                </div>
            `;

            return;
        }

        notificationList.innerHTML = filteredNotifications.map(item => {

            const isRead = Number(item.is_read) === 1;

            const message = escapeHTML(item.message);
            const createdAt = escapeHTML(formatDate(item.created_at));
            const notificationId = Number(item.notification_id);

            return `
                <div class="notification-item ${isRead ? "" : "unread"}">

                    <div class="notification-icon">
                        <i class="bi bi-bell-fill"></i>
                    </div>

                    <div class="notification-details">

                        <h6>Workspace Notification</h6>

                        <p>${message}</p>

                        <span class="notification-time">
                            <i class="bi bi-clock"></i>
                            ${createdAt}
                        </span>

                        <div>
                            <span class="notification-status ${isRead ? "status-read" : "status-unread"}">
                                ${isRead ? "Read" : "Unread"}
                            </span>
                        </div>

                    </div>

                    <div class="notification-actions">

                        ${
                            isRead
                                ? `<button type="button" class="read-btn" disabled>
                                    <i class="bi bi-check2"></i> Read
                                   </button>`
                                : `<button type="button"
                                    class="read-btn"
                                    data-notification-id="${notificationId}">
                                    <i class="bi bi-check2"></i> Mark as read
                                   </button>`
                        }

                    </div>

                </div>
            `;

        }).join("");
    }


    // LOAD NOTIFICATIONS
    async function loadNotifications(showLoader = true) {

        if (showLoader) {
            showLoading();
        }

        try {

            const response = await fetch("/notifications", {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load notifications.");
            }

            notifications = Array.isArray(data.notifications)
                ? data.notifications
                : [];

            renderNotifications();

        } catch (error) {

            console.error("Notification loading error:", error);

            notificationList.innerHTML = `
                <div class="error-state">
                    <i class="bi bi-exclamation-circle"></i>
                    <h6 class="mt-3 fw-bold">Unable to load notifications</h6>
                    <p>Please check your connection and try again.</p>
                </div>
            `;

            showMessage(error.message, "error");
        }
    }


    // MARK ONE NOTIFICATION AS READ
    async function markAsRead(notificationId, button) {

        button.disabled = true;

        try {

            const response = await fetch(
                `/notifications/${notificationId}/read`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Accept": "application/json"
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to update notification.");
            }

            await loadNotifications(false);

            showMessage("Notification marked as read.");

        } catch (error) {

            console.error("Mark as read error:", error);

            button.disabled = false;
            showMessage(error.message, "error");
        }
    }


    // MARK ALL NOTIFICATIONS AS READ
    async function markAllAsRead() {

        markAllReadBtn.disabled = true;

        try {

            const response = await fetch("/notifications/read-all", {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to mark notifications as read.");
            }

            await loadNotifications(false);

            showMessage("All notifications marked as read.");

        } catch (error) {

            console.error("Mark all as read error:", error);

            updateCounts();
            showMessage(error.message, "error");
        }
    }


    // FILTER BUTTONS
    filterButtons.forEach(button => {

        button.addEventListener("click", () => {

            filterButtons.forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");

            currentFilter = button.dataset.filter;

            renderNotifications();
        });
    });


    // MARK AS READ BUTTON EVENT
    notificationList.addEventListener("click", event => {

        const button = event.target.closest("[data-notification-id]");

        if (!button) {
            return;
        }

        const notificationId = Number(button.dataset.notificationId);

        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            showMessage("Invalid notification ID.", "error");
            return;
        }

        markAsRead(notificationId, button);
    });


    // MARK ALL BUTTON
    markAllReadBtn.addEventListener("click", () => {

        if (notifications.some(item => Number(item.is_read) === 0)) {
            markAllAsRead();
        }
    });


    // REFRESH BUTTON
    refreshBtn.addEventListener("click", async () => {

        refreshBtn.disabled = true;

        await loadNotifications();

        refreshBtn.disabled = false;
    });


    // INITIAL LOAD
    loadNotifications();

});
