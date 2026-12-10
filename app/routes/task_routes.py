
from flask import Blueprint, request, jsonify, session

from app.services.task_service import (
    get_project_tasks,
    create_task,
    update_task,
    update_task_status,
    get_task_comments,
    add_task_comment,
    delete_task_comment,
    get_my_tasks,
    delete_task
)

task_bp = Blueprint("task", __name__)


def login_required():
    return "user_id" in session


# --------------------------------------------------
# GET PROJECT TASKS
# --------------------------------------------------

@task_bp.route("/projects/<int:project_id>/tasks", methods=["GET"])
def project_tasks_list(project_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    result = get_project_tasks(
        project_id=project_id,
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    status_code = result.pop("status_code", 200 if result["success"] else 400)

    return jsonify(result), status_code


# --------------------------------------------------
# GET MY TASKS
# --------------------------------------------------

@task_bp.route("/my-tasks", methods=["GET"])
def my_tasks_list():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    result = get_my_tasks(
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    return jsonify(result), 200 if result["success"] else 400


# --------------------------------------------------
# CREATE TASK
# --------------------------------------------------

@task_bp.route("/projects/<int:project_id>/tasks", methods=["POST"])
def create_new_task(project_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    if session.get("role_name") not in [
        "Admin", "Manager", "Team Leader"
    ]:
        return jsonify({
            "success": False,
            "message": "Permission denied."
        }), 403

    data = request.get_json(silent=True) or {}

    result = create_task(
        project_id=project_id,
        created_by=session["user_id"],
        title=data.get("title"),
        description=data.get("description"),
        priority=data.get("priority", "Medium"),
        due_date=data.get("due_date"),
        assigned_to=data.get("assigned_to"),
        user_role=session.get("role_name")
    )

    status_code = result.pop("status_code", 201 if result["success"] else 400)

    return jsonify(result), status_code


# --------------------------------------------------
# UPDATE TASK
# --------------------------------------------------

@task_bp.route("/tasks/<int:task_id>", methods=["PUT"])
def update_existing_task(task_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    if session.get("role_name") not in [
        "Admin", "Manager", "Team Leader"
    ]:
        return jsonify({
            "success": False,
            "message": "Permission denied."
        }), 403

    data = request.get_json(silent=True) or {}

    result = update_task(
        task_id=task_id,
        title=data.get("title"),
        description=data.get("description"),
        priority=data.get("priority", "Medium"),
        due_date=data.get("due_date"),
        assigned_to=data.get("assigned_to"),
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    status_code = result.pop("status_code", 200 if result["success"] else 400)

    return jsonify(result), status_code


# --------------------------------------------------
# UPDATE TASK STATUS
# --------------------------------------------------

@task_bp.route("/tasks/<int:task_id>/status", methods=["PATCH"])
def change_task_status(task_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    data = request.get_json(silent=True) or {}

    result = update_task_status(
        task_id=task_id,
        user_id=session["user_id"],
        new_status=data.get("status"),
        user_role=session.get("role_name")
    )

    status_code = result.pop("status_code", 200)

    return jsonify(result), status_code


# --------------------------------------------------
# GET TASK COMMENTS
# --------------------------------------------------

@task_bp.route("/tasks/<int:task_id>/comments", methods=["GET"])
def task_comments_list(task_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    result = get_task_comments(
        task_id=task_id,
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    status_code = result.pop("status_code", 200 if result["success"] else 400)

    return jsonify(result), status_code


# --------------------------------------------------
# ADD TASK COMMENT
# --------------------------------------------------

@task_bp.route("/tasks/<int:task_id>/comments", methods=["POST"])
def create_task_comment(task_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    data = request.get_json(silent=True) or {}

    result = add_task_comment(
        task_id=task_id,
        user_id=session["user_id"],
        comment=data.get("comment"),
        user_role=session.get("role_name")
    )

    status_code = result.pop("status_code", 201 if result["success"] else 400)

    return jsonify(result), status_code


# --------------------------------------------------
# DELETE TASK COMMENT
# --------------------------------------------------

@task_bp.route(
    "/tasks/<int:task_id>/comments/<int:comment_id>",
    methods=["DELETE"]
)
def remove_task_comment(task_id, comment_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Authentication required."
        }), 401

    result = delete_task_comment(
        task_id=task_id,
        comment_id=comment_id,
        user_id=session["user_id"],
        user_role=session.get("role_name")
    )

    status_code = result.pop(
        "status_code",
        200 if result["success"] else 400
    )

    return jsonify(result), status_code


# --------------------------------------------------
# DELETE TASK
# --------------------------------------------------

@task_bp.route("/tasks/<int:task_id>", methods=["DELETE"])
def delete_task_route(task_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    result = delete_task(
        task_id,
        session.get("user_id"),
        session.get("role_name")
    )

    status_code = result.pop(
        "status_code",
        200 if result["success"] else 400
    )

    return jsonify(result), status_code
