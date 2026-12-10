
document.addEventListener("DOMContentLoaded", () => {

    const archivedProjectList = document.getElementById("archivedProjectList");
    const archivedSearch = document.getElementById("archivedSearch");
    const archivedCount = document.getElementById("archivedCount");
    const archivedResultCount = document.getElementById("archivedResultCount");
    const archivedMessage = document.getElementById("archivedMessage");
    const refreshArchivedBtn = document.getElementById("refreshArchivedBtn");

    let archivedProjects = [];

    // ==========================================
    // 1. ESCAPE HTML
    // ==========================================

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


    // ==========================================
    // 2. FORMAT DATE
    // ==========================================

    function formatDate(value) {

        if (!value) {
            return "Not specified";
        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Not specified";
        }

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }


    // ==========================================
    // 3. SHOW MESSAGE
    // ==========================================

    function showMessage(message, type = "success") {

        archivedMessage.textContent = message;
        archivedMessage.className = `archived-message ${type}`;
    }


    function clearMessage() {

        archivedMessage.textContent = "";
        archivedMessage.className = "archived-message";
    }


    // ==========================================
    // 4. API REQUEST
    // ==========================================

    async function apiRequest(url, options = {}) {

        const response = await fetch(url, {
            ...options,
            credentials: "same-origin",
            headers: {
                ...(options.headers || {})
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Something went wrong.");
        }

        return data;
    }


    // ==========================================
    // 5. LOAD ARCHIVED PROJECTS
    // ==========================================

    async function loadArchivedProjects() {

        archivedProjectList.innerHTML = `
            <div class="loading-state">
                <div class="spinner-border text-primary" role="status"></div>
                <p>Loading archived projects...</p>
            </div>
        `;

        archivedResultCount.textContent = "Loading archived projects...";

        try {

            const data = await apiRequest("/projects/archived");

            archivedProjects = Array.isArray(data.projects)
                ? data.projects
                : [];

            archivedCount.textContent = data.total_projects ?? archivedProjects.length;

            renderArchivedProjects();

        } catch (error) {

            archivedProjects = [];
            archivedCount.textContent = "0";

            archivedProjectList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-exclamation-circle"></i>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

            archivedResultCount.textContent = "Unable to load archived projects.";

            showMessage(error.message, "error");
        }
    }


    // ==========================================
    // 6. RENDER ARCHIVED PROJECTS
    // ==========================================

    function renderArchivedProjects() {

        const searchTerm = archivedSearch.value.trim().toLowerCase();

        const filteredProjects = archivedProjects.filter(project => {

            const projectName = String(project.project_name ?? "").toLowerCase();
            const managerName = String(project.manager_name ?? "").toLowerCase();
            const description = String(project.description ?? "").toLowerCase();

            return (
                projectName.includes(searchTerm) ||
                managerName.includes(searchTerm) ||
                description.includes(searchTerm)
            );
        });

        archivedResultCount.textContent =
            `Showing ${filteredProjects.length} of ${archivedProjects.length} archived projects`;

        if (filteredProjects.length === 0) {

            archivedProjectList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-archive"></i>
                    <h5>No archived projects found</h5>
                    <p>
                        ${searchTerm
                            ? "Try another search term."
                            : "There are currently no archived projects."}
                    </p>
                </div>
            `;

            return;
        }

        archivedProjectList.innerHTML = filteredProjects.map(project => {

            const projectId = Number(project.project_id);

            return `
                <article class="archived-card">

                    <div class="archived-card-header">

                        <h4>${escapeHTML(project.project_name)}</h4>

                        <span class="archived-badge">
                            <i class="bi bi-archive"></i>
                            Archived
                        </span>

                    </div>

                    <p class="archived-description">
                        ${project.description
                            ? escapeHTML(project.description)
                            : "No project description available."}
                    </p>

                    <div class="archived-meta">

                        <div>
                            <span>Project Manager</span>
                            <strong>${escapeHTML(project.manager_name)}</strong>
                        </div>

                        <div>
                            <span>Manager Email</span>
                            <strong>${escapeHTML(project.manager_email)}</strong>
                        </div>

                        <div>
                            <span>Created Date</span>
                            <strong>${escapeHTML(formatDate(project.created_at))}</strong>
                        </div>

                        <div>
                            <span>Project ID</span>
                            <strong>#${projectId}</strong>
                        </div>

                    </div>

                    <div class="archived-card-footer">

                        <span class="archived-status">
                            Status: ${escapeHTML(project.status)}
                        </span>

                        <button
                            type="button"
                            class="btn-restore-project"
                            data-project-id="${projectId}"
                        >
                            <i class="bi bi-arrow-counterclockwise"></i>
                            Restore Project
                        </button>

                    </div>

                </article>
            `;

        }).join("");
    }


    // ==========================================
    // 7. SEARCH PROJECTS
    // ==========================================

    archivedSearch.addEventListener("input", () => {
        renderArchivedProjects();
    });


    // ==========================================
    // 8. RESTORE PROJECT
    // ==========================================

    archivedProjectList.addEventListener("click", async event => {

        const restoreButton = event.target.closest(".btn-restore-project");

        if (!restoreButton) {
            return;
        }

        const projectId = Number(restoreButton.dataset.projectId);

        if (!Number.isSafeInteger(projectId) || projectId <= 0) {
            showMessage("Invalid project ID.", "error");
            return;
        }

        const project = archivedProjects.find(
            item => Number(item.project_id) === projectId
        );

        if (!project) {
            showMessage("Project not found.", "error");
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to restore "${project.project_name}"?`
        );

        if (!confirmed) {
            return;
        }

        restoreButton.disabled = true;

        restoreButton.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Restoring...
        `;

        try {

            const data = await apiRequest(
                `/projects/${projectId}/restore`,
                {
                    method: "PATCH"
                }
            );

            archivedProjects = archivedProjects.filter(
                item => Number(item.project_id) !== projectId
            );

            archivedCount.textContent = archivedProjects.length;

            renderArchivedProjects();

            showMessage(
                data.message || "Project restored successfully.",
                "success"
            );

        } catch (error) {

            restoreButton.disabled = false;

            restoreButton.innerHTML = `
                <i class="bi bi-arrow-counterclockwise"></i>
                Restore Project
            `;

            showMessage(error.message, "error");
        }

    });


    // ==========================================
    // 9. REFRESH BUTTON
    // ==========================================

    refreshArchivedBtn.addEventListener("click", async () => {

        clearMessage();

        refreshArchivedBtn.disabled = true;

        refreshArchivedBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Refreshing...
        `;

        await loadArchivedProjects();

        refreshArchivedBtn.disabled = false;

        refreshArchivedBtn.innerHTML = `
            <i class="bi bi-arrow-clockwise"></i>
            Refresh
        `;
    });


    // ==========================================
    // 10. INITIALIZE PAGE
    // ==========================================

    loadArchivedProjects();

});
