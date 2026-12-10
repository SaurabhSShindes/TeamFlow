
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // CONTACT ADMIN - DASHBOARD LINK
    // =====================================

    const contactAdminBtn = document.querySelector(".help-summary");
    const contactAdminSection = document.getElementById("contactAdmin");

    if (contactAdminBtn && contactAdminSection) {
        contactAdminBtn.addEventListener("click", function () {
            contactAdminSection.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        });
    }

    window.addEventListener("load", function () {
        if (window.location.hash) {
            const target = document.querySelector(window.location.hash);
            if (target) {
                target.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            }
        }
    });


    // =====================================
    // PROBLEM REPORT FORM
    // =====================================

    const reportForm = document.getElementById("problemReportForm");
    const reportMessage = document.getElementById("reportMessage");

    if (reportForm) {
        reportForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const title = document.getElementById("problemTitle").value.trim();
            const category = document.getElementById("problemCategory").value;
            const description = document.getElementById("problemDescription").value.trim();

            if (!title || !category || !description) {
                showFormMessage("Please fill in all fields.", "error");
                return;
            }

            if (title.length > 120 || description.length > 2000) {
                showFormMessage("Please check the maximum character limits.", "error");
                return;
            }

            const submitButton = reportForm.querySelector('button[type="submit"]');
            const originalButtonText = submitButton ? submitButton.innerHTML : "";

            if (submitButton) {
                submitButton.disabled = true;
                submitButton.innerHTML =
                    '<span class="spinner-border spinner-border-sm me-2"></span>Submitting...';
            }

            try {
                const response = await fetch("/problem-reports", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        title,
                        category,
                        description
                    })
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(result.message || "Unable to submit your report.");
                }

                showFormMessage(
                    result.message + " Report ID: #" + result.report_id,
                    "success"
                );

                reportForm.reset();

                // Refresh My Reports after successful submission
                await loadMyReports();

            } catch (error) {
                showFormMessage(
                    error.message || "Something went wrong. Please try again.",
                    "error"
                );
            } finally {
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.innerHTML = originalButtonText;
                }
            }
        });
    }


    function showFormMessage(message, type) {
        if (!reportMessage) return;

        reportMessage.textContent = message;
        reportMessage.className =
            "alert " + (type === "success" ? "alert-success" : "alert-danger");

        reportMessage.classList.remove("d-none");

        reportMessage.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
    }


    // =====================================
    // MY PROBLEM REPORTS
    // =====================================

    const myReportsList = document.getElementById("myReportsList");
    const myReportsCount = document.getElementById("myReportsCount");
    const myReportsMessage = document.getElementById("myReportsMessage");
    const refreshMyReportsBtn = document.getElementById("refreshMyReports");

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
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

    function formatReportDate(value) {
        if (!value) return "Not available";

        const date = new Date(
            typeof value === "string" && value.includes(" ")
                ? value.replace(" ", "T")
                : value
        );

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

    function getReportStatusClass(status) {
        switch (status) {
            case "Open":
                return "open";
            case "In Progress":
                return "in-progress";
            case "Resolved":
                return "resolved";
            case "Closed":
                return "closed";
            default:
                return "open";
        }
    }

    function renderMyReports(reports) {

        if (!myReportsList) return;

        if (myReportsCount) {
            myReportsCount.textContent =
                reports.length + (reports.length === 1 ? " report submitted" : " reports submitted");
        }

        if (reports.length === 0) {
            myReportsList.innerHTML = `
                <div class="my-reports-empty">
                    <i class="bi bi-clipboard-x"></i>
                    <h6>No Problem Reports Yet</h6>
                    <p>You have not submitted any problem reports.</p>
                </div>
            `;
            return;
        }

        myReportsList.innerHTML = reports.map(report => {

            const status = escapeHTML(report.status || "Open");
            const statusClass = getReportStatusClass(report.status);

            const adminResponse = report.admin_response
                ? `
                    <div class="my-report-response">
                        <h6>
                            <i class="bi bi-chat-left-text"></i>
                            Administrator Response
                        </h6>
                        <p>${escapeHTML(report.admin_response)}</p>
                    </div>
                `
                : `
                    <div class="my-report-response">
                        <h6>
                            <i class="bi bi-clock-history"></i>
                            Administrator Response
                        </h6>
                        <p>Waiting for administrator response.</p>
                    </div>
                `;

            return `
                <article class="my-report-item">

                    <div class="my-report-header">

                        <div>
                            <h5 class="my-report-title">
                                #${escapeHTML(report.report_id)} -
                                ${escapeHTML(report.title)}
                            </h5>

                            <div class="my-report-meta">
                                ${escapeHTML(report.category)}
                                &nbsp; â€¢ &nbsp;
                                Submitted: ${escapeHTML(formatReportDate(report.created_at))}
                            </div>
                        </div>

                        <span class="my-report-status ${statusClass}">
                            ${status}
                        </span>

                    </div>

                    <div class="my-report-description">
                        ${escapeHTML(report.description)}
                    </div>

                    <div class="my-report-meta">
                        Last Updated: ${escapeHTML(formatReportDate(report.updated_at))}
                    </div>

                    ${adminResponse}

                </article>
            `;
        }).join("");
    }


    // =====================================
    // LOAD MY REPORTS FROM BACKEND
    // =====================================

    async function loadMyReports() {

        if (!myReportsList) return;

        myReportsList.innerHTML = `
            <div class="my-reports-loading">
                <div class="spinner-border text-primary" role="status"></div>
                <p>Loading your reports...</p>
            </div>
        `;

        if (myReportsMessage) {
            myReportsMessage.textContent = "";
            myReportsMessage.className = "";
        }

        try {
            const response = await fetch("/problem-reports/my", {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            });

            const result = await response.json();

            if (response.status === 401) {
                window.location.href = "/login";
                return;
            }

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to load your reports.");
            }

            const reports = Array.isArray(result.reports)
                ? result.reports
                : [];

            renderMyReports(reports);

        } catch (error) {

            console.error("MY PROBLEM REPORTS ERROR:", error);

            myReportsList.innerHTML = `
                <div class="my-reports-empty">
                    <i class="bi bi-exclamation-circle"></i>
                    <p>Unable to load your reports. Please try again.</p>
                </div>
            `;

            if (myReportsCount) {
                myReportsCount.textContent = "Reports unavailable";
            }

            if (myReportsMessage) {
                myReportsMessage.textContent = error.message;
                myReportsMessage.className = "alert alert-danger";
            }
        }
    }

    // Refresh button
    if (refreshMyReportsBtn) {
        refreshMyReportsBtn.addEventListener("click", loadMyReports);
    }

    // Initial load
    loadMyReports();

});
