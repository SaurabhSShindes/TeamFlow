
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // ELEMENTS
    // ==========================================

    const userName = document.getElementById("userName");
    const userRole = document.getElementById("userRole");
    const userAvatar = document.getElementById("userAvatar");
    const welcomeMessage = document.getElementById("welcomeMessage");

    const totalProjects = document.getElementById("totalProjects");
    const totalTasks = document.getElementById("totalTasks");
    const pendingTasks = document.getElementById("pendingTasks");
    const inProgressTasks = document.getElementById("inProgressTasks");
    const completedTasks = document.getElementById("completedTasks");
    const totalEmployees = document.getElementById("totalEmployees");

    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");
    const logoutBtn = document.getElementById("logoutBtn");
    const profileLogoutBtn = document.getElementById("profileLogoutBtn");

    // Profile elements
    const profileBtn = document.getElementById("profileBtn");
    const profileDropdown = document.getElementById("profileDropdown");

    const dropdownName = document.getElementById("dropdownName");
    const dropdownRole = document.getElementById("dropdownRole");
    const dropdownAvatar = document.getElementById("dropdownAvatar");
    const profileEmail = document.getElementById("profileEmail");
    const profilePhone = document.getElementById("profilePhone");

    // Calendar elements
    const calendarBtn = document.getElementById("calendarBtn");
    const calendarPopup = document.getElementById("calendarPopup");
    const calendarMonthYear = document.getElementById("calendarMonthYear");
    const calendarDays = document.getElementById("calendarDays");
    const prevMonthBtn = document.getElementById("prevMonthBtn");
    const nextMonthBtn = document.getElementById("nextMonthBtn");
    const todayBtn = document.getElementById("todayBtn");
    const currentDate = document.getElementById("currentDate");

    // Notification elements
    const notificationBtn = document.getElementById("notificationBtn");


    // ==========================================
    // GLOBAL VARIABLES
    // ==========================================

    const today = new Date();

    let selectedDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );

    let displayedMonth = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
    );

    let loggedInUserId = null;


    // ==========================================
    // DATE FORMATTING
    // ==========================================

    function formatDate(date) {

        return date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });

    }


    function displaySelectedDate() {

        if (!currentDate) return;

        currentDate.textContent = formatDate(selectedDate);

    }


    // ==========================================
    // CALENDAR
    // ==========================================

    function renderCalendar() {

        if (!calendarDays || !calendarMonthYear) return;

        calendarMonthYear.textContent =
            displayedMonth.toLocaleDateString("en-IN", {
                month: "long",
                year: "numeric"
            });

        calendarDays.innerHTML = "";

        const year = displayedMonth.getFullYear();
        const month = displayedMonth.getMonth();

        const firstDay = new Date(year, month, 1).getDay();

        const totalDays = new Date(year, month + 1, 0).getDate();

        const previousMonthDays = new Date(year, month, 0).getDate();


        // Previous month dates

        for (let i = firstDay - 1; i >= 0; i--) {

            const day = previousMonthDays - i;

            const button = document.createElement("button");

            button.type = "button";
            button.className = "calendar-day outside-month";
            button.textContent = day;
            button.disabled = true;

            calendarDays.appendChild(button);

        }


        // Current month dates

        for (let day = 1; day <= totalDays; day++) {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "calendar-day";
            button.textContent = day;

            const isToday =
                day === today.getDate() &&
                month === today.getMonth() &&
                year === today.getFullYear();

            const isSelected =
                day === selectedDate.getDate() &&
                month === selectedDate.getMonth() &&
                year === selectedDate.getFullYear();


            if (isToday) {
                button.classList.add("today");
            }

            if (isSelected) {
                button.classList.add("selected");
            }


            button.addEventListener("click", () => {

                selectedDate = new Date(year, month, day);

                displaySelectedDate();

                renderCalendar();

                closeCalendar();

            });

            calendarDays.appendChild(button);

        }


        // Next month dates to complete calendar grid

        const totalCells = calendarDays.children.length;

        const remainingCells = (7 - (totalCells % 7)) % 7;

        for (let day = 1; day <= remainingCells; day++) {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "calendar-day outside-month";
            button.textContent = day;
            button.disabled = true;

            calendarDays.appendChild(button);

        }

    }


    function openCalendar() {

        if (!calendarPopup) return;

        closeProfile();

        displayedMonth = new Date(
            selectedDate.getFullYear(),
            selectedDate.getMonth(),
            1
        );

        renderCalendar();

        calendarPopup.hidden = false;
        calendarBtn.setAttribute("aria-expanded", "true");

    }


    function closeCalendar() {

        if (!calendarPopup) return;

        calendarPopup.hidden = true;

        if (calendarBtn) {
            calendarBtn.setAttribute("aria-expanded", "false");
        }

    }


    if (calendarBtn) {

        calendarBtn.addEventListener("click", () => {

            if (calendarPopup.hidden) {
                openCalendar();
            } else {
                closeCalendar();
            }

        });

    }


    if (prevMonthBtn) {

        prevMonthBtn.addEventListener("click", () => {

            displayedMonth.setMonth(displayedMonth.getMonth() - 1);

            renderCalendar();

        });

    }


    if (nextMonthBtn) {

        nextMonthBtn.addEventListener("click", () => {

            displayedMonth.setMonth(displayedMonth.getMonth() + 1);

            renderCalendar();

        });

    }


    if (todayBtn) {

        todayBtn.addEventListener("click", () => {

            selectedDate = new Date(
                today.getFullYear(),
                today.getMonth(),
                today.getDate()
            );

            displayedMonth = new Date(
                today.getFullYear(),
                today.getMonth(),
                1
            );

            displaySelectedDate();

            renderCalendar();

            closeCalendar();

        });

    }


    // ==========================================
    // PROFILE DROPDOWN
    // ==========================================

    function openProfile() {

        if (!profileDropdown) return;

        closeCalendar();

        profileDropdown.hidden = false;

        profileBtn.setAttribute("aria-expanded", "true");

    }


    function closeProfile() {

        if (!profileDropdown) return;

        profileDropdown.hidden = true;

        if (profileBtn) {
            profileBtn.setAttribute("aria-expanded", "false");
        }

    }


    if (profileBtn) {

        profileBtn.addEventListener("click", () => {

            if (profileDropdown.hidden) {
                openProfile();
            } else {
                closeProfile();
            }

        });

    }


    // Load logged-in user's profile details

    async function loadUserProfile(userId) {

        try {

            const response = await fetch(`/users/${userId}`, {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            if (response.status === 401) {
                window.location.href = "/login";
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load profile.");
            }

            const user = data.user;

            dropdownName.textContent = user.full_name || "User";
            dropdownRole.textContent = user.role_name || "User";

            dropdownAvatar.textContent =
                (user.full_name || "U").trim().charAt(0).toUpperCase();

            profileEmail.textContent = user.email || "Not provided";

            profilePhone.textContent = user.phone || "Not provided";

        } catch (error) {

            console.error("Profile Error:", error);

            if (profileEmail) {
                profileEmail.textContent = "Unable to load details";
            }

            if (profilePhone) {
                profilePhone.textContent = "Please try again later";
            }

        }

    }


    // ==========================================
    // CLOSE POPUPS ON OUTSIDE CLICK
    // ==========================================

    document.addEventListener("click", (event) => {

        if (
            calendarPopup &&
            calendarBtn &&
            !calendarPopup.contains(event.target) &&
            !calendarBtn.contains(event.target)
        ) {

            closeCalendar();

        }


        if (
            profileDropdown &&
            profileBtn &&
            !profileDropdown.contains(event.target) &&
            !profileBtn.contains(event.target)
        ) {

            closeProfile();

        }

    });


    // ==========================================
    // LOAD DASHBOARD DATA
    // ==========================================

    async function loadDashboard() {

        try {

            const response = await fetch("/dashboard", {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            if (response.status === 401) {

                window.location.href = "/login";

                return;

            }

            const data = await response.json();

            if (!response.ok || !data.success) {

                throw new Error(
                    data.message || "Unable to load dashboard."
                );

            }


            // USER DETAILS

            const name = data.user.full_name;
            const role = data.user.role_name;

            loggedInUserId = data.user.user_id;

            userName.textContent = name;
            userRole.textContent = role;

            userAvatar.textContent = name
                .trim()
                .charAt(0)
                .toUpperCase();

            welcomeMessage.textContent =
                `Welcome back, ${name.split(" ")[0]}!`;


            // PROFILE HEADER

            dropdownName.textContent = name;
            dropdownRole.textContent = role;

            dropdownAvatar.textContent = name
                .trim()
                .charAt(0)
                .toUpperCase();


            // LOAD FULL PROFILE

            loadUserProfile(loggedInUserId);


            // STATISTICS

            const stats = data.statistics;

            const projects = Number(stats.total_projects) || 0;
            const tasks = Number(stats.total_tasks) || 0;
            const pending = Number(stats.pending_tasks) || 0;
            const inProgress = Number(stats.in_progress_tasks) || 0;
            const completed = Number(stats.completed_tasks) || 0;
            const employees = Number(stats.total_employees) || 0;

            totalProjects.textContent = projects;
            totalTasks.textContent = tasks;
            pendingTasks.textContent = pending;
            inProgressTasks.textContent = inProgress;
            completedTasks.textContent = completed;
            totalEmployees.textContent = employees;

            document.getElementById("workspaceProjects").textContent =
                projects;

            document.getElementById("overviewTotalTasks").textContent =
                tasks;


            // ROLE-BASED EMPLOYEE LABEL

            const employeeLabel =
                document.getElementById("employeeLabel");

            if (role === "Team Leader") {

                employeeLabel.textContent = "Total Team Members";

            } else {

                employeeLabel.textContent = "Total Employees";

            }


            // TASK PROGRESS

            updateTaskProgress(tasks, completed, inProgress, pending);


            // LOAD RECENT ACTIVITY

            loadRecentActivity(role);


        } catch (error) {

            console.error("Dashboard Error:", error);

            welcomeMessage.textContent = "Unable to load dashboard";

            showDashboardError();

        }

    }


    // ==========================================
    // LOAD RECENT ACTIVITY
    // ==========================================

    async function loadRecentActivity(role) {

        const activityContainer =
            document.querySelector(".empty-activity");

        if (!activityContainer) return;


        // Only Admin can currently view activity logs

        /*if (role !== "Admin") {

            activityContainer.innerHTML = "";

            const message = document.createElement("p");

            message.textContent =
                "Activity logs are currently available to administrators only.";

            activityContainer.appendChild(message);

            return;

        }*/


        try {

                const response = await fetch("/recent-activity", {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            if (response.status === 401) {

                window.location.href = "/login";

                return;

            }

            const data = await response.json();

            if (!response.ok || !data.success) {

                throw new Error(
                    data.message || "Unable to load activity logs."
                );

            }

            const logs = data.activity_logs || [];

            activityContainer.innerHTML = "";


            if (logs.length === 0) {

                const message = document.createElement("p");

                message.textContent = "No recent activities found.";

                activityContainer.appendChild(message);

                return;

            }


            const activityList = document.createElement("div");

            activityList.className = "activity-list";


            logs.slice(0, 5).forEach((log) => {

                const activityItem = document.createElement("div");

                activityItem.className = "activity-item";


                const icon = document.createElement("div");

                icon.className = "activity-icon";


                const iconElement = document.createElement("i");

                iconElement.className = "bi bi-activity";

                icon.appendChild(iconElement);


                const details = document.createElement("div");

                details.className = "activity-details";


                const title = document.createElement("h6");

                title.textContent = log.user_name || "Unknown User";


                const description = document.createElement("p");

                const action = log.action || "performed an action";
                const entity = log.entity_type || "record";
                const entityId = log.entity_id;

                description.textContent =
                    `${action} - ${entity}` +
                    (entityId ? ` #${entityId}` : "");


                const time = document.createElement("span");

                time.className = "activity-time";


                if (log.created_at) {

                    const date = new Date(log.created_at);

                    time.textContent = isNaN(date.getTime())
                        ? log.created_at
                        : date.toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                        });

                } else {

                    time.textContent = "Date unavailable";

                }


                details.appendChild(title);
                details.appendChild(description);
                details.appendChild(time);

                activityItem.appendChild(icon);
                activityItem.appendChild(details);

                activityList.appendChild(activityItem);

            });


            activityContainer.appendChild(activityList);


        } catch (error) {

            console.error("Recent Activity Error:", error);

            activityContainer.innerHTML = "";

            const message = document.createElement("p");

            message.textContent =
                "Unable to load recent activities. Please try again later.";

            activityContainer.appendChild(message);

        }

    }


    // ==========================================
    // UPDATE TASK PROGRESS
    // ==========================================

    function updateTaskProgress(total, completed, inProgress, pending) {

        let completedPercent = 0;
        let inProgressPercent = 0;
        let pendingPercent = 0;

        if (total > 0) {

            completedPercent = Math.round((completed / total) * 100);

            inProgressPercent = Math.round((inProgress / total) * 100);

            pendingPercent = Math.round((pending / total) * 100);

        }


        document.getElementById("completedPercent").textContent =
            completedPercent + "%";

        document.getElementById("inProgressPercent").textContent =
            inProgressPercent + "%";

        document.getElementById("pendingPercent").textContent =
            pendingPercent + "%";


        document.getElementById("completedBar").style.width =
            completedPercent + "%";

        document.getElementById("inProgressBar").style.width =
            inProgressPercent + "%";

        document.getElementById("pendingBar").style.width =
            pendingPercent + "%";

    }


    // ==========================================
    // DASHBOARD ERROR MESSAGE
    // ==========================================

    function showDashboardError() {

        totalProjects.textContent = "--";
        totalTasks.textContent = "--";
        pendingTasks.textContent = "--";
        inProgressTasks.textContent = "--";
        completedTasks.textContent = "--";
        totalEmployees.textContent = "--";

        document.getElementById("overviewTotalTasks").textContent = "--";

        document.getElementById("workspaceProjects").textContent = "--";

        document.getElementById("employeeLabel").textContent =
            "Statistics unavailable";

    }


    // ==========================================
    // MOBILE SIDEBAR
    // ==========================================

    if (menuToggle && sidebar) {

        menuToggle.addEventListener("click", () => {

            sidebar.classList.toggle("open");

        });

    }


    document.addEventListener("click", (event) => {

        if (!sidebar || !menuToggle) return;

        const clickedInsideSidebar =
            sidebar.contains(event.target);

        const clickedMenuButton =
            menuToggle.contains(event.target);


        if (
            window.innerWidth <= 900 &&
            !clickedInsideSidebar &&
            !clickedMenuButton
        ) {

            sidebar.classList.remove("open");

        }

    });


    // ==========================================
    // NOTIFICATIONS NAVIGATION
    // ==========================================

    if (notificationBtn) {

        notificationBtn.addEventListener("click", () => {

            window.location.href = "/notifications-page";

        });

    }


    // ==========================================
    // LOGOUT
    // ==========================================

    async function logoutUser() {

        const confirmed = window.confirm(
            "Are you sure you want to logout?"
        );

        if (!confirmed) return;


        try {

            const response = await fetch("/logout", {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });


            if (!response.ok) {

                throw new Error("Logout failed.");

            }


            window.location.href = "/login";


        } catch (error) {

            console.error("Logout Error:", error);

            alert("Unable to logout. Please try again.");

        }

    }


    if (logoutBtn) {

        logoutBtn.addEventListener("click", logoutUser);

    }


    if (profileLogoutBtn) {

        profileLogoutBtn.addEventListener("click", logoutUser);

    }


    // ==========================================
    // INITIALIZE DASHBOARD
    // ==========================================

    displaySelectedDate();

    renderCalendar();

    loadDashboard();

});
