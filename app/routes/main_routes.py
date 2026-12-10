
from flask import Blueprint, jsonify, session, render_template, redirect
from app.services.database import get_db_connection
from app.services.dashboard_service import get_dashboard_stats

main_bp = Blueprint("main", __name__)


# HOME PAGE
@main_bp.route("/")
def home():
    return redirect("/login")


# LOGIN PAGE
@main_bp.route("/login", methods=["GET"])
def login_page():

    if "user_id" in session:
        return redirect("/dashboard-page")

    return render_template("login.html")


# DASHBOARD HTML PAGE
@main_bp.route("/dashboard-page", methods=["GET"])
def dashboard_page():

    if "user_id" not in session:
        return redirect("/login")

    return render_template("dashboard.html")


# NOTIFICATIONS HTML PAGE
@main_bp.route("/notifications-page", methods=["GET"])
def notifications_page():

    if "user_id" not in session:
        return redirect("/login")

    return render_template("notifications.html")


# PROJECTS HTML PAGE
@main_bp.route("/projects-page", methods=["GET"])
def projects_page():

    if "user_id" not in session:
        return redirect("/login")

    return render_template("projects.html")

# MY TASKS HTML PAGE
@main_bp.route("/my-tasks-page", methods=["GET"])
def my_tasks_page():

    if "user_id" not in session:
        return redirect("/login")

    return render_template("my_tasks.html")

# TEAMS HTML PAGE
@main_bp.route("/teams-page", methods=["GET"])
def teams_page():

    if "user_id" not in session:
        return redirect("/login")

    return render_template("teams.html")

# ARCHIVED PROJECTS HTML PAGE
@main_bp.route("/archived-projects-page", methods=["GET"])
def archived_projects_page():

    if "user_id" not in session:
        return redirect("/login")

    if session.get("role_name") not in ["Admin", "Manager"]:
        return redirect("/projects-page")

    return render_template("archived_projects.html")


# DATABASE CONNECTION TEST
@main_bp.route("/test-db")
def test_db():

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT DATABASE() AS database_name, CURRENT_USER() AS db_user"
            )
            result = cursor.fetchone()

        return jsonify({
            "status": "success",
            "message": "MySQL Database Connected Successfully!",
            "database": result["database_name"],
            "db_user": result["db_user"]
        })

    except Exception:
        return jsonify({
            "status": "error",
            "message": "Database connection failed."
        }), 500

    finally:
        if connection:
            connection.close()


# DATABASE TABLES TEST
@main_bp.route("/test-tables")
def test_tables():

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute("SHOW TABLES")
            tables = cursor.fetchall()

        return jsonify({
            "status": "success",
            "total_tables": len(tables),
            "tables": tables
        })

    except Exception:
        return jsonify({
            "status": "error",
            "message": "Unable to fetch database tables."
        }), 500

    finally:
        if connection:
            connection.close()


# PROTECTED ROLE-BASED DASHBOARD API
@main_bp.route("/dashboard", methods=["GET"])
def dashboard():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to access the dashboard."
        }), 401

    user_id = session["user_id"]
    role_name = session["role_name"]

    result = get_dashboard_stats(user_id, role_name)

    if not result["success"]:
        return jsonify(result), 400

    return jsonify({
        "success": True,
        "message": "Dashboard statistics loaded successfully.",
        "user": {
            "user_id": user_id,
            "full_name": session["full_name"],
            "role_name": role_name
        },
        "statistics": {
            "total_projects": result["total_projects"],
            "total_tasks": result["total_tasks"],
            "pending_tasks": result["pending_tasks"],
            "in_progress_tasks": result["in_progress_tasks"],
            "completed_tasks": result["completed_tasks"],
            "total_employees": result["total_employees"]
        }
    }), 200

# -----------------------------------------------------
# EMPLOYEES PAGE
# -----------------------------------------------------

@main_bp.route("/employees-page", methods=["GET"])
def employees_page():

    if "user_id" not in session:
        return redirect("/login")

    return render_template("employees.html")


# HELP CENTER PAGE
@main_bp.route("/help-center-page", methods=["GET"])
def help_center_page():

    if "user_id" not in session:
        return redirect("/login")

    return render_template("help_center.html")

# PROBLEM REPORTS ADMIN PAGE
@main_bp.route("/problem-reports-page", methods=["GET"])
def problem_reports_page():

    if "user_id" not in session:
        return redirect("/login")

    if session.get("role_name") != "Admin":
        return redirect("/dashboard-page")

    return render_template("problem_reports.html")
