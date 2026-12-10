
document.addEventListener("DOMContentLoaded", function () {

    const reportsList = document.getElementById("reportsList");
    const totalReports = document.getElementById("totalReports");
    const openCount = document.getElementById("openCount");
    const progressCount = document.getElementById("progressCount");
    const resolvedCount = document.getElementById("resolvedCount");
    const closedCount = document.getElementById("closedCount");
    const reportsSubtitle = document.getElementById("reportsSubtitle");
    const reportSearch = document.getElementById("reportSearch");
    const statusFilter = document.getElementById("statusFilter");
    const refreshBtn = document.getElementById("refreshReportsBtn");
    const reportsMessage = document.getElementById("reportsMessage");

    let allReports = [];

    // -------------------------------------
    // SHOW MESSAGE
    // -------------------------------------

    function showMessage(message, type) {
        reportsMessage.textContent = message;
        reportsMessage.className = "reports-message " + type;

        window.scrollTo({
            top: document.body.scrollHeight,
            behavior: "smooth"
        });
    }

    function clearMessage() {
        reportsMessage.textContent = "";
        reportsMessage.className = "reports-message";
    }

    // -------------------------------------
    // SAFE HTML
    // -------------------------------------

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[char];
        });
    }

    // -------------------------------------
    // FORMAT DATE
    // -------------------------------------

    function formatDate(dateValue) {
        if (!dateValue) return "N/A";

        const date = new Date(dateValue);

        if (isNaN(date.getTime())) {
            return String(dateValue);
        }

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // -------------------------------------
    // STATUS CLASS
    // -------------------------------------

    function getStatusClass(status) {
        const classes = {
            "Open": "status-open",
            "In Progress": "status-in-progress",
            "Resolved": "status-resolved",
            "Closed": "status-closed"
        };

        return classes[status] || "status-open";
    }

    // -------------------------------------
    // UPDATE STATISTICS
    // -------------------------------------

    function updateStatistics(reports) {

        totalReports.textContent = reports.length;

        openCount.textContent = reports.filter(
            report => report.status === "Open"
        ).length;

        progressCount.textContent = reports.filter(
            report => report.status === "In Progress"
        ).length;

        resolvedCount.textContent = reports.filter(
            report => report.status === "Resolved"
        ).length;

        closedCount.textContent = reports.filter(
            report => report.status === "Closed"
        ).length;

        reportsSubtitle.textContent =
            reports.length + (reports.length === 1
                ? " report submitted"
                : " reports submitted");
    }

    // -------------------------------------
    // LOAD REPORTS
    // -------------------------------------

    async function loadReports() {

        clearMessage();

        reportsList.innerHTML = `
            <div class="loading-state">
                <div class="spinner-border text-primary" role="status"></div>
                <p>Loading problem reports...</p>
            </div>
        `;

        try {

            const response = await fetch("/problem-reports", {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                },
                credentials: "same-origin"
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to load reports.");
            }

            allReports = Array.isArray(result.reports)
                ? result.reports
                : [];

            updateStatistics(allReports);
            renderReports();

        } catch (error) {

            console.error("Load Reports Error:", error);

            reportsList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-exclamation-triangle"></i>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

            updateStatistics([]);
            showMessage(error.message, "error");
        }
    }

    // -------------------------------------
    // RENDER REPORTS
    // -------------------------------------

    function renderReports() {

        const searchValue = reportSearch.value.trim().toLowerCase();
        const selectedStatus = statusFilter.value;

        const filteredReports = allReports.filter(report => {

            const searchableText = [
                report.report_id,
                report.full_name,
                report.email,
                report.title,
                report.category,
                report.description,
                report.status
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(searchValue);

            const matchesStatus =
                selectedStatus === "all" ||
                report.status === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        if (filteredReports.length === 0) {

            reportsList.innerHTML = `
                <div class="empty-state">
                    <i class="bi bi-inbox"></i>
                    <p>No problem reports found.</p>
                </div>
            `;

            return;
        }

        reportsList.innerHTML = filteredReports.map(report => {

            const reportId = Number(report.report_id);

            const statusOptions = [
                "Open",
                "In Progress",
                "Resolved",
                "Closed"
            ];

            const optionsHTML = statusOptions.map(status => `
                <option value="${status}"
                    ${report.status === status ? "selected" : ""}>
                    ${status}
                </option>
            `).join("");

            return `
                <article class="report-item">

                    <div class="report-item-header">

                        <div>
                            <h4 class="report-title">
                                #${escapeHTML(report.report_id)}
                                - ${escapeHTML(report.title)}
                            </h4>

                            <div class="report-meta">
                                <span>
                                    <i class="bi bi-tag"></i>
                                    ${escapeHTML(report.category)}
                                </span>

                                <span>
                                    <i class="bi bi-calendar3"></i>
                                    ${escapeHTML(formatDate(report.created_at))}
                                </span>
                            </div>
                        </div>

                        <span class="status-badge ${getStatusClass(report.status)}">
                            ${escapeHTML(report.status)}
                        </span>

                    </div>


                    <div class="report-user">
                        <i class="bi bi-person-circle"></i>
                        ${escapeHTML(report.full_name)}
                    </div>

                    <div class="report-user-email">
                        <i class="bi bi-envelope"></i>
                        ${escapeHTML(report.email)}
                    </div>


                    <div class="report-description">${escapeHTML(report.description)}</div>


                    <div class="report-update-section">

                        <label>Update Report</label>

                        <div class="report-update-controls">

                            <select class="report-status-select"
                                aria-label="Report status"
                                data-report-id="${reportId}">
                                ${optionsHTML}
                            </select>

                            <textarea
                                class="report-response-input"
                                data-report-id="${reportId}"
                                maxlength="5000"
                                placeholder="Write an admin response...">${escapeHTML(report.admin_response || "")}</textarea>

                            <button
                                type="button"
                                class="update-report-btn"
                                data-report-id="${reportId}">
                                <i class="bi bi-check2"></i>
                                Save Update
                            </button>

                        </div>

                    </div>

                </article>
            `;

        }).join("");
    }

    // -------------------------------------
    // UPDATE REPORT
    // -------------------------------------

    async function updateReport(reportId, button) {

        const statusSelect = document.querySelector(
            `.report-status-select[data-report-id="${reportId}"]`
        );

        const responseInput = document.querySelector(
            `.report-response-input[data-report-id="${reportId}"]`
        );

        if (!statusSelect || !responseInput) return;

        const status = statusSelect.value;
        const adminResponse = responseInput.value.trim();

        button.disabled = true;
        button.innerHTML = `
            <span class="spinner-border spinner-border-sm"></span>
            Saving...
        `;

        try {

            const response = await fetch(`/problem-reports/${reportId}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    status: status,
                    admin_response: adminResponse
                })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to update report.");
            }

            showMessage(result.message, "success");

            await loadReports();

        } catch (error) {

            console.error("Update Report Error:", error);
            showMessage(error.message, "error");

        } finally {

            button.disabled = false;
            button.innerHTML = `
                <i class="bi bi-check2"></i>
                Save Update
            `;
        }
    }

    // -------------------------------------
    // EVENT LISTENERS
    // -------------------------------------

    reportSearch.addEventListener("input", renderReports);

    statusFilter.addEventListener("change", renderReports);

    refreshBtn.addEventListener("click", loadReports);

    reportsList.addEventListener("click", function (event) {

        const button = event.target.closest(".update-report-btn");

        if (!button) return;

        const reportId = Number(button.dataset.reportId);

        if (!Number.isInteger(reportId) || reportId <= 0) return;

        updateReport(reportId, button);
    });

    // INITIAL LOAD
    loadReports();

});
