
document.addEventListener("DOMContentLoaded", () => {

    const topNotificationDot = document.getElementById("topNotificationDot");
    const sidebarNotificationDot = document.getElementById("notificationDot");

    async function loadUnreadNotificationCount() {

        try {
            const response = await fetch("/notifications/unread-count", {
                method: "GET",
                credentials: "same-origin"
            });

            if (!response.ok) {
                throw new Error("Unable to load notification count.");
            }

            const data = await response.json();

            if (!data.success) {
                throw new Error("Notification count request failed.");
            }

            const unreadCount = Number(data.unread_count) || 0;
            const hasUnread = unreadCount > 0;

            if (topNotificationDot) {
                topNotificationDot.style.display = hasUnread ? "block" : "none";
                topNotificationDot.title = `${unreadCount} unread notifications`;
            }

            if (sidebarNotificationDot) {
                sidebarNotificationDot.style.display = hasUnread ? "block" : "none";
                sidebarNotificationDot.title = `${unreadCount} unread notifications`;
            }

        } catch (error) {
            console.error("Notification badge error:", error);
        }
    }

    loadUnreadNotificationCount();

});
