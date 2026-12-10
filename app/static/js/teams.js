
document.addEventListener("DOMContentLoaded", () => {

    // =========================================
    // ELEMENTS
    // =========================================

    const teamList = document.getElementById("teamList");
    const teamSearch = document.getElementById("teamSearch");
    const teamStatusFilter = document.getElementById("teamStatusFilter");

    const totalTeams = document.getElementById("totalTeams");
    const totalMembers = document.getElementById("totalMembers");
    const teamResultCount = document.getElementById("teamResultCount");

    const createTeamBtn = document.getElementById("createTeamBtn");
    const createTeamForm = document.getElementById("createTeamForm");
    const teamName = document.getElementById("teamName");
    const teamDescription = document.getElementById("teamDescription");
    const createTeamLeader = document.getElementById("createTeamLeader");
    const submitTeamBtn = document.getElementById("submitTeamBtn");

    const teamMessage = document.getElementById("teamMessage");
    const createTeamMessage = document.getElementById("createTeamMessage");

    const teamDetailsModalElement = document.getElementById("teamDetailsModal");
    const createTeamModalElement = document.getElementById("createTeamModal");
    const addTeamMemberModalElement = document.getElementById("addTeamMemberModal");

    const teamDetailsModal = new bootstrap.Modal(teamDetailsModalElement);
    const createTeamModal = new bootstrap.Modal(createTeamModalElement);
    const addTeamMemberModal = new bootstrap.Modal(addTeamMemberModalElement);

    const detailsTeamName = document.getElementById("detailsTeamName");
    const detailsTeamDescription = document.getElementById("detailsTeamDescription");
    const teamDetailsBody = document.getElementById("teamDetailsBody");
    const teamDetailsMessage = document.getElementById("teamDetailsMessage");

    const teamMembersList = document.getElementById("teamMembersList");
    const addTeamMemberBtn = document.getElementById("addTeamMemberBtn");

    const teamLeaderSection = document.getElementById("teamLeaderSection");
    const teamLeaderSelect = document.getElementById("teamLeaderSelect");
    const assignTeamLeaderBtn = document.getElementById("assignTeamLeaderBtn");

    const addTeamMemberForm = document.getElementById("addTeamMemberForm");
    const teamMemberSelect = document.getElementById("teamMemberSelect");
    const addMemberMessage = document.getElementById("addMemberMessage");
    const submitTeamMemberBtn = document.getElementById("submitTeamMemberBtn");


    // =========================================
    // STATE
    // =========================================

    let allTeams = [];
    let allUsers = [];

    let currentUserId = null;
    let currentUserRole = "";

    let activeTeamId = null;
    let activeTeamMembers = [];

    let canManageTeams = false;


    // =========================================
    // HELPERS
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

    function showMessage(element, message, type = "success") {
        element.textContent = message;
        element.className = `team-message ${type}`;
        element.hidden = false;
    }

    function hideMessage(element) {
        element.hidden = true;
        element.textContent = "";
    }

    async function apiRequest(url, options = {}) {

        const response = await fetch(url, {
            ...options,
            headers: {
                "Accept": "application/json",
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers
            }
        });

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = "/login";
            throw new Error("Session expired. Please login again.");
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Something went wrong.");
        }

        return data;
    }

    function getInitials(name) {
        return String(name || "U")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(part => part.charAt(0).toUpperCase())
            .join("");
    }


    // =========================================
    // LOAD CURRENT USER
    // =========================================

    async function loadCurrentUser() {

        const data = await apiRequest("/dashboard");

        const user = data.user;

        currentUserId = Number(user.user_id);
        currentUserRole = user.role_name;

        canManageTeams = ["Admin", "Manager"].includes(currentUserRole);

        createTeamBtn.hidden = !canManageTeams;
        addTeamMemberBtn.hidden = !canManageTeams;
        teamLeaderSection.hidden = !canManageTeams;
    }


    // =========================================
    // LOAD USERS
    // =========================================

    async function loadUsers() {

        const data = await apiRequest("/users");

        allUsers = (data.users || []).filter(user =>
            Number(user.is_active) === 1
        );

        populateTeamLeaderDropdowns();
    }

    function populateTeamLeaderDropdowns() {

        const leaders = allUsers.filter(user =>
            user.role_name === "Team Leader"
        );

        const leaderOptions = leaders.map(user => `
            <option value="${Number(user.user_id)}">
                ${escapeHTML(user.full_name)}
            </option>
        `).join("");

        createTeamLeader.innerHTML = `
            <option value="">No Team Leader</option>
            ${leaderOptions}
        `;

        teamLeaderSelect.innerHTML = `
            <option value="">Select Team Leader</option>
            ${leaderOptions}
        `;
    }


    // =========================================
    // LOAD TEAMS
    // =========================================

    async function loadTeams() {

        teamList.innerHTML = `
            <div class="team-loading">
                <div class="spinner-border text-primary"></div>
                <p>Loading teams...</p>
            </div>
        `;

        try {

            const data = await apiRequest("/teams");

            allTeams = data.teams || [];

            renderTeams();

        } catch (error) {

            teamList.innerHTML = `
                <div class="team-empty">
                    <i class="bi bi-exclamation-circle"></i>
                    ${escapeHTML(error.message)}
                </div>
            `;
        }
    }


    // =========================================
    // RENDER TEAMS
    // =========================================

    function renderTeams() {

       const search = teamSearch.value.trim().toLowerCase();
    const status = teamStatusFilter.value;

    const filteredTeams = allTeams.filter(team => {

        const matchesSearch =
        String(team.team_name || "").toLowerCase().includes(search) ||
        String(team.team_leader_name || "").toLowerCase().includes(search);

        const isActive = Number(team.is_active) === 1;

        const matchesStatus =
        status === "all" ||
        (status === "active" && isActive) ||
        (status === "inactive" && !isActive);

        return matchesSearch && matchesStatus;
    });

        const memberCount = allTeams.reduce(
            (sum, team) => sum + Number(team.total_members || 0),
            0
        );

        totalTeams.textContent = allTeams.length;
        totalMembers.textContent = memberCount;

        teamResultCount.textContent =
            `${filteredTeams.length} ${filteredTeams.length === 1 ? "Team" : "Teams"}`;

        if (filteredTeams.length === 0) {

            teamList.innerHTML = `
                <div class="team-empty">
                    <i class="bi bi-people"></i>
                    <strong>No Teams Found</strong>
                    <p>No teams match your search.</p>
                </div>
            `;

            return;
        }

        teamList.innerHTML = filteredTeams.map(team => `

            <div class="team-card">

                <div class="team-card-header">

                    <div class="team-card-icon">
                        <i class="bi bi-people-fill"></i>
                    </div>

                    <div class="team-card-title">
                        <h5>${escapeHTML(team.team_name)}</h5>
                        <span>Team ID: #${Number(team.team_id)}</span>
                    </div>

                </div>

                <div class="team-card-description">
                    ${escapeHTML(team.description || "No description available.")}
                </div>

                <div class="team-card-info">

                    <div class="team-leader-info">
                        Team Leader
                        <strong>
                            ${escapeHTML(team.team_leader_name || "Not Assigned")}
                        </strong>
                    </div>

                    <div class="team-members-info">
                        Members
                        <strong>${Number(team.total_members || 0)}</strong>
                    </div>

                    <button
                        type="button"
                        class="btn-view-team"
                        data-team-id="${Number(team.team_id)}"
                    >
                        View Details
                    </button>

           ${canManageTeams &&
                (currentUserRole === "Admin" ||
                 Number(team.created_by) === currentUserId) ? `
                ${Number(team.is_active) === 1 ? `
                    <button
                            type="button"
                            class="btn-deactivate-team"
                            data-team-id="${Number(team.team_id)}"
                       >
                            <i class="bi bi-archive"></i>
                            Deactivate
                    </button>
                    ` : `
                    <button
                            type="button"
                            class="btn-restore-team"
                            data-team-id="${Number(team.team_id)}"
                    >
                            <i class="bi bi-arrow-counterclockwise"></i>
                            Restore
                    </button>
                  `}
           ` : ""}

                </div>

            </div>

        `).join("");
    }


    // =========================================
    // VIEW TEAM DETAILS
    // =========================================

    async function viewTeamDetails(teamId) {

        activeTeamId = teamId;

        hideMessage(teamDetailsMessage);

        detailsTeamName.textContent = "Loading...";
        detailsTeamDescription.textContent = "";
        teamDetailsBody.innerHTML = "";
        teamMembersList.innerHTML = `
            <div class="team-loading">Loading members...</div>
        `;

        teamDetailsModal.show();

        try {

            const [teamData, memberData] = await Promise.all([
                apiRequest(`/teams/${teamId}`),
                apiRequest(`/teams/${teamId}/members`)
            ]);

            const team = teamData.team;
            activeTeamMembers = memberData.members || [];

            detailsTeamName.textContent = team.team_name;
            detailsTeamDescription.textContent =
                team.description || "Team information";

            teamDetailsBody.innerHTML = `

                <div class="team-detail-grid">

                    <div class="team-detail-item">
                        <span>Team ID</span>
                        <strong>#${Number(team.team_id)}</strong>
                    </div>

                    <div class="team-detail-item">
                        <span>Total Members</span>
                        <strong>${Number(team.total_members || 0)}</strong>
                    </div>

                    <div class="team-detail-item">
                        <span>Team Leader</span>
                        <strong>${escapeHTML(team.team_leader_name || "Not Assigned")}</strong>
                    </div>

                    <div class="team-detail-item">
                        <span>Created At</span>
                        <strong>${escapeHTML(formatDate(team.created_at))}</strong>
                    </div>

                </div>
            `;

            renderTeamMembers();

            if (canManageTeams) {
                teamLeaderSelect.value = team.team_leader_id || "";
            }

        } catch (error) {

            teamDetailsBody.innerHTML = "";
            teamMembersList.innerHTML = "";

            showMessage(teamDetailsMessage, error.message, "danger");
        }
    }


    // =========================================
    // RENDER TEAM MEMBERS
    // =========================================

    function renderTeamMembers() {

        if (activeTeamMembers.length === 0) {

            teamMembersList.innerHTML = `
                <div class="team-empty">
                    <i class="bi bi-person"></i>
                    No members in this team.
                </div>
            `;

            return;
        }

        teamMembersList.innerHTML = activeTeamMembers.map(member => {

            const canRemove =
                canManageTeams &&
                Number(member.user_id) !== Number(
                    allTeams.find(team => Number(team.team_id) === activeTeamId)?.team_leader_id
                );

            return `

                <div class="team-member-row">

                    <div class="team-member-avatar">
                        ${escapeHTML(getInitials(member.full_name))}
                    </div>

                    <div class="team-member-info">
                        <strong>${escapeHTML(member.full_name)}</strong>
                        <span>${escapeHTML(member.email)}</span>
                    </div>

                    <span class="team-member-role">
                        ${escapeHTML(member.role_name)}
                    </span>

                    ${canRemove ? `
                        <button
                            type="button"
                            class="btn-remove-team-member"
                            data-user-id="${Number(member.user_id)}"
                        >
                            <i class="bi bi-trash"></i>
                            Remove
                        </button>
                    ` : ""}

                </div>

            `;

        }).join("");
    }


    // =========================================
    // CREATE TEAM
    // =========================================

    createTeamBtn.addEventListener("click", () => {

        createTeamForm.reset();
        hideMessage(createTeamMessage);

        createTeamModal.show();
    });

    createTeamForm.addEventListener("submit", async event => {

        event.preventDefault();

        const name = teamName.value.trim();

        if (!name) {
            showMessage(createTeamMessage, "Team name is required.", "danger");
            return;
        }

        submitTeamBtn.disabled = true;
        submitTeamBtn.textContent = "Creating...";

        try {

            const data = await apiRequest("/teams", {
                method: "POST",
                body: JSON.stringify({
                    team_name: name,
                    description: teamDescription.value.trim(),
                    team_leader_id: createTeamLeader.value
                        ? Number(createTeamLeader.value)
                        : null
                })
            });

            createTeamModal.hide();

            await loadTeams();

            showMessage(
                teamMessage,
                data.message || "Team created successfully.",
                "success"
            );

        } catch (error) {

            showMessage(createTeamMessage, error.message, "danger");

        } finally {

            submitTeamBtn.disabled = false;
            submitTeamBtn.textContent = "Create Team";
        }
    });


    // =========================================
    // ADD TEAM MEMBER
    // =========================================

    addTeamMemberBtn.addEventListener("click", () => {

        addTeamMemberForm.reset();
        hideMessage(addMemberMessage);

        const currentMemberIds = activeTeamMembers.map(member =>
            Number(member.user_id)
        );

        const availableUsers = allUsers.filter(user =>
            !currentMemberIds.includes(Number(user.user_id))
        );

        teamMemberSelect.innerHTML = `
            <option value="">Select a user</option>
            ${availableUsers.map(user => `
                <option value="${Number(user.user_id)}">
                    ${escapeHTML(user.full_name)} (${escapeHTML(user.role_name)})
                </option>
            `).join("")}
        `;

        addTeamMemberModal.show();
    });


    addTeamMemberForm.addEventListener("submit", async event => {

        event.preventDefault();

        const userId = Number(teamMemberSelect.value);

        if (!userId || !activeTeamId) {
            showMessage(addMemberMessage, "Please select a user.", "danger");
            return;
        }

        submitTeamMemberBtn.disabled = true;
        submitTeamMemberBtn.textContent = "Adding...";

        try {

            const data = await apiRequest(
                `/teams/${activeTeamId}/members`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        user_id: userId
                    })
                }
            );

            addTeamMemberModal.hide();

            await viewTeamDetails(activeTeamId);
            await loadTeams();

            showMessage(
                teamDetailsMessage,
                data.message || "Member added successfully.",
                "success"
            );

        } catch (error) {

            showMessage(addMemberMessage, error.message, "danger");

        } finally {

            submitTeamMemberBtn.disabled = false;
            submitTeamMemberBtn.textContent = "Add Member";
        }
    });


    // =========================================
    // REMOVE TEAM MEMBER
    // =========================================

    teamMembersList.addEventListener("click", async event => {

        const button = event.target.closest(".btn-remove-team-member");

        if (!button || button.disabled) return;

        const userId = Number(button.dataset.userId);

        if (!activeTeamId || !userId) return;

        const confirmed = window.confirm(
            "Are you sure you want to remove this member from the team?"
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Removing...";

        try {

            const data = await apiRequest(
                `/teams/${activeTeamId}/members/${userId}`,
                {
                    method: "DELETE"
                }
            );

            await viewTeamDetails(activeTeamId);
            await loadTeams();

            showMessage(
                teamDetailsMessage,
                data.message || "Member removed successfully.",
                "success"
            );

        } catch (error) {

            showMessage(teamDetailsMessage, error.message, "danger");
            button.disabled = false;
            button.textContent = "Remove";
        }
    });


    // =========================================
    // ASSIGN TEAM LEADER
    // =========================================

    assignTeamLeaderBtn.addEventListener("click", async () => {

        const leaderId = Number(teamLeaderSelect.value);

        if (!activeTeamId || !leaderId) {
            showMessage(
                teamDetailsMessage,
                "Please select a Team Leader.",
                "danger"
            );
            return;
        }

        assignTeamLeaderBtn.disabled = true;
        assignTeamLeaderBtn.textContent = "Assigning...";

        try {

            const data = await apiRequest(
                `/teams/${activeTeamId}/leader`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        team_leader_id: leaderId
                    })
                }
            );

            await viewTeamDetails(activeTeamId);
            await loadTeams();

            showMessage(
                teamDetailsMessage,
                data.message || "Team Leader assigned successfully.",
                "success"
            );

        } catch (error) {

            showMessage(teamDetailsMessage, error.message, "danger");

        } finally {

            assignTeamLeaderBtn.disabled = false;
            assignTeamLeaderBtn.textContent = "Assign";
        }
    });


    // =========================================
    // SEARCH
    // =========================================

    teamSearch.addEventListener("input", renderTeams);
    teamStatusFilter.addEventListener("change", renderTeams);


    // =========================================
    // TEAM CARD CLICK
    // =========================================

    teamList.addEventListener("click", event => {

        const button = event.target.closest(".btn-view-team");

        if (!button) return;

        const teamId = Number(button.dataset.teamId);

        if (teamId) {
            viewTeamDetails(teamId);
        }
    });


    // =========================================
    // DATE FORMAT
    // =========================================

    function formatDate(value) {

        if (!value) return "N/A";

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


// =========================================
// DEACTIVATE / RESTORE TEAM
// =========================================

teamList.addEventListener("click", async event => {

    const deactivateButton = event.target.closest(".btn-deactivate-team");
    const restoreButton = event.target.closest(".btn-restore-team");

    const button = deactivateButton || restoreButton;

    if (!button || button.disabled) return;

    const teamId = Number(button.dataset.teamId);

    if (!teamId) return;

    const isRestore = Boolean(restoreButton);

    const action = isRestore ? "restore" : "deactivate";

    const confirmed = window.confirm(
        isRestore
            ? "Are you sure you want to restore this team?"
            : "Are you sure you want to deactivate this team?"
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = isRestore ? "Restoring..." : "Deactivating...";

    try {

        const data = await apiRequest(
            `/teams/${teamId}/${action}`,
            {
                method: "PATCH"
            }
        );

        await loadTeams();

        showMessage(
            teamMessage,
            data.message,
            "success"
        );

    } catch (error) {

        showMessage(
            teamMessage,
            error.message,
            "danger"
        );

        button.disabled = false;
    }
});



    // =========================================
    // INITIALIZE
    // =========================================

    async function initializeTeamsPage() {

        try {

            await loadCurrentUser();
            await loadUsers();
            await loadTeams();

        } catch (error) {

            teamList.innerHTML = `
                <div class="team-empty">
                    <i class="bi bi-exclamation-circle"></i>
                    ${escapeHTML(error.message)}
                </div>
            `;
        }
    }

    initializeTeamsPage();

});
