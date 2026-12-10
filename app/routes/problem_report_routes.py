
from flask import Blueprint, jsonify, request, session

from app.services.problem_report_service import (
    create_problem_report,
    get_my_problem_reports,
    get_all_problem_reports,
    update_problem_report
)

problem_report_bp = Blueprint("problem_report", __name__)


def login_required():
    return "user_id" in session


# =========================================
# SUBMIT PROBLEM REPORT
# =========================================

@problem_report_bp.route("/problem-reports", methods=["POST"])
def submit_problem_report():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    data = request.get_json(silent=True) or {}

    title = data.get("title")
    category = data.get("category")
    description = data.get("description")

    if not all(isinstance(value, str) for value in [
        title, category, description
    ]):
        return jsonify({
            "success": False,
            "message": "Please provide valid report details."
        }), 400

    title = title.strip()
    category = category.strip()
    description = description.strip()

    allowed_categories = [
        "Login / Account",
        "Projects",
        "Tasks",
        "Teams",
        "Notifications",
        "Other"
    ]

    if not title or len(title) > 120:
        return jsonify({
            "success": False,
            "message": "Title must be between 1 and 120 characters."
        }), 400

    if category not in allowed_categories:
        return jsonify({
            "success": False,
            "message": "Invalid report category."
        }), 400

    if not description or len(description) > 2000:
        return jsonify({
            "success": False,
            "message": "Description must be between 1 and 2000 characters."
        }), 400

    try:
        success, report_id = create_problem_report(
            session["user_id"],
            title,
            category,
            description
        )

        if not success:
            return jsonify({
                "success": False,
                "message": "Unable to submit problem report."
            }), 500

        return jsonify({
            "success": True,
            "report_id": report_id,
            "message": "Your problem report has been submitted successfully."
        }), 201

    except Exception as error:
        print("Submit Problem Report Error:", error)

        return jsonify({
            "success": False,
            "message": "Unable to submit problem report."
        }), 500


# =========================================
# GET MY PROBLEM REPORTS
# =========================================

@problem_report_bp.route("/problem-reports/my", methods=["GET"])
def my_problem_reports():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    try:
        reports = get_my_problem_reports(session["user_id"])

        return jsonify({
            "success": True,
            "total_reports": len(reports),
            "reports": reports
        }), 200

    except Exception as error:
        print("My Problem Reports Error:", error)

        return jsonify({
            "success": False,
            "message": "Unable to fetch your reports."
        }), 500


# =========================================
# GET ALL REPORTS (ADMIN ONLY)
# =========================================

@problem_report_bp.route("/problem-reports", methods=["GET"])
def all_problem_reports():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if session.get("role_name") != "Admin":
        return jsonify({
            "success": False,
            "message": "You are not authorized to view all reports."
        }), 403

    try:
        reports = get_all_problem_reports()

        return jsonify({
            "success": True,
            "total_reports": len(reports),
            "reports": reports
        }), 200

    except Exception as error:
        print("All Problem Reports Error:", error)

        return jsonify({
            "success": False,
            "message": "Unable to fetch problem reports."
        }), 500


# =========================================
# UPDATE REPORT (ADMIN ONLY)
# =========================================

@problem_report_bp.route(
    "/problem-reports/<int:report_id>",
    methods=["PATCH"]
)
def update_report(report_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if session.get("role_name") != "Admin":
        return jsonify({
            "success": False,
            "message": "You are not authorized to update reports."
        }), 403

    data = request.get_json(silent=True) or {}

    status = data.get("status")
    admin_response = data.get("admin_response", "")

    allowed_statuses = [
        "Open",
        "In Progress",
        "Resolved",
        "Closed"
    ]

    if status not in allowed_statuses:
        return jsonify({
            "success": False,
            "message": "Invalid report status."
        }), 400

    if not isinstance(admin_response, str):
        return jsonify({
            "success": False,
            "message": "Invalid admin response."
        }), 400

    admin_response = admin_response.strip()

    if len(admin_response) > 5000:
        return jsonify({
            "success": False,
            "message": "Admin response cannot exceed 5000 characters."
        }), 400

    success, message = update_problem_report(
        report_id,
        status,
        admin_response or None
    )

    if not success:
        status_code = 404 if message == "Problem report not found." else 500

        return jsonify({
            "success": False,
            "message": message
        }), status_code

    return jsonify({
        "success": True,
        "message": message
    }), 200
