
from flask import Blueprint, jsonify, request, session

from app.services.project_service import (
    get_projects,
    get_project_by_id,
    create_project,
    update_project,
    add_project_member,
    get_project_members,
    archive_project,
    get_archived_projects,
    restore_project,
    get_available_project_members,
    remove_project_member
)

project_bp = Blueprint("projects", __name__)


# ==========================================
# 1. GET ALL PROJECTS
# ==========================================

@project_bp.route("/projects", methods=["GET"])
def list_projects():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to access projects."
        }), 401

    result = get_projects(
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    if not result["success"]:

        if result["message"] == "Invalid user role.":
            return jsonify(result), 403

        return jsonify(result), 500

    return jsonify(result), 200


# ==========================================
# 2. GET PROJECT BY ID
# ==========================================

@project_bp.route("/projects/<int:project_id>", methods=["GET"])
def project_details(project_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to access project details."
        }), 401

    result = get_project_by_id(
        project_id=project_id,
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    if not result["success"]:

        if result["message"] == "Project not found.":
            return jsonify(result), 404

        if "not authorized" in result["message"].lower():
            return jsonify(result), 403

        return jsonify(result), 500

    return jsonify(result), 200


# ==========================================
# 3. CREATE NEW PROJECT
# ==========================================

@project_bp.route("/projects", methods=["POST"])
def add_project():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to create a project."
        }), 401

    if session.get("role_name") not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to create projects."
        }), 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid JSON request."
        }), 400

    result = create_project(
        project_name=data.get("project_name"),
        manager_id=data.get("manager_id"),
        description=data.get("description"),
        start_date=data.get("start_date"),
        end_date=data.get("end_date"),
        created_by=session["user_id"],
    status=data.get("status", "Planning")
    )

    if not result["success"]:

        if result["message"] == "Unable to create project.":
            return jsonify(result), 500

        return jsonify(result), 400

    return jsonify(result), 201


# ==========================================
# 4. UPDATE EXISTING PROJECT
# ==========================================

@project_bp.route("/projects/<int:project_id>", methods=["PUT"])
def edit_project(project_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to edit projects."
        }), 401

    actor_role = session.get("role_name")

    if actor_role not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to edit projects."
        }), 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid JSON request."
        }), 400

    result = update_project(
        project_id=project_id,
        project_name=data.get("project_name"),
        description=data.get("description"),
        manager_id=data.get("manager_id"),
        start_date=data.get("start_date"),
        end_date=data.get("end_date"),
        status=data.get("status"),
        actor_id=session["user_id"],
        actor_role=actor_role
    )

    if not result["success"]:

        message = result["message"]

        if message == "Unable to update project.":
            return jsonify(result), 500

        if message == "Project not found.":
            return jsonify(result), 404

        if "not authorized" in message.lower():
            return jsonify(result), 403

        return jsonify(result), 400

    return jsonify(result), 200





# ==========================================
# 4. ADD PROJECT MEMBER
# ==========================================

@project_bp.route("/projects/<int:project_id>/members", methods=["POST"])
def add_member(project_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to add project members."
        }), 401

    actor_role = session.get("role_name")

    if actor_role not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to add project members."
        }), 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid JSON request."
        }), 400

    user_id = data.get("user_id")

    if not isinstance(user_id, int) or isinstance(user_id, bool) or user_id <= 0:
        return jsonify({
            "success": False,
            "message": "A valid user_id is required."
        }), 400

    result = add_project_member(
        project_id=project_id,
        user_id=user_id,
        actor_id=session["user_id"],
        actor_role=actor_role
    )

    if not result["success"]:

        if result["message"] == "Project not found.":
            return jsonify(result), 404

        if (
            "permission" in result["message"].lower()
            or "manage your own projects" in result["message"].lower()
        ):
            return jsonify(result), 403

        if result["message"] == "Unable to add project member.":
            return jsonify(result), 500

        return jsonify(result), 400

    return jsonify(result), 201


# ==========================================
# 5. GET PROJECT MEMBERS
# ==========================================

@project_bp.route("/projects/<int:project_id>/members", methods=["GET"])
def list_project_members(project_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to view project members."
        }), 401

    result = get_project_members(
        project_id=project_id,
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    if not result["success"]:

        if result["message"] == "Project not found.":
            return jsonify(result), 404

        if result["message"] == "Invalid project ID.":
            return jsonify(result), 400

        if "not authorized" in result["message"].lower():
            return jsonify(result), 403

        return jsonify(result), 500

    return jsonify(result), 200

# ==========================================
# 6. ARCHIVE PROJECT
# ==========================================

@project_bp.route("/projects/<int:project_id>/archive", methods=["PATCH"])
def archive_project_route(project_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to archive projects."
        }), 401

    actor_role = session.get("role_name")

    if actor_role not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to archive projects."
        }), 403

    result = archive_project(
        project_id=project_id,
        actor_id=session["user_id"],
        actor_role=actor_role
    )

    if not result["success"]:

        if result["message"] == "Project not found.":
            return jsonify(result), 404

        if "permission" in result["message"].lower() or "only your own" in result["message"].lower():
            return jsonify(result), 403

        if result["message"] == "Unable to archive project.":
            return jsonify(result), 500

        return jsonify(result), 400

    return jsonify(result), 200


# ==========================================
# 7. GET ARCHIVED PROJECTS
# ==========================================

@project_bp.route("/projects/archived", methods=["GET"])
def list_archived_projects():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to view archived projects."
        }), 401

    actor_role = session.get("role_name")

    if actor_role not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to view archived projects."
        }), 403

    result = get_archived_projects(
        user_id=session["user_id"],
        user_role=actor_role
    )

    if not result["success"]:

        if "permission" in result["message"].lower():
            return jsonify(result), 403

        return jsonify(result), 500

    return jsonify(result), 200


# ==========================================
# 8. RESTORE ARCHIVED PROJECT
# ==========================================

@project_bp.route("/projects/<int:project_id>/restore", methods=["PATCH"])
def restore_project_route(project_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to restore projects."
        }), 401

    actor_role = session.get("role_name")

    if actor_role not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to restore projects."
        }), 403

    result = restore_project(
        project_id=project_id,
        actor_id=session["user_id"],
        actor_role=actor_role
    )

    if not result["success"]:

        if result["message"] == "Project not found.":
            return jsonify(result), 404

        if (
            "permission" in result["message"].lower()
            or "only your own" in result["message"].lower()
        ):
            return jsonify(result), 403

        if result["message"] == "Unable to restore project.":
            return jsonify(result), 500

        return jsonify(result), 400

    return jsonify(result), 200

# ==========================================
# 9. GET AVAILABLE PROJECT MEMBERS
# ==========================================

@project_bp.route(
    "/projects/<int:project_id>/available-members",
    methods=["GET"]
)
def list_available_project_members(project_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to view available members."
        }), 401

    actor_role = session.get("role_name")

    if actor_role not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to view available members."
        }), 403

    result = get_available_project_members(
        project_id=project_id,
        actor_id=session["user_id"],
        actor_role=actor_role
    )

    if not result["success"]:

        if result["message"] == "Project not found.":
            return jsonify(result), 404

        if (
            "permission" in result["message"].lower()
            or "own projects" in result["message"].lower()
        ):
            return jsonify(result), 403

        if "archived project" in result["message"].lower():
            return jsonify(result), 400

        return jsonify(result), 500

    return jsonify(result), 200


# ==========================================
# 10. REMOVE PROJECT MEMBER
# ==========================================

@project_bp.route(
    "/projects/<int:project_id>/members/<int:member_id>",
    methods=["DELETE"]
)
def remove_project_member_route(project_id, member_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login to remove project members."
        }), 401

    actor_role = session.get("role_name")

    if actor_role not in ["Admin", "Manager"]:
        return jsonify({
            "success": False,
            "message": "You do not have permission to remove project members."
        }), 403

    result = remove_project_member(
        project_id=project_id,
        member_id=member_id,
        actor_id=session["user_id"],
        actor_role=actor_role
    )

    if not result["success"]:

        message = result["message"].lower()

        if "not found" in message:
            return jsonify(result), 404

        if "permission" in message or "own projects" in message:
            return jsonify(result), 403

        if "archived" in message or "cannot be removed" in message:
            return jsonify(result), 400

        if "not part" in message:
            return jsonify(result), 404

        return jsonify(result), 500

    return jsonify(result), 200
