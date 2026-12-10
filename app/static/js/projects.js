
document.addEventListener("DOMContentLoaded", () => {

    // =========================================
    // ELEMENTS
    // =========================================

    const projectList = document.getElementById("projectList");
    const projectSearch = document.getElementById("projectSearch");
    const statusFilter = document.getElementById("statusFilter");

    const totalProjects = document.getElementById("totalProjects");
    const planningProjects = document.getElementById("planningProjects");
    const inProgressProjects = document.getElementById("inProgressProjects");
    const completedProjects = document.getElementById("completedProjects");

    const projectResultCount = document.getElementById("projectResultCount");
    const projectMessage = document.getElementById("projectMessage");

    const createProjectBtn = document.getElementById("createProjectBtn");
    const refreshProjectsBtn = document.getElementById("refreshProjectsBtn");

    const createProjectForm = document.getElementById("createProjectForm");
    const createProjectMessage = document.getElementById("createProjectMessage");
    const submitProjectBtn = document.getElementById("submitProjectBtn");

    const projectNameInput = document.getElementById("projectName");
    const projectDescriptionInput = document.getElementById("projectDescription");
    const projectManagerSelect = document.getElementById("projectManager");
    const projectStartDateInput = document.getElementById("projectStartDate");
    const projectEndDateInput = document.getElementById("projectEndDate");
    const projectStatusSelect = document.getElementById("projectStatus");

    const detailsProjectName = document.getElementById("detailsProjectName");
    const projectDetailsBody = document.getElementById("projectDetailsBody");

    const createProjectModalElement = document.getElementById("createProjectModal");
    const detailsModalElement = document.getElementById("projectDetailsModal");

    const createProjectModal = bootstrap.Modal.getOrCreateInstance(
        createProjectModalElement
    );

    const detailsModal = bootstrap.Modal.getOrCreateInstance(
        detailsModalElement
    );

    // =========================================
    // APPLICATION STATE
    // =========================================

    let currentUser = null;
    let projects = [];
    let activeManagerId = null;
    let activeProjectId = null;
    let editingProject = false;

    // =========================================
    // HELPER FUNCTIONS
    // =========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function normalizeStatus(value) {
        return String(value ?? "")
            .normalize("NFKC")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, " ")
            .replace(/[^a-z ]/g, "");
    }

    function formatDate(dateValue) {
        if (!dateValue) {
            return "Not specified";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Not specified";
        }

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC"
        });
    }

    function getStatusClass(status) {
        const normalized = normalizeStatus(status);

        if (normalized === "planning") return "status-planning";
        if (normalized === "in progress") return "status-in-progress";
        if (normalized === "completed") return "status-completed";
        if (normalized === "on hold") return "status-on-hold";
        if (normalized === "active") return "status-active";

        return "status-default";
    }

    function showMessage(element, message, type) {
        if (!element) return;

        element.textContent = message;
        element.className = `project-message ${type}`;
    }

    function clearMessage(element) {
        if (!element) return;

        element.textContent = "";
        element.className = "project-message";
    }

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            ...options,
            headers: {
                ...(options.body ? {
                    "Content-Type": "application/json"
                } : {}),
                ...(options.headers || {})
            }
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error("Invalid server response.");
        }

        if (!response.ok || data.success === false) {
            throw new Error(data.message || "Something went wrong.");
        }

        return data;
    }

    // =========================================
    // LOAD CURRENT USER
    // =========================================

    async function loadCurrentUser() {
        try {
            const data = await apiRequest("/dashboard");

            currentUser = data.user;

            if (
                currentUser.role_name === "Admin" ||
                currentUser.role_name === "Manager"
            ) {
                createProjectBtn.hidden = false;
            }

            return true;

        } catch (error) {
            console.error("User loading error:", error);

            showMessage(projectMessage, error.message, "error");

            return false;
        }
    }

    // =========================================
    // LOAD PROJECTS
    // =========================================

    async function loadProjects() {
        projectList.innerHTML = `
            <div class="loading-state">
                <div class="spinner-border text-primary"></div>
                <p>Loading projects...</p>
            </div>
        `;

        clearMessage(projectMessage);

        try {
            const data = await apiRequest("/projects");

            projects = Array.isArray(data.projects)
                ? data.projects
                : [];

            updateSummary();
            renderProjects();

        } catch (error) {
            console.error("Project loading error:", error);

            projectList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-exclamation-circle"></i>
                    <h4>Unable to load projects</h4>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

            projectResultCount.textContent = "Unable to load projects";

            showMessage(projectMessage, error.message, "error");
        }
    }

    // =========================================
    // UPDATE SUMMARY CARDS
    // =========================================

    function updateSummary() {
        totalProjects.textContent = projects.length;

        planningProjects.textContent = projects.filter(
            project => normalizeStatus(project.status) === "planning"
        ).length;

        inProgressProjects.textContent = projects.filter(
            project => normalizeStatus(project.status) === "in progress"
        ).length;

        completedProjects.textContent = projects.filter(
            project => normalizeStatus(project.status) === "completed"
        ).length;
    }

    // =========================================
    // RENDER PROJECT CARDS
    // =========================================

    function renderProjects() {
        const searchText = projectSearch.value.trim().toLowerCase();
        const selectedStatus = normalizeStatus(statusFilter.value);

        const filteredProjects = projects.filter(project => {
            const projectName = String(project.project_name || "")
                .trim().toLowerCase();

            const managerName = String(project.manager_name || "")
                .trim().toLowerCase();

            const matchesSearch =
                projectName.includes(searchText) ||
                managerName.includes(searchText);

            const projectStatus = normalizeStatus(project.status);

            const matchesStatus =
                selectedStatus === "all" ||
                projectStatus === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        projectResultCount.textContent =
            `Showing ${filteredProjects.length} of ${projects.length} projects`;

        if (filteredProjects.length === 0) {
            projectList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-folder2-open"></i>
                    <h4>No projects found</h4>
                    <p>Try changing your search or status filter.</p>
                </div>
            `;
            return;
        }

        projectList.innerHTML = filteredProjects.map(project => {
            const status = project.status || "Unknown";

            const canArchive =
                currentUser.role_name === "Admin" ||
                (
                    currentUser.role_name === "Manager" &&
                    Number(project.manager_id) === Number(currentUser.user_id)
                );

            return `
                <article class="project-card">

                    <div class="project-card-header">

                        <div class="project-title-area">
                            <div class="project-card-icon">
                                <i class="bi bi-kanban"></i>
                            </div>

                            <div>
                                <h4 class="project-card-title">
                                    ${escapeHTML(project.project_name)}
                                </h4>

                                <p class="project-manager-name">
                                    <i class="bi bi-person"></i>
                                    ${escapeHTML(project.manager_name || "Manager not assigned")}
                                </p>
                            </div>
                        </div>

                        <span class="project-status ${getStatusClass(status)}">
                            ${escapeHTML(status)}
                        </span>

                    </div>

                    <p class="project-description">
                        ${escapeHTML(
                            project.description || "No project description available."
                        )}
                    </p>

                    <div class="project-card-divider"></div>

                    <div class="project-card-footer">

                        <div class="project-dates">
                            <div class="project-date-item">
                                <i class="bi bi-calendar-event"></i>
                                Start: ${escapeHTML(formatDate(project.start_date))}
                            </div>

                            <div class="project-date-item">
                                <i class="bi bi-calendar-check"></i>
                                End: ${escapeHTML(formatDate(project.end_date))}
                            </div>
                        </div>

                        <div class="project-card-actions">

                            ${canArchive ? `
                                <button
                                    type="button"
                                    class="btn-archive-project"
                                    data-project-id="${Number(project.project_id)}"
                                >
                                    <i class="bi bi-archive"></i>
                                    Archive
                                </button>
                            ` : ""}

                            <button
                                type="button"
                                class="btn-view-project"
                                data-project-id="${Number(project.project_id)}"
                            >
                                View Details
                                <i class="bi bi-arrow-right"></i>
                            </button>

                        </div>
                    </div>
                </article>
            `;
        }).join("");
    }

    // =========================================
    // SEARCH AND FILTER EVENTS
    // =========================================

    projectSearch.addEventListener("input", renderProjects);
    statusFilter.addEventListener("change", renderProjects);

    // =========================================
    // VIEW PROJECT DETAILS
    // =========================================

    async function loadProjectDetails(projectId) {
        activeProjectId = Number(projectId);

        detailsProjectName.textContent = "Project Details";

        projectDetailsBody.innerHTML = `
            <div class="loading-state">
                <div class="spinner-border text-primary"></div>
                <p>Loading project details...</p>
            </div>
        `;

        detailsModal.show();

        try {
            const data = await apiRequest(`/projects/${projectId}`);
            const project = data.project;

            detailsProjectName.textContent =
                project.project_name || "Project Details";

            const members = Array.isArray(project.members)
                ? project.members
                : [];

            const memberHTML = members.length > 0
                ? members.map(member => {
                    const initials = String(member.full_name || "U")
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map(part => part.charAt(0).toUpperCase())
                        .join("");

                    const canRemoveMember =
                        currentUser &&
                        ["Admin", "Manager"].includes(currentUser.role_name) &&
                        Number(member.user_id) !== Number(project.manager_id);

                    return `
                        <div class="member-item">

                            <div class="member-avatar">
                                ${escapeHTML(initials)}
                            </div>

                            <div class="member-info">
                                <strong>${escapeHTML(member.full_name)}</strong>
                                <span>
                                    ${escapeHTML(member.role_name || "Member")}
                                    &middot;
                                    ${escapeHTML(member.email || "")}
                                </span>
                            </div>

                            ${canRemoveMember ? `
                                <button
                                    type="button"
                                    class="btn-remove-project-member"
                                    data-project-id="${Number(project.project_id)}"
                                    data-member-id="${Number(member.user_id)}"
                                >
                                    <i class="bi bi-person-x"></i>
                                    Remove
                                </button>
                            ` : ""}

                        </div>
                    `;
                }).join("")
                : `
                    <div class="empty-state">
                        <i class="bi bi-people"></i>
                        <p>No project members found.</p>
                    </div>
                `;

            const canAddMember =
                currentUser &&
                ["Admin", "Manager"].includes(currentUser.role_name);

            const canCreateTask =
                currentUser &&
                ["Admin", "Manager", "Team Leader"].includes(currentUser.role_name);

        const canEditProject =
            currentUser &&
            ["Admin", "Manager"].includes(currentUser.role_name);

            const taskAssigneeOptions = members.length > 0
                ? members.map(member => `
                    <option value="${Number(member.user_id)}">
                         ${escapeHTML(member.full_name)}
                         (${escapeHTML(member.role_name || "Member")})
                    </option>
                `).join("")

                : "";

            projectDetailsBody.innerHTML = `
                <div class="details-section">
    <div class="d-flex justify-content-between align-items-center mb-3">
        <h6 class="mb-0">Project Information</h6>

        ${canEditProject ? `
            <button
                type="button"
                class="btn-edit-project"
                data-project-id="${Number(project.project_id)}"
            >
                <i class="bi bi-pencil-square"></i>
                Edit Project
            </button>
        ` : ""}
    </div>

    <p class="project-description">

                    <div class="details-grid">

                        <div class="detail-item">
                            <span>Project Manager</span>
                            <strong>${escapeHTML(project.manager_name || "Not assigned")}</strong>
                        </div>

                        <div class="detail-item">
                            <span>Status</span>
                            <strong>${escapeHTML(project.status || "Unknown")}</strong>
                        </div>

                        <div class="detail-item">
                            <span>Start Date</span>
                            <strong>${escapeHTML(formatDate(project.start_date))}</strong>
                        </div>

                        <div class="detail-item">
                            <span>End Date</span>
                            <strong>${escapeHTML(formatDate(project.end_date))}</strong>
                        </div>

                        <div class="detail-item">
                            <span>Created At</span>
                            <strong>${escapeHTML(formatDate(project.created_at))}</strong>
                        </div>

                        <div class="detail-item">
                            <span>Project ID</span>
                            <strong>#${Number(project.project_id)}</strong>
                        </div>

                    </div>
                </div>

                <div class="details-section">
                    <h6>Team Members (${members.length})</h6>

                    <div class="member-list">
                        ${memberHTML}
                    </div>
                </div>


${canCreateTask ? `
    <div class="details-section">
        <h6>Create New Task</h6>

        <form id="createProjectTaskForm">

            <div class="mb-3">
                <label class="form-label" for="taskTitle">
                    Task Title
                </label>
                <input
                    type="text"
                    id="taskTitle"
                    class="form-control"
                    maxlength="200"
                    placeholder="Enter task title"
                    required
                >
            </div>

            <div class="mb-3">
                <label class="form-label" for="taskDescription">
                    Description
                </label>
                <textarea
                    id="taskDescription"
                    class="form-control"
                    placeholder="Enter task description"
                    rows="3"
                ></textarea>
            </div>

            <div class="details-grid">

                <div class="mb-3">
                    <label class="form-label" for="taskAssignee">
                        Assign To
                    </label>
                    <select
                        id="taskAssignee"
                        class="form-select"
                        required
                    >
                        <option value="">Select project member</option>
                        ${taskAssigneeOptions}
                    </select>
                </div>

                <div class="mb-3">
                    <label class="form-label" for="taskPriority">
                        Priority
                    </label>
                    <select
                        id="taskPriority"
                        class="form-select"
                        required
                    >
                        <option value="Low">Low</option>
                        <option value="Medium" selected>Medium</option>
                        <option value="High">High</option>
                    </select>
                </div>

            </div>

            <div class="mb-3">
                <label class="form-label" for="taskDueDate">
                    Due Date
                </label>
                <input
                    type="date"
                    id="taskDueDate"
                    class="form-control"
                >
            </div>

            <button
                type="submit"
                class="btn-create-project"
                id="createProjectTaskBtn"
                ${members.length === 0 ? "disabled" : ""}
            >
                <i class="bi bi-plus-lg"></i>
                Create Task
            </button>

            <div id="createTaskMessage" class="mt-2"></div>

        </form>
    </div>
` : ""}

<div class="details-section">
    <div class="d-flex justify-content-between align-items-center mb-3">
        <h6 class="mb-0">Project Tasks</h6>
        <button
            type="button"
            class="btn-refresh"
            id="refreshProjectTasksBtn"
        >
            <i class="bi bi-arrow-clockwise"></i>
            Refresh
        </button>
    </div>

    <div id="projectTasksContainer">
        <div class="loading-state">
            <div class="spinner-border text-primary"></div>
            <p>Loading tasks...</p>
        </div>
    </div>
</div>






                ${canAddMember ? `
                    <div class="details-section">
                        <h6>Add Team Member</h6>

                        <form id="addProjectMemberForm">

                            <div class="form-group">
                                <label for="availableMemberSelect">
                                    Select Member
                                </label>

                                <select
                                    id="availableMemberSelect"
                                    class="form-select"
                                    required
                                >
                                    <option value="">Loading members...</option>
                                </select>
                            </div>

                            <button
                                type="submit"
                                class="btn-create-project mt-3"
                                id="addProjectMemberBtn"
                            >
                                <i class="bi bi-person-plus"></i>
                                Add Member
                            </button>

                            <div id="addMemberMessage" class="mt-2"></div>

                        </form>
                    </div>
                ` : ""}
            `;

            if (canAddMember) {
                await loadAvailableMembers(projectId);
            }
            await loadProjectTasks(projectId);

        } catch (error) {
            console.error("Project details error:", error);

            projectDetailsBody.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-exclamation-circle"></i>
                    <h4>Unable to load details</h4>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;
        }
    }

    // =========================================
    // LOAD AVAILABLE PROJECT MEMBERS
    // =========================================

    async function loadAvailableMembers(projectId) {
        const memberSelect = document.getElementById(
            "availableMemberSelect"
        );

        if (!memberSelect) return;

        memberSelect.innerHTML = `
            <option value="">Loading members...</option>
        `;

        memberSelect.disabled = true;

        try {
            const data = await apiRequest(
                `/projects/${projectId}/available-members`
            );

            const availableMembers = Array.isArray(data.members)
                ? data.members
                : [];

            if (availableMembers.length === 0) {
                memberSelect.innerHTML = `
                    <option value="">No available members</option>
                `;
                return;
            }

            memberSelect.innerHTML = `
                <option value="">Select a member</option>

                ${availableMembers.map(member => `
                    <option value="${Number(member.user_id)}">
                        ${escapeHTML(member.full_name)}
                        (${escapeHTML(member.role_name)})
                    </option>
                `).join("")}
            `;

            memberSelect.disabled = false;

        } catch (error) {
            console.error("Available members error:", error);

            memberSelect.innerHTML = `
                <option value="">Unable to load members</option>
            `;
        }
    }


// =========================================
// LOAD PROJECT TASKS
// =========================================


async function loadProjectTasks(projectId) {
    const container = document.getElementById("projectTasksContainer");

    if (!container) return;

    container.innerHTML = `
        <div class="loading-state">
            <div class="spinner-border text-primary"></div>
            <p>Loading tasks...</p>
        </div>
    `;

    try {
        const data = await apiRequest(`/projects/${projectId}/tasks`);

        const tasks = Array.isArray(data.tasks)
            ? data.tasks
            : [];

        if (tasks.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-clipboard-check"></i>
                    <p>No tasks available for you in this project.</p>
                </div>
            `;
            return;
        }


        container.innerHTML = `
            <div class="project-task-list">
                ${tasks.map(task => `
                    <div class="project-task-item" data-task-id="${Number(task.task_id)}">

                        <div class="project-task-header">
                            <strong>${escapeHTML(task.title)}</strong>


${(
    currentUser &&
    (
        ["Admin", "Manager"].includes(currentUser.role_name) ||
        (
            currentUser.role_name === "Team Leader" &&
            Number(task.created_by) === Number(currentUser.user_id)
        ) ||
        (
            currentUser.role_name === "Employee" &&
            Number(task.assigned_to) === Number(currentUser.user_id)
        )
    )
) ? `
    <select
        class="form-select form-select-sm project-task-status-select"
        data-task-id="${Number(task.task_id)}"
        style="width: 145px;"
    >
        ${["Todo", "In Progress", "Completed"].map(status => `
            <option
                value="${status}"
                ${task.status === status ? "selected" : ""}
            >
                ${status}
            </option>
        `).join("")}
    </select>
` : `
    <span class="project-task-status">
        ${escapeHTML(task.status || "Todo")}
    </span>
`}



                        </div>

                        <p class="project-task-description">
                            ${escapeHTML(task.description || "No description")}
                        </p>

                        <div class="project-task-meta">
                            <span>
                                <i class="bi bi-person"></i>
                                ${escapeHTML(task.assigned_to_name || "Not assigned")}
                            </span>

                            <span>
                                <i class="bi bi-flag"></i>
                                ${escapeHTML(task.priority || "Medium")}
                            </span>

                            <span>
                                <i class="bi bi-calendar"></i>
                                ${escapeHTML(formatDate(task.due_date))}
                            </span>
                        </div>

                       ${(
    currentUser &&
    (
        ["Admin", "Manager"].includes(currentUser.role_name) ||
        (
            currentUser.role_name === "Team Leader" &&
            Number(task.created_by) === Number(currentUser.user_id)
        )
    )
) ? `
                            <div class="project-task-actions mt-2">

    <button
        type="button"
        class="btn btn-sm btn-outline-primary btn-edit-project-task"
        data-task-id="${Number(task.task_id)}"
    >
        <i class="bi bi-pencil-square"></i>
        Edit Task
    </button>

    <button
        type="button"
        class="btn btn-sm btn-outline-danger btn-delete-project-task"
        data-task-id="${Number(task.task_id)}"
    >
        <i class="bi bi-trash"></i>
        Delete Task
    </button>

</div>

                        ` : ""}

                    </div>
                `).join("")}
            </div>
        `;

    } catch (error) {
        console.error("Project tasks error:", error);

        container.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-exclamation-circle"></i>
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}


// =========================================
// UPDATE PROJECT TASK STATUS
// =========================================

projectDetailsBody.addEventListener("change", async event => {

    const select = event.target.closest(
        ".project-task-status-select"
    );

    if (!select) return;

    const taskId = Number(select.dataset.taskId);
    const newStatus = select.value;

    if (!Number.isInteger(taskId) || taskId <= 0) {
        return;
    }

    select.disabled = true;

    try {
        const result = await apiRequest(
            `/tasks/${taskId}/status`,
            {
                method: "PATCH",
                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        showMessage(
            projectMessage,
            result.message || "Task status updated successfully.",
            "success"
        );

        await loadProjectTasks(activeProjectId);

    } catch (error) {
        console.error("Task status update error:", error);

        showMessage(
            projectMessage,
            error.message || "Unable to update task status.",
            "error"
        );

        await loadProjectTasks(activeProjectId);
    }
});





// =========================================
// CREATE PROJECT TASK
// =========================================

projectDetailsBody.addEventListener("submit", async event => {
    if (event.target.id !== "createProjectTaskForm") {
        return;
    }

    event.preventDefault();

    const titleInput = document.getElementById("taskTitle");
    const descriptionInput = document.getElementById("taskDescription");
    const assigneeSelect = document.getElementById("taskAssignee");
    const prioritySelect = document.getElementById("taskPriority");
    const dueDateInput = document.getElementById("taskDueDate");

    const submitButton = document.getElementById("createProjectTaskBtn");
    const messageBox = document.getElementById("createTaskMessage");

    const title = titleInput.value.trim();
    const assignedTo = Number(assigneeSelect.value);
    const description = descriptionInput.value.trim();
    const priority = prioritySelect.value;
    const dueDate = dueDateInput.value || null;

    if (title.length === 0 || title.length > 200) {
        showMessage(
            messageBox,
            "Task title is required and must not exceed 200 characters.",
            "error"
        );
        return;
    }

    if (!Number.isInteger(assignedTo) || assignedTo <= 0) {
        showMessage(messageBox, "Please select a project member.", "error");
        return;
    }

    const projectId = activeProjectId;

    if (!Number.isInteger(projectId) || projectId <= 0) {
        showMessage(messageBox, "Invalid project ID.", "error");
        return;
    }

    submitButton.disabled = true;

    submitButton.innerHTML = `
        <span class="spinner-border spinner-border-sm"></span>
        Creating...
    `;

    try {
        const result = await apiRequest(
            `/projects/${projectId}/tasks`,
            {
                method: "POST",
                body: JSON.stringify({
                    title: title,
                    description: description || null,
                    assigned_to: assignedTo,
                    priority: priority,
                    due_date: dueDate
                })
            }
        );

        event.target.reset();

        showMessage(
            messageBox,
            result.message || "Task created successfully.",
            "success"
        );

        await loadProjectTasks(projectId);

    } catch (error) {
        console.error("Task creation error:", error);

        showMessage(messageBox, error.message, "error");

    } finally {
        submitButton.disabled = false;

        submitButton.innerHTML = `
            <i class="bi bi-plus-lg"></i>
            Create Task
        `;
    }
});


// =========================================
// REFRESH PROJECT TASKS
// =========================================

projectDetailsBody.addEventListener("click", async event => {
    const refreshButton = event.target.closest("#refreshProjectTasksBtn");

    if (!refreshButton) return;

    if (activeProjectId) {
        await loadProjectTasks(activeProjectId);
    }
});



// =========================================
// EDIT PROJECT - OPEN EDIT FORM
// =========================================

projectDetailsBody.addEventListener("click", async event => {

    const editButton = event.target.closest(".btn-edit-project");

    if (!editButton) return;

    const projectId = Number(editButton.dataset.projectId);

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return;
    }

    try {
        editButton.disabled = true;
        editButton.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Loading...
        `;

        const data = await apiRequest(`/projects/${projectId}`);
        const project = data.project;

        const projectInfoSection =
            projectDetailsBody.querySelector(".details-section");

        if (!projectInfoSection) {
            throw new Error("Project information section not found.");
        }

        let managerOptions = "";

        if (currentUser.role_name === "Admin") {

            const usersData = await apiRequest("/users");

            const managers = (usersData.users || []).filter(user =>
                user.role_name === "Manager" &&
                Number(user.is_active) === 1
            );

            managerOptions = managers.map(manager => `
                <option
                    value="${Number(manager.user_id)}"
                    ${Number(manager.user_id) === Number(project.manager_id) ? "selected" : ""}
                >
                    ${escapeHTML(manager.full_name)}
                </option>
            `).join("");

        } else {

            managerOptions = `
                <option value="${Number(project.manager_id)}" selected>
                    ${escapeHTML(project.manager_name)}
                </option>
            `;
        }

        const startDate = project.start_date
            ? String(project.start_date).slice(0, 10)
            : "";

        const endDate = project.end_date
            ? String(project.end_date).slice(0, 10)
            : "";

        projectInfoSection.innerHTML = `
            <h6 class="mb-3">Edit Project</h6>

            <form id="editProjectForm" class="project-edit-form">

                <div class="mb-3">
                    <label class="form-label" for="editProjectName">
                        Project Name
                    </label>

                    <input
                        type="text"
                        id="editProjectName"
                        class="form-control"
                        maxlength="150"
                        minlength="3"
                        required
                        value="${escapeHTML(project.project_name)}"
                    >
                </div>

                <div class="mb-3">
                    <label class="form-label" for="editProjectDescription">
                        Description
                    </label>

                    <textarea
                        id="editProjectDescription"
                        class="form-control"
                        rows="3"
                    >${escapeHTML(project.description || "")}</textarea>
                </div>

                <div class="mb-3">
                    <label class="form-label" for="editProjectManager">
                        Project Manager
                    </label>

                    <select
                        id="editProjectManager"
                        class="form-select"
                        required
                        ${currentUser.role_name === "Manager" ? "disabled" : ""}
                    >
                        ${managerOptions}
                    </select>
                </div>

                <div class="row">
                    <div class="col-md-6 mb-3">
                        <label class="form-label" for="editProjectStartDate">
                            Start Date
                        </label>

                        <input
                            type="date"
                            id="editProjectStartDate"
                            class="form-control"
                            value="${escapeHTML(startDate)}"
                        >
                    </div>

                    <div class="col-md-6 mb-3">
                        <label class="form-label" for="editProjectEndDate">
                            End Date
                        </label>

                        <input
                            type="date"
                            id="editProjectEndDate"
                            class="form-control"
                            min="${escapeHTML(startDate)}"
                            value="${escapeHTML(endDate)}"
                        >
                    </div>
                </div>

                <div class="mb-3">
                    <label class="form-label" for="editProjectStatus">
                        Status
                    </label>

                    <select
                        id="editProjectStatus"
                        class="form-select"
                        required
                    >
                        <option value="Planning" ${project.status === "Planning" ? "selected" : ""}>
                            Planning
                        </option>

                        <option value="Active" ${project.status === "Active" ? "selected" : ""}>
                            Active
                        </option>

                        <option value="On Hold" ${project.status === "On Hold" ? "selected" : ""}>
                            On Hold
                        </option>

                        <option value="Completed" ${project.status === "Completed" ? "selected" : ""}>
                            Completed
                        </option>

                    </select>
                </div>

                <div id="editProjectMessage" class="project-message"></div>

                <div class="d-flex gap-2 justify-content-end mt-3">

                    <button
                        type="button"
                        class="btn btn-light"
                        id="cancelEditProjectBtn"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        class="btn btn-primary"
                        id="saveEditProjectBtn"
                    >
                        <i class="bi bi-check-lg"></i>
                        Save Changes
                    </button>

                </div>

            </form>
        `;

        editingProject = true;

    } catch (error) {
        console.error("Edit project form error:", error);
        showMessage(projectMessage, error.message, "error");

        await loadProjectDetails(projectId);
    }
});


// =========================================
// EDIT PROJECT - SAVE AND CANCEL
// =========================================

projectDetailsBody.addEventListener("click", async event => {

    const cancelButton = event.target.closest("#cancelEditProjectBtn");

    if (!cancelButton) return;

    editingProject = false;

    await loadProjectDetails(activeProjectId);
});


projectDetailsBody.addEventListener("submit", async event => {

    if (event.target.id !== "editProjectForm") {
        return;
    }

    event.preventDefault();

    const projectId = activeProjectId;

    const nameInput = document.getElementById("editProjectName");
    const descriptionInput = document.getElementById("editProjectDescription");
    const managerInput = document.getElementById("editProjectManager");
    const startDateInput = document.getElementById("editProjectStartDate");
    const endDateInput = document.getElementById("editProjectEndDate");
    const statusInput = document.getElementById("editProjectStatus");

    const messageBox = document.getElementById("editProjectMessage");
    const saveButton = document.getElementById("saveEditProjectBtn");

    const projectName = nameInput.value.trim();
    const description = descriptionInput.value.trim();
    const managerId = Number(managerInput.value);
    const startDate = startDateInput.value || null;
    const endDate = endDateInput.value || null;
    const status = statusInput.value;

    if (projectName.length < 3 || projectName.length > 150) {
        messageBox.textContent = "Project name must be between 3 and 150 characters.";
        messageBox.className = "project-message error";
        return;
    }

    if (!Number.isInteger(managerId) || managerId <= 0) {
        messageBox.textContent = "Please select a valid Project Manager.";
        messageBox.className = "project-message error";
        return;
    }

    if (startDate && endDate && endDate < startDate) {
        messageBox.textContent = "End Date cannot be before Start Date.";
        messageBox.className = "project-message error";
        return;
    }

    saveButton.disabled = true;
    saveButton.innerHTML = `
        <span class="spinner-border spinner-border-sm"></span>
        Saving...
    `;

    try {

        const result = await apiRequest(`/projects/${projectId}`, {
            method: "PUT",
            body: JSON.stringify({
                project_name: projectName,
                description: description,
                manager_id: managerId,
                start_date: startDate,
                end_date: endDate,
                status: status
            })
        });

        editingProject = false;

        await loadProjectDetails(projectId);
        await loadProjects();

        showMessage(
            projectMessage,
            result.message || "Project updated successfully.",
            "success"
        );

    } catch (error) {

        console.error("Update project error:", error);

        messageBox.textContent = error.message || "Unable to update project.";
        messageBox.className = "project-message error";

        saveButton.disabled = false;
        saveButton.innerHTML = `
            <i class="bi bi-check-lg"></i>
            Save Changes
        `;
    }
});





    // =========================================
    // ADD PROJECT MEMBER
    // =========================================

    projectDetailsBody.addEventListener("submit", async event => {
        if (event.target.id !== "addProjectMemberForm") {
            return;
        }

        event.preventDefault();

        const memberSelect = document.getElementById(
            "availableMemberSelect"
        );

        const addButton = document.getElementById(
            "addProjectMemberBtn"
        );

        const messageBox = document.getElementById(
            "addMemberMessage"
        );

        const userId = Number(memberSelect.value);

        if (!Number.isInteger(userId) || userId <= 0) {
            messageBox.textContent = "Please select a member.";
            messageBox.className = "project-message error";
            return;
        }

        const projectId = activeProjectId;

        if (!Number.isInteger(projectId) || projectId <= 0) {
            messageBox.textContent = "Invalid project ID.";
            messageBox.className = "project-message error";
            return;
        }

        addButton.disabled = true;

        addButton.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Adding...
        `;

        try {
            const result = await apiRequest(
                `/projects/${projectId}/members`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        user_id: userId
                    })
                }
            );

            await loadProjectDetails(projectId);

            showMessage(
                projectMessage,
                result.message || "Member added successfully.",
                "success"
            );

        } catch (error) {
            console.error("Add member error:", error);

            messageBox.textContent = error.message;
            messageBox.className = "project-message error";

            addButton.disabled = false;

            addButton.innerHTML = `
                <i class="bi bi-person-plus"></i>
                Add Member
            `;
        }
    });

    // =========================================
    // REMOVE PROJECT MEMBER
    // =========================================

    projectDetailsBody.addEventListener("click", async event => {
        const removeButton = event.target.closest(
            ".btn-remove-project-member"
        );

        if (!removeButton) return;

        const projectId = Number(removeButton.dataset.projectId);
        const memberId = Number(removeButton.dataset.memberId);

        if (
            !Number.isInteger(projectId) ||
            projectId <= 0 ||
            !Number.isInteger(memberId) ||
            memberId <= 0
        ) {
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to remove this member from the project?"
        );

        if (!confirmed) return;

        removeButton.disabled = true;

        removeButton.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Removing...
        `;

        try {
            const result = await apiRequest(
                `/projects/${projectId}/members/${memberId}`,
                {
                    method: "DELETE"
                }
            );

            await loadProjectDetails(projectId);

            showMessage(
                projectMessage,
                result.message || "Project member removed successfully.",
                "success"
            );

        } catch (error) {
            console.error("Remove project member error:", error);

            removeButton.disabled = false;

            removeButton.innerHTML = `
                <i class="bi bi-person-x"></i>
                Remove
            `;

            showMessage(projectMessage, error.message, "error");
        }
    });



    // =========================================
    // EDIT PROJECT TASK - OPEN FORM
    // =========================================

    projectDetailsBody.addEventListener("click", async event => {

        const editButton = event.target.closest(
            ".btn-edit-project-task"
        );

        if (editButton) {
            const taskId = Number(editButton.dataset.taskId);
            const taskCard = editButton.closest(".project-task-item");

            if (!Number.isInteger(taskId) || taskId <= 0 || !taskCard) {
                return;
            }

            // Avoid opening multiple forms.
            if (taskCard.querySelector(".edit-project-task-form")) {
                return;
            }

            editButton.disabled = true;

            try {
                const [taskData, projectData] = await Promise.all([
                    apiRequest(`/projects/${activeProjectId}/tasks`),
                    apiRequest(`/projects/${activeProjectId}`)
                ]);

                const task = taskData.tasks.find(
                    item => Number(item.task_id) === taskId
                );

                if (!task) {
                    throw new Error("Task not found.");
                }

                const members = Array.isArray(projectData.project.members)
                    ? projectData.project.members
                    : [];

                const dueDate = task.due_date
                    ? new Date(task.due_date).toISOString().slice(0, 10)
                    : "";

                const formHTML = `
                    <form class="edit-project-task-form mt-3"
                          data-task-id="${taskId}">

                        <div class="mb-2">
                            <label class="form-label">Task Title</label>
                            <input
                                type="text"
                                class="form-control edit-task-title"
                                value="${escapeHTML(task.title || "")}"
                                maxlength="200"
                                required
                            >
                        </div>

                        <div class="mb-2">
                            <label class="form-label">Description</label>
                            <textarea
                                class="form-control edit-task-description"
                                rows="3"
                            >${escapeHTML(task.description || "")}</textarea>
                        </div>

                        <div class="mb-2">
                            <label class="form-label">Priority</label>
                            <select class="form-select edit-task-priority">
                                ${["Low", "Medium", "High"].map(priority => `
                                    <option value="${priority}"
                                        ${task.priority === priority ? "selected" : ""}>
                                        ${priority}
                                    </option>
                                `).join("")}
                            </select>
                        </div>

                        <div class="mb-2">
                            <label class="form-label">Due Date</label>
                            <input
                                type="date"
                                class="form-control edit-task-due-date"
                                value="${dueDate}"
                            >
                        </div>

                        <div class="mb-3">
                            <label class="form-label">Assign To</label>
                            <select class="form-select edit-task-assignee" required>
                                ${members.map(member => `
                                    <option
                                        value="${Number(member.user_id)}"
                                        ${Number(member.user_id) === Number(task.assigned_to) ? "selected" : ""}
                                    >
                                        ${escapeHTML(member.full_name)}
                                        (${escapeHTML(member.role_name || "Member")})
                                    </option>
                                `).join("")}
                            </select>
                        </div>

                        <button type="submit" class="btn btn-primary btn-sm">
                            <i class="bi bi-check-lg"></i> Save Changes
                        </button>

                        <button type="button"
                                class="btn btn-secondary btn-sm btn-cancel-edit-task">
                            Cancel
                        </button>

                        <div class="edit-task-message mt-2"></div>

                    </form>
                `;

                taskCard.insertAdjacentHTML("beforeend", formHTML);

            } catch (error) {
                console.error("Open edit task error:", error);
                showMessage(projectMessage, error.message, "error");
                editButton.disabled = false;
            }

            return;
        }

        // Cancel edit form
        const cancelButton = event.target.closest(
            ".btn-cancel-edit-task"
        );

        if (cancelButton) {
            const taskCard = cancelButton.closest(".project-task-item");

            if (taskCard) {
                taskCard.querySelector(".edit-project-task-form")?.remove();

                const editButton = taskCard.querySelector(
                    ".btn-edit-project-task"
                );

                if (editButton) {
                    editButton.disabled = false;
                }
            }
        }
    });



    // =========================================
    // SAVE EDITED PROJECT TASK
    // =========================================

    projectDetailsBody.addEventListener("submit", async event => {

        const form = event.target.closest(".edit-project-task-form");

        if (!form) return;

        event.preventDefault();

        const taskId = Number(form.dataset.taskId);
        const saveButton = form.querySelector('button[type="submit"]');
        const messageBox = form.querySelector(".edit-task-message");

        const title = form.querySelector(".edit-task-title").value.trim();
        const description = form.querySelector(".edit-task-description").value;
        const priority = form.querySelector(".edit-task-priority").value;
        const dueDate = form.querySelector(".edit-task-due-date").value;
        const assignedTo = Number(
            form.querySelector(".edit-task-assignee").value
        );

        if (!title || !Number.isInteger(taskId) || taskId <= 0 ||
            !Number.isInteger(assignedTo) || assignedTo <= 0) {
            showMessage(messageBox, "Please enter valid task details.", "error");
            return;
        }

        saveButton.disabled = true;
        saveButton.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Saving...
        `;

        try {
            const result = await apiRequest(`/tasks/${taskId}`, {
                method: "PUT",
                body: JSON.stringify({
                    title,
                    description,
                    priority,
                    due_date: dueDate || null,
                    assigned_to: assignedTo
                })
            });

            await loadProjectTasks(activeProjectId);

            showMessage(
                projectMessage,
                result.message || "Task updated successfully.",
                "success"
            );

        } catch (error) {
            console.error("Save edited task error:", error);

            showMessage(messageBox, error.message, "error");

            saveButton.disabled = false;
            saveButton.innerHTML = `
                <i class="bi bi-check-lg"></i> Save Changes
            `;
        }
    });




    // =========================================
    // DELETE PROJECT TASK
    // =========================================

    projectDetailsBody.addEventListener("click", async event => {

        const deleteButton = event.target.closest(
            ".btn-delete-project-task"
        );

        if (!deleteButton) return;

        const taskId = Number(deleteButton.dataset.taskId);

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to delete this task?\n\nThis action cannot be undone."
        );

        if (!confirmed) return;

        deleteButton.disabled = true;

        deleteButton.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Deleting...
        `;

        try {
            const result = await apiRequest(
                `/tasks/${taskId}`,
                {
                    method: "DELETE"
                }
            );

            await loadProjectTasks(activeProjectId);

            showMessage(
                projectMessage,
                result.message || "Task deleted successfully.",
                "success"
            );

        } catch (error) {
            console.error("Delete task error:", error);

            deleteButton.disabled = false;

            deleteButton.innerHTML = `
                <i class="bi bi-trash"></i>
                Delete Task
            `;

            showMessage(projectMessage, error.message, "error");
        }
    });


    // =========================================
    // PROJECT CARD CLICK EVENTS
    // =========================================

    projectList.addEventListener("click", async event => {

        // ARCHIVE PROJECT

        const archiveButton = event.target.closest(".btn-archive-project");

        if (archiveButton) {
            const projectId = Number(archiveButton.dataset.projectId);

            if (!Number.isInteger(projectId) || projectId <= 0) {
                return;
            }

            const project = projects.find(
                item => Number(item.project_id) === projectId
            );

            const projectName = project
                ? project.project_name
                : `Project #${projectId}`;

            const confirmed = window.confirm(
                `Are you sure you want to archive "${projectName}"?\n\nIt will be hidden from the active projects list. Its tasks and members will remain in the system.`
            );

            if (!confirmed) return;

            archiveButton.disabled = true;

            archiveButton.innerHTML = `
                <span class="spinner-border spinner-border-sm"></span>
                Archiving...
            `;

            try {
                const result = await apiRequest(
                    `/projects/${projectId}/archive`,
                    {
                        method: "PATCH"
                    }
                );

                await loadProjects();

                showMessage(
                    projectMessage,
                    result.message || "Project archived successfully.",
                    "success"
                );

            } catch (error) {
                console.error("Project archive error:", error);

                archiveButton.disabled = false;

                archiveButton.innerHTML = `
                    <i class="bi bi-archive"></i>
                    Archive
                `;

                showMessage(projectMessage, error.message, "error");
            }

            return;
        }

        // VIEW PROJECT DETAILS

        const viewButton = event.target.closest(".btn-view-project");

        if (!viewButton) return;

        const projectId = Number(viewButton.dataset.projectId);

        if (!Number.isInteger(projectId) || projectId <= 0) {
            return;
        }

        loadProjectDetails(projectId);
    });

    // =========================================
    // LOAD MANAGERS
    // =========================================

    async function loadManagers() {
        projectManagerSelect.innerHTML = `
            <option value="">Loading managers...</option>
        `;

        projectManagerSelect.disabled = true;

        if (currentUser.role_name === "Manager") {
            activeManagerId = Number(currentUser.user_id);

            projectManagerSelect.innerHTML = `
                <option value="${activeManagerId}">
                    ${escapeHTML(currentUser.full_name)} (You)
                </option>
            `;

            projectManagerSelect.value = String(activeManagerId);
            projectManagerSelect.disabled = true;

            return;
        }

        try {
            const data = await apiRequest("/users");

            const managers = (data.users || []).filter(user => {
                return (
                    user.role_name === "Manager" &&
                    Number(user.is_active) === 1
                );
            });

            if (managers.length === 0) {
                projectManagerSelect.innerHTML = `
                    <option value="">No active managers available</option>
                `;
                return;
            }

            projectManagerSelect.innerHTML = `
                <option value="">Select Project Manager</option>

                ${managers.map(manager => `
                    <option value="${Number(manager.user_id)}">
                        ${escapeHTML(manager.full_name)}
                    </option>
                `).join("")}
            `;

            projectManagerSelect.disabled = false;

        } catch (error) {
            console.error("Manager loading error:", error);

            projectManagerSelect.innerHTML = `
                <option value="">Unable to load managers</option>
            `;

            showMessage(createProjectMessage, error.message, "error");
        }
    }

    // =========================================
    // OPEN CREATE PROJECT MODAL
    // =========================================

    createProjectBtn.addEventListener("click", async () => {
        if (!currentUser) return;

        createProjectForm.reset();
        clearMessage(createProjectMessage);

        projectManagerSelect.disabled = false;

        createProjectModal.show();

        await loadManagers();
    });

    // =========================================
    // CREATE PROJECT
    // =========================================

    createProjectForm.addEventListener("submit", async event => {
        event.preventDefault();

        clearMessage(createProjectMessage);

        const projectName = projectNameInput.value.trim();
        const description = projectDescriptionInput.value.trim();
        const managerId = Number(projectManagerSelect.value);
        const startDate = projectStartDateInput.value || null;
        const endDate = projectEndDateInput.value || null;
        const status = projectStatusSelect.value;

        if (projectName.length < 3 || projectName.length > 150) {
            showMessage(
                createProjectMessage,
                "Project name must contain 3 to 150 characters.",
                "error"
            );
            return;
        }

        if (!Number.isInteger(managerId) || managerId <= 0) {
            showMessage(
                createProjectMessage,
                "Please select a valid project manager.",
                "error"
            );
            return;
        }

        if (startDate && endDate && endDate < startDate) {
            showMessage(
                createProjectMessage,
                "End date cannot be earlier than start date.",
                "error"
            );
            return;
        }

        submitProjectBtn.disabled = true;

        submitProjectBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Creating...
        `;

        try {
            const result = await apiRequest("/projects", {
                method: "POST",
                body: JSON.stringify({
                    project_name: projectName,
                    description: description || null,
                    manager_id: managerId,
                    start_date: startDate,
                    end_date: endDate,
                    status: status
                })
            });

            showMessage(
                createProjectMessage,
                result.message || "Project created successfully.",
                "success"
            );

            await loadProjects();

            setTimeout(() => {
                createProjectModal.hide();
                createProjectForm.reset();
                clearMessage(createProjectMessage);
            }, 1000);

        } catch (error) {
            console.error("Project creation error:", error);

            showMessage(createProjectMessage, error.message, "error");

        } finally {
            submitProjectBtn.disabled = false;

            submitProjectBtn.innerHTML = `
                <i class="bi bi-plus-lg"></i>
                Create Project
            `;
        }
    });

    // =========================================
    // REFRESH PROJECTS
    // =========================================

    refreshProjectsBtn.addEventListener("click", loadProjects);

    // =========================================
    // INITIALIZE PAGE
    // =========================================

    async function initializePage() {
        const userLoaded = await loadCurrentUser();

        if (!userLoaded) return;

        await loadProjects();
    }

    initializePage();

});
