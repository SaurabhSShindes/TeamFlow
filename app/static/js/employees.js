
document.addEventListener("DOMContentLoaded", () => {

    // =========================================
    // ELEMENTS
    // =========================================

    const usersTableBody = document.getElementById("usersTableBody");
    const userSearch = document.getElementById("userSearch");
    const roleFilter = document.getElementById("roleFilter");
    const statusFilter = document.getElementById("statusFilter");

    const totalUsers = document.getElementById("totalUsers");
    const activeUsers = document.getElementById("activeUsers");
    const inactiveUsers = document.getElementById("inactiveUsers");
    const employeeCount = document.getElementById("employeeCount");

    const messageBox = document.getElementById("messageBox");
    const createUserBtn = document.getElementById("createUserBtn");

    const createUserForm = document.getElementById("createUserForm");
    const saveUserBtn = document.getElementById("saveUserBtn");

    const createUserModalElement = document.getElementById("createUserModal");
    const userDetailsModalElement = document.getElementById("userDetailsModal");

    const createUserModal = new bootstrap.Modal(createUserModalElement);
    const userDetailsModal = new bootstrap.Modal(userDetailsModalElement);

    const userDetailsBody = document.getElementById("userDetailsBody");

    let allUsers = [];

    const currentRole = document.body.dataset.currentRole || "";

    // =========================================
    // CURRENT DATE
    // =========================================

    const currentDateElement = document.getElementById("currentDate");

    if (currentDateElement) {
    currentDateElement.textContent = new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
    }

    // =========================================
    // ROLE ACCESS
    // =========================================

    if (currentRole !== "Admin" && createUserBtn) {
        createUserBtn.style.display = "none";
    }


    // OPEN CREATE USER MODAL

    if (createUserBtn) {
        createUserBtn.addEventListener("click", () => {
        createUserForm.reset();
        createUserModal.show();
       });
    }

    // =========================================
    // API REQUEST
    // =========================================

    async function apiRequest(url, options = {}) {

        const response = await fetch(url, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Something went wrong.");
        }

        return result;
    }

    // =========================================
    // MESSAGE
    // =========================================

    function showMessage(message, type = "success") {

        messageBox.textContent = message;
        messageBox.className = `alert alert-${type}`;
        messageBox.style.display = "block";

        setTimeout(() => {
            messageBox.style.display = "none";
        }, 4000);
    }

    // =========================================
    // HTML ESCAPE
    // =========================================

    function escapeHtml(value) {

        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // =========================================
    // LOAD USERS
    // =========================================

    async function loadUsers() {

        try {

            usersTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center">Loading users...</td>
                </tr>
            `;

            const result = await apiRequest("/users");

            if (!result.success) {
                throw new Error(result.message || "Unable to load users.");
            }

            allUsers = result.users || [];

            updateSummary();
            renderUsers();

        } catch (error) {

            usersTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-danger">
                        ${escapeHtml(error.message)}
                    </td>
                </tr>
            `;

            showMessage(error.message, "danger");
        }
    }

    // =========================================
    // SUMMARY
    // =========================================

    function updateSummary() {

        const total = allUsers.length;

        const active = allUsers.filter(
            user => Number(user.is_active) === 1
        ).length;

        const inactive = total - active;

        const employees = allUsers.filter(
            user => user.role_name === "Employee"
        ).length;

        totalUsers.textContent = total;
        activeUsers.textContent = active;
        inactiveUsers.textContent = inactive;
        employeeCount.textContent = employees;
    }

    // =========================================
    // RENDER USERS
    // =========================================

    function renderUsers() {

        const searchValue = userSearch.value.toLowerCase().trim();
        const selectedRole = roleFilter.value;
        const selectedStatus = statusFilter.value;

        const filteredUsers = allUsers.filter(user => {

            const matchesSearch =
                (user.full_name || "").toLowerCase().includes(searchValue) ||
                (user.email || "").toLowerCase().includes(searchValue) ||
                (user.phone || "").toLowerCase().includes(searchValue);

            const matchesRole =
                !selectedRole || user.role_name === selectedRole;

            const matchesStatus =
                !selectedStatus ||
                (selectedStatus === "1" && Number(user.is_active) === 1) ||
                (selectedStatus === "0" && Number(user.is_active) === 0);

            return matchesSearch && matchesRole && matchesStatus;
        });

        if (filteredUsers.length === 0) {

            usersTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center">
                        No users found.
                    </td>
                </tr>
            `;

            return;
        }

        usersTableBody.innerHTML = filteredUsers.map(user => {

            const isActive = Number(user.is_active) === 1;

            const initials = (user.full_name || "U")
                .split(" ")
                .filter(Boolean)
                .map(part => part[0])
                .join("")
                .substring(0, 2)
                .toUpperCase();

            let actionButtons = `
                <button class="btn btn-sm btn-outline-primary"
                    data-action="view"
                    data-id="${user.user_id}">
                    View
                </button>
            `;

            if (currentRole === "Admin" || currentRole === "Manager") {

                if (isActive) {
                    actionButtons += `
                        <button class="btn btn-sm btn-outline-danger"
                            data-action="deactivate"
                            data-id="${user.user_id}">
                            Deactivate
                        </button>
                    `;
                } else {
                    actionButtons += `
                        <button class="btn btn-sm btn-outline-success"
                            data-action="restore"
                            data-id="${user.user_id}">
                            Restore
                        </button>
                    `;
                }
            }

            return `
                <tr>
                    <td>
                        <div class="user-info">
                            <div class="user-avatar">
                                ${escapeHtml(initials)}
                            </div>
                            <span>${escapeHtml(user.full_name)}</span>
                        </div>
                    </td>

                    <td>${escapeHtml(user.email)}</td>
                    <td>${escapeHtml(user.phone || "â€”")}</td>
                    <td>${escapeHtml(user.role_name)}</td>

                    <td>
                        <span class="status-badge ${isActive ? "active" : "inactive"}">
                            ${isActive ? "Active" : "Inactive"}
                        </span>
                    </td>

                    <td>
                        <div class="user-actions">
                            ${actionButtons}
                        </div>
                    </td>
                </tr>
            `;

        }).join("");
    }

    // =========================================
    // SEARCH AND FILTERS
    // =========================================

    userSearch.addEventListener("input", renderUsers);
    roleFilter.addEventListener("change", renderUsers);
    statusFilter.addEventListener("change", renderUsers);

    // =========================================
    // CREATE USER
    // =========================================

    createUserForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const userData = {
            full_name: document.getElementById("newFullName").value.trim(),
            email: document.getElementById("newEmail").value.trim(),
            password: document.getElementById("newPassword").value,
            phone: document.getElementById("newPhone").value.trim() || null,
            role_id: Number(document.getElementById("newRole").value)
        };

        try {

            saveUserBtn.disabled = true;
            saveUserBtn.textContent = "Creating...";

            const result = await apiRequest("/users", {
                method: "POST",
                body: JSON.stringify(userData)
            });

            createUserModal.hide();
            createUserForm.reset();

            await loadUsers();

            showMessage(result.message || "User created successfully.");

        } catch (error) {

            showMessage(error.message, "danger");

        } finally {

            saveUserBtn.disabled = false;
            saveUserBtn.textContent = "Create User";
        }
    });

    // =========================================
    // USER ACTIONS
    // =========================================

    usersTableBody.addEventListener("click", async (event) => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const userId = button.dataset.id;
        const action = button.dataset.action;

        try {

            // VIEW DETAILS
            if (action === "view") {

                userDetailsBody.innerHTML = "Loading details...";

                userDetailsModal.show();

                const result = await apiRequest(`/users/${userId}`);

                const user = result.user;

                userDetailsBody.innerHTML = `
                    <div class="user-detail-item">
                        <strong>User ID:</strong>
                        <span>${escapeHtml(user.user_id)}</span>
                    </div>

                    <div class="user-detail-item">
                        <strong>Name:</strong>
                        <span>${escapeHtml(user.full_name)}</span>
                    </div>

                    <div class="user-detail-item">
                        <strong>Email:</strong>
                        <span>${escapeHtml(user.email)}</span>
                    </div>

                    <div class="user-detail-item">
                        <strong>Phone:</strong>
                        <span>${escapeHtml(user.phone || "Not provided")}</span>
                    </div>

                    <div class="user-detail-item">
                        <strong>Role:</strong>
                        <span>${escapeHtml(user.role_name)}</span>
                    </div>

                    <div class="user-detail-item">
                        <strong>Status:</strong>
                        <span>${Number(user.is_active) === 1 ? "Active" : "Inactive"}</span>
                    </div>

                    <div class="user-detail-item">
                        <strong>Created At:</strong>
                        <span>${escapeHtml(user.created_at || "â€”")}</span>
                    </div>
                `;

            }

            // DEACTIVATE USER
            else if (action === "deactivate") {

                const confirmed = confirm(
                    "Are you sure you want to deactivate this user?"
                );

                if (!confirmed) return;

                const result = await apiRequest(
                    `/users/${userId}/deactivate`,
                    { method: "PATCH" }
                );

                await loadUsers();

                showMessage(result.message || "User deactivated successfully.");
            }

            // RESTORE USER
            else if (action === "restore") {

                const confirmed = confirm(
                    "Are you sure you want to restore this user?"
                );

                if (!confirmed) return;

                const result = await apiRequest(
                    `/users/${userId}/restore`,
                    { method: "PATCH" }
                );

                await loadUsers();

                showMessage(result.message || "User restored successfully.");
            }

        } catch (error) {

            showMessage(error.message, "danger");
        }
    });

    // =========================================
    // INITIALIZE
    // =========================================

    loadUsers();

});
