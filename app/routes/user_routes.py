
from flask import Blueprint, jsonify, request, session

from app.services.database import get_db_connection

from app.services.user_service import (
    get_users,
    get_user_by_id,
    create_user,
    update_user,
    deactivate_user,
    restore_user
)

user_bp = Blueprint("users", __name__)

# -----------------------------------------------------
# CREATE NEW USER (ADMIN ONLY)
# -----------------------------------------------------

@user_bp.route("/users", methods=["POST"])
def create_new_user():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    actor_id = session["user_id"]
    actor_role = session["role_name"]

    if actor_role != "Admin":
        return jsonify({
            "success": False,
            "message": "Only Admin can create users."
        }), 403

    data = request.get_json(silent=True) or {}

    result = create_user(
        actor_id=actor_id,
        actor_role=actor_role,
        full_name=data.get("full_name", ""),
        email=data.get("email", ""),
        password=data.get("password", ""),
        phone=data.get("phone"),
        role_id=data.get("role_id", 4)
    )

    if not result["success"]:
        return jsonify(result), 400

    return jsonify(result), 201


# -----------------------------------------------------
# CHECK WHETHER ACTOR CAN VIEW A TARGET USER
# -----------------------------------------------------

def can_view_user(actor_id, actor_role, target_user_id):

    if actor_role == "Admin" or actor_id == target_user_id:
        return True

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            if actor_role == "Manager":

                cursor.execute("""
                    SELECT EXISTS (
                        SELECT 1
                        FROM projects p
                        INNER JOIN project_members pm
                            ON p.project_id = pm.project_id
                        WHERE p.manager_id = %s
                        AND pm.user_id = %s
                    ) AS allowed
                """, (actor_id, target_user_id))

            elif actor_role == "Team Leader":

                cursor.execute("""
                    SELECT EXISTS (
                        SELECT 1
                        FROM teams t
                        INNER JOIN team_members tm
                            ON t.team_id = tm.team_id
                        WHERE t.team_leader_id = %s
                        AND tm.user_id = %s
                    ) AS allowed
                """, (actor_id, target_user_id))

            else:
                return False

            result = cursor.fetchone()
            return bool(result["allowed"])

    except Exception:
        return False

    finally:
        if connection:
            connection.close()


# -----------------------------------------------------
# GET USERS
# -----------------------------------------------------

@user_bp.route("/users", methods=["GET"])
def users_list():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    actor_id = session["user_id"]
    actor_role = session["role_name"]

    # Admin can view all users
    if actor_role == "Admin":

        result = get_users()

        if not result["success"]:
            return jsonify(result), 500

        return jsonify(result), 200

    # Manager can view users in managed projects
    if actor_role == "Manager":

        connection = None

        try:
            connection = get_db_connection()

            with connection.cursor() as cursor:

                cursor.execute("""
                    SELECT DISTINCT
                        u.user_id,
                        u.full_name,
                        u.email,
                        u.phone,
                        u.is_active,
                        u.created_at,
                        r.role_name
                    FROM users u
                    INNER JOIN roles r
                        ON u.role_id = r.role_id
                    INNER JOIN project_members pm
                        ON u.user_id = pm.user_id
                    INNER JOIN projects p
                        ON pm.project_id = p.project_id
                    WHERE p.manager_id = %s
                    AND r.role_name IN ('Employee', 'Team Leader')
                    ORDER BY u.user_id DESC
                """, (actor_id,))

                users = cursor.fetchall()

            return jsonify({
                "success": True,
                "users": users
            }), 200

        except Exception:
            return jsonify({
                "success": False,
                "message": "Unable to fetch users."
            }), 500

        finally:
            if connection:
                connection.close()

    # Team Leader can view members of their teams
    if actor_role == "Team Leader":

        connection = None

        try:
            connection = get_db_connection()

            with connection.cursor() as cursor:

                cursor.execute("""
                    SELECT DISTINCT
                        u.user_id,
                        u.full_name,
                        u.email,
                        u.phone,
                        u.is_active,
                        u.created_at,
                        r.role_name
                    FROM teams t
                    INNER JOIN team_members tm
                        ON t.team_id = tm.team_id
                    INNER JOIN users u
                        ON tm.user_id = u.user_id
                    INNER JOIN roles r
                        ON u.role_id = r.role_id
                    WHERE t.team_leader_id = %s
                    AND u.is_active = 1
                    ORDER BY u.user_id DESC
                """, (actor_id,))

                users = cursor.fetchall()

            return jsonify({
                "success": True,
                "users": users
            }), 200

        except Exception:
            return jsonify({
                "success": False,
                "message": "Unable to fetch users."
            }), 500

        finally:
            if connection:
                connection.close()

    # Employee can view only their own account
    result = get_user_by_id(actor_id)

    if not result["success"]:
        return jsonify(result), 404

    return jsonify({
        "success": True,
        "users": [result["user"]]
    }), 200


# -----------------------------------------------------
# GET USER BY ID
# -----------------------------------------------------

@user_bp.route("/users/<int:user_id>", methods=["GET"])
def user_details(user_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    actor_id = session["user_id"]
    actor_role = session["role_name"]

    if not can_view_user(actor_id, actor_role, user_id):
        return jsonify({
            "success": False,
            "message": "You are not allowed to view this user."
        }), 403

    result = get_user_by_id(user_id)

    if not result["success"]:
        return jsonify(result), 404

    return jsonify(result), 200


# -----------------------------------------------------
# UPDATE USER
# -----------------------------------------------------

@user_bp.route("/users/<int:user_id>", methods=["PUT"])
def edit_user(user_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    full_name = data.get("full_name")
    phone = data.get("phone")

    if phone is not None and not isinstance(phone, str):
        return jsonify({
            "success": False,
            "message": "Phone must be text."
        }), 400

    result = update_user(
        session["user_id"],
        session["role_name"],
        user_id,
        full_name,
        phone
    )

    if not result["success"]:
        return jsonify(result), 403

    return jsonify(result), 200


# -----------------------------------------------------
# DEACTIVATE USER
# -----------------------------------------------------

@user_bp.route("/users/<int:user_id>/deactivate", methods=["PATCH"])
def deactivate_user_route(user_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    result = deactivate_user(
        session["user_id"],
        session["role_name"],
        user_id
    )

    if not result["success"]:
        return jsonify(result), 403

    return jsonify(result), 200


# -----------------------------------------------------
# RESTORE USER
# -----------------------------------------------------

@user_bp.route("/users/<int:user_id>/restore", methods=["PATCH"])
def restore_user_route(user_id):

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    result = restore_user(
        session["user_id"],
        session["role_name"],
        user_id
    )

    if not result["success"]:
        return jsonify(result), 403

    return jsonify(result), 200
