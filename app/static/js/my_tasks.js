
document.addEventListener("DOMContentLoaded", () => {

    // =========================================
    // ELEMENTS
    // =========================================

    const taskList = document.getElementById("taskList");
    const taskSearch = document.getElementById("taskSearch");
    const statusFilter = document.getElementById("statusFilter");
    const priorityFilter = document.getElementById("priorityFilter");

    const totalTasks = document.getElementById("totalTasks");
    const pendingTasks = document.getElementById("pendingTasks");
    const inProgressTasks = document.getElementById("inProgressTasks");
    const completedTasks = document.getElementById("completedTasks");

    const taskResultCount = document.getElementById("taskResultCount");
    const taskMessage = document.getElementById("taskMessage");

    const taskDetailsModalElement = document.getElementById("taskDetailsModal");
    const taskDetailsModal = new bootstrap.Modal(taskDetailsModalElement);

    const detailsTaskTitle = document.getElementById("detailsTaskTitle");
    const detailsProjectName = document.getElementById("detailsProjectName");
    const taskDetailsBody = document.getElementById("taskDetailsBody");
    const taskDetailsMessage = document.getElementById("taskDetailsMessage");

    const taskStatusSelect = document.getElementById("taskStatusSelect");
    const updateTaskStatusBtn = document.getElementById("updateTaskStatusBtn");

    const taskCommentsList = document.getElementById("taskCommentsList");
    const taskCommentForm = document.getElementById("taskCommentForm");
    const taskCommentInput = document.getElementById("taskCommentInput");
    const addTaskCommentBtn = document.getElementById("addTaskCommentBtn");

    // =========================================
    // STATE
    // =========================================

    let allTasks = [];
    let activeTaskId = null;
    let currentUserId = null;
    let currentUserRole = "";


    // =========================================
    // HELPER FUNCTIONS
    // =========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[character];
        });
    }

    function formatDate(value) {
        if (!value) return "Not set";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    function formatDateTime(value) {
        if (!value) return "Not available";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function showMessage(element, message, type = "danger") {
        element.textContent = message;
        element.className = `task-message alert alert-${type}`;
        element.hidden = false;
    }

    function hideMessage(element) {
        element.textContent = "";
        element.hidden = true;
    }

    function getStatusClass(status) {
        if (status === "Completed") return "status-completed";
        if (status === "In Progress") return "status-in-progress";
        return "status-todo";
    }

    function getPriorityClass(priority) {
        if (priority === "High") return "priority-high";
        if (priority === "Low") return "priority-low";
        return "priority-medium";
    }

    // =========================================
    // LOAD MY TASKS
    // =========================================

    async function loadMyTasks() {
        taskList.innerHTML = `
            <div class="task-loading">
                <div class="spinner-border text-primary" role="status"></div>
                <p>Loading tasks...</p>
            </div>
        `;

        hideMessage(taskMessage);

        try {
            const response = await fetch("/my-tasks", {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            });

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load tasks.");
            }

            allTasks = Array.isArray(data.tasks) ? data.tasks : [];

            updateSummary();
            renderTasks();

        } catch (error) {
            console.error("LOAD MY TASKS ERROR:", error);

            taskList.innerHTML = `
                <div class="task-empty">
                    <i class="bi bi-exclamation-circle"></i>
                    <p>Unable to load tasks.</p>
                </div>
            `;

            showMessage(taskMessage, error.message);
        }
    }


    // =========================================
// LOAD CURRENT USER
// =========================================

async function loadCurrentUser() {

    const response = await fetch("/dashboard");
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error("Unable to load current user details.");
    }

    currentUserId = Number(data.user.user_id);
    currentUserRole = data.user.role_name || "";
}

    // =========================================
    // UPDATE SUMMARY CARDS
    // =========================================

    function updateSummary() {
        const total = allTasks.length;

        const pending = allTasks.filter(
            task => task.status === "Todo"
        ).length;

        const inProgress = allTasks.filter(
            task => task.status === "In Progress"
        ).length;

        const completed = allTasks.filter(
            task => task.status === "Completed"
        ).length;

        totalTasks.textContent = total;
        pendingTasks.textContent = pending;
        inProgressTasks.textContent = inProgress;
        completedTasks.textContent = completed;
    }

    // =========================================
    // FILTER TASKS
    // =========================================

    function getFilteredTasks() {
        const searchValue = taskSearch.value.trim().toLowerCase();
        const selectedStatus = statusFilter.value;
        const selectedPriority = priorityFilter.value;

        return allTasks.filter(task => {

            const matchesSearch =
                String(task.title || "").toLowerCase().includes(searchValue) ||
                String(task.project_name || "").toLowerCase().includes(searchValue) ||
                String(task.description || "").toLowerCase().includes(searchValue);

            const matchesStatus =
                selectedStatus === "All" ||
                task.status === selectedStatus;

            const matchesPriority =
                selectedPriority === "All" ||
                task.priority === selectedPriority;

            return matchesSearch && matchesStatus && matchesPriority;
        });
    }

    // =========================================
    // RENDER TASKS
    // =========================================

    function renderTasks() {
        const filteredTasks = getFilteredTasks();

        taskResultCount.textContent =
            `${filteredTasks.length} ${filteredTasks.length === 1 ? "Task" : "Tasks"}`;

        if (filteredTasks.length === 0) {
            taskList.innerHTML = `
                <div class="task-empty">
                    <i class="bi bi-clipboard-check"></i>
                    <p>No tasks found.</p>
                </div>
            `;
            return;
        }

        taskList.innerHTML = filteredTasks.map(task => {

            const statusClass = getStatusClass(task.status);
            const priorityClass = getPriorityClass(task.priority);

            return `
                <article class="task-card">

                    <div class="task-card-main">

                        <h3 class="task-card-title">
                            ${escapeHTML(task.title)}
                        </h3>

                        <div class="task-card-project">
                            <i class="bi bi-folder2"></i>
                            ${escapeHTML(task.project_name || "Unknown Project")}
                        </div>

                        <div class="task-card-meta">

                            <span>
                                <i class="bi bi-calendar-event"></i>
                                Due: ${escapeHTML(formatDate(task.due_date))}
                            </span>

                            <span>
                                <i class="bi bi-person"></i>
                                ${escapeHTML(task.assigned_to_name || "Unassigned")}
                            </span>

                            <span>
                                <i class="bi bi-person-check"></i>
                                Created by: ${escapeHTML(task.created_by_name || "Unknown")}
                            </span>

                        </div>

                    </div>

                    <div class="task-card-actions">

                        <span class="task-priority-badge ${priorityClass}">
                            ${escapeHTML(task.priority)}
                        </span>

                        <span class="task-status-badge ${statusClass}">
                            ${escapeHTML(task.status === "Todo" ? "Pending" : task.status)}
                        </span>

                        <button
                            type="button"
                            class="btn-view-task"
                            data-task-id="${Number(task.task_id)}"
                        >
                            <i class="bi bi-eye"></i>
                            View Details
                        </button>

                    </div>

                </article>
            `;
        }).join("");
    }

    // =========================================
    // OPEN TASK DETAILS
    // =========================================

    async function openTaskDetails(taskId) {
        const task = allTasks.find(
            item => Number(item.task_id) === Number(taskId)
        );

        if (!task) return;

        activeTaskId = Number(taskId);

        hideMessage(taskDetailsMessage);

        detailsTaskTitle.textContent = task.title || "Task Details";
        detailsProjectName.textContent =
            task.project_name || "Unknown Project";

        taskStatusSelect.value = task.status;

        taskDetailsBody.innerHTML = `
            <div class="task-detail-grid">

                <div class="task-detail-item">
                    <label>Task ID</label>
                    <p>#${Number(task.task_id)}</p>
                </div>

                <div class="task-detail-item">
                    <label>Priority</label>
                    <p>${escapeHTML(task.priority)}</p>
                </div>

                <div class="task-detail-item">
                    <label>Status</label>
                    <p>${escapeHTML(task.status)}</p>
                </div>

                <div class="task-detail-item">
                    <label>Due Date</label>
                    <p>${escapeHTML(formatDate(task.due_date))}</p>
                </div>

                <div class="task-detail-item">
                    <label>Assigned To</label>
                    <p>${escapeHTML(task.assigned_to_name)}</p>
                </div>

                <div class="task-detail-item">
                    <label>Created By</label>
                    <p>${escapeHTML(task.created_by_name)}</p>
                </div>

                <div class="task-detail-item">
                    <label>Created At</label>
                    <p>${escapeHTML(formatDateTime(task.created_at))}</p>
                </div>

                <div class="task-detail-item">
                    <label>Last Updated</label>
                    <p>${escapeHTML(formatDateTime(task.updated_at))}</p>
                </div>

            </div>

            <div class="task-detail-description">
                <label>Description</label>
                <p>${escapeHTML(task.description || "No description available.")}</p>
            </div>
        `;

        taskCommentsList.innerHTML = `
            <p class="text-muted">Loading comments...</p>
        `;

        taskCommentInput.value = "";

        taskDetailsModal.show();

        await loadTaskComments(activeTaskId);
    }

    // =========================================
    // LOAD TASK COMMENTS
    // =========================================

    async function loadTaskComments(taskId) {
        taskCommentsList.innerHTML = `
            <p class="text-muted">Loading comments...</p>
        `;

        try {
            const response = await fetch(
                `/tasks/${taskId}/comments`
            );

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load comments.");
            }

            const comments = Array.isArray(data.comments)
                ? data.comments
                : [];

            if (comments.length === 0) {
                taskCommentsList.innerHTML = `
                    <p class="text-muted">No comments yet.</p>
                `;
                return;
            }

           taskCommentsList.innerHTML = comments.map(comment => {

            const canDelete =
            currentUserRole === "Admin" ||
               Number(comment.user_id) === currentUserId;

            return `
            <div class="task-comment">

                <div class="task-comment-header">
                    <strong>${escapeHTML(comment.user_name)}</strong>

                    <span>${escapeHTML(formatDateTime(comment.created_at))}</span>

                    ${canDelete ? `
                            <button
                                type="button"
                                class="btn-delete-task-comment"
                                data-comment-id="${Number(comment.comment_id)}">
                                <i class="bi bi-trash"></i> Delete
                            </button>
                    ` : ""}
                </div>

                <p>${escapeHTML(comment.comment)}</p>

            </div>
            `;
        }).join("");

        } catch (error) {
            console.error("LOAD COMMENTS ERROR:", error);

            taskCommentsList.innerHTML = `
                <p class="text-danger">${escapeHTML(error.message)}</p>
            `;
        }
    }

    // =========================================
    // UPDATE TASK STATUS
    // =========================================

    async function updateTaskStatus() {
        if (!activeTaskId) return;

        const newStatus = taskStatusSelect.value;

        updateTaskStatusBtn.disabled = true;
        updateTaskStatusBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Updating...
        `;

        hideMessage(taskDetailsMessage);

        try {
            const response = await fetch(
                `/tasks/${activeTaskId}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({
                        status: newStatus
                    })
                }
            );

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to update task status.");
            }

            const task = allTasks.find(
                item => Number(item.task_id) === activeTaskId
            );

            if (task) {
                task.status = data.status || newStatus;
                task.updated_at = data.updated_at || task.updated_at;
            }

            updateSummary();
            renderTasks();

            taskStatusSelect.value = newStatus;

            showMessage(
                taskDetailsMessage,
                "Task status updated successfully.",
                "success"
            );

        } catch (error) {
            console.error("UPDATE TASK STATUS ERROR:", error);

            showMessage(taskDetailsMessage, error.message);

        } finally {
            updateTaskStatusBtn.disabled = false;
            updateTaskStatusBtn.innerHTML = `
                <i class="bi bi-check2"></i>
                Update Status
            `;
        }
    }

    // =========================================
    // ADD TASK COMMENT
    // =========================================

    async function addTaskComment(event) {
        event.preventDefault();

        if (!activeTaskId) return;

        const comment = taskCommentInput.value.trim();

        if (!comment) {
            showMessage(
                taskDetailsMessage,
                "Please enter a comment."
            );
            return;
        }

        addTaskCommentBtn.disabled = true;
        addTaskCommentBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Sending...
        `;

        hideMessage(taskDetailsMessage);

        try {
            const response = await fetch(
                `/tasks/${activeTaskId}/comments`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({
                        comment: comment
                    })
                }
            );

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to add comment.");
            }

            taskCommentInput.value = "";

            await loadTaskComments(activeTaskId);

            showMessage(
                taskDetailsMessage,
                "Comment added successfully.",
                "success"
            );

        } catch (error) {
            console.error("ADD COMMENT ERROR:", error);

            showMessage(taskDetailsMessage, error.message);

        } finally {
            addTaskCommentBtn.disabled = false;
            addTaskCommentBtn.innerHTML = `
                <i class="bi bi-send"></i>
                Add Comment
            `;
        }
    }

    // =========================================
    // EVENT LISTENERS
    // =========================================

    taskSearch.addEventListener("input", renderTasks);
    statusFilter.addEventListener("change", renderTasks);
    priorityFilter.addEventListener("change", renderTasks);

    taskList.addEventListener("click", event => {
        const button = event.target.closest(".btn-view-task");

        if (!button) return;

        const taskId = Number(button.dataset.taskId);

        if (Number.isInteger(taskId) && taskId > 0) {
            openTaskDetails(taskId);
        }
    });

    updateTaskStatusBtn.addEventListener(
        "click",
        updateTaskStatus
    );

    taskCommentForm.addEventListener(
        "submit",
        addTaskComment
    );


// DELETE TASK COMMENT

    taskCommentsList.addEventListener("click", async (event) => {

            const button = event.target.closest(".btn-delete-task-comment");

            if (!button || button.disabled) return;

            const commentId = Number(button.dataset.commentId);

            if (!activeTaskId || !Number.isInteger(commentId) || commentId <= 0) {
                return;
            }

            const confirmed = window.confirm(
            "Are you sure you want to delete this comment?"
            );

            if (!confirmed) return;

            button.disabled = true;
            button.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Deleting...
            `;

            hideMessage(taskDetailsMessage);

            try {

            const response = await fetch(
                    `/tasks/${activeTaskId}/comments/${commentId}`,
                    {
                        method: "DELETE",
                    headers: {
                    "Accept": "application/json"
                    }
                }
            );

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                data.message || "Unable to delete comment."
                );
            }

        await loadTaskComments(activeTaskId);

        showMessage(
            taskDetailsMessage,
            "Comment deleted successfully.",
            "success"
        );

    } catch (error) {

        console.error("DELETE COMMENT ERROR:", error);

        showMessage(
            taskDetailsMessage,
            error.message,
            "danger"
        );

            button.disabled = false;
            button.innerHTML = `
                <i class="bi bi-trash"></i> Delete
                `;
        }

    });






    // =========================================
    // CURRENT DATE
    // =========================================

    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            year: "numeric"
        });

    // =========================================
    // INITIAL LOAD
    // =========================================

    async function initializeMyTasksPage() {
        try {
        await loadCurrentUser();
        await loadMyTasks();
        } catch (error) {
        showMessage(taskMessage, error.message, "danger");
            }
        }

    initializeMyTasksPage();


});
