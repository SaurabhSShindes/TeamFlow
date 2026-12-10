from flask import Blueprint, request, jsonify, session
from app.services.auth_service import register_user, login_user

auth_bp = Blueprint("auth", __name__)


# USER REGISTRATION API
@auth_bp.route("/register", methods=["POST"])
def register():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    full_name = data.get("full_name", "")
    email = data.get("email", "")
    password = data.get("password", "")
    phone = data.get("phone")

    if not isinstance(full_name, str):
        return jsonify({"success": False, "message": "Full name must be text."}), 400

    if not isinstance(email, str):
        return jsonify({"success": False, "message": "Email must be text."}), 400

    if not isinstance(password, str):
        return jsonify({"success": False, "message": "Password must be text."}), 400

    if phone is not None and not isinstance(phone, str):
        return jsonify({"success": False, "message": "Phone must be text."}), 400

    result = register_user(full_name, email, password, phone)

    if result["success"]:
        return jsonify(result), 201

    return jsonify(result), 400


# USER LOGIN API
@auth_bp.route("/login", methods=["POST"])
def login():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    email = data.get("email", "")
    password = data.get("password", "")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({
            "success": False,
            "message": "Email and password must be text."
        }), 400

    result = login_user(email, password)

    if result["success"]:

        user = result["user"]

        # Clear any previous session
        session.clear()

        # Store authenticated user information
        session["user_id"] = user["user_id"]
        session["full_name"] = user["full_name"]
        session["email"] = user["email"]
        session["role_id"] = user["role_id"]
        session["role_name"] = user["role_name"]

        # Session expires after configured lifetime
        session.permanent = True

        return jsonify({
            "success": True,
            "message": "Login successful.",
            "user": {
                "user_id": user["user_id"],
                "full_name": user["full_name"],
                "email": user["email"],
                "role_name": user["role_name"]
            }
        }), 200

    return jsonify(result), 401


# CHECK LOGIN SESSION
@auth_bp.route("/check-session", methods=["GET"])
def check_session():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "authenticated": False,
            "message": "User is not logged in."
        }), 401

    return jsonify({
        "success": True,
        "authenticated": True,
        "user": {
            "user_id": session["user_id"],
            "full_name": session["full_name"],
            "email": session["email"],
            "role_id": session["role_id"],
            "role_name": session["role_name"]
        }
    }), 200


# USER LOGOUT API
@auth_bp.route("/logout", methods=["POST"])
def logout():

    if "user_id" not in session:
        return jsonify({
            "success": False,
            "message": "User is not logged in."
        }), 401

    session.clear()

    return jsonify({
        "success": True,
        "message": "Logout successful."
    }), 200
