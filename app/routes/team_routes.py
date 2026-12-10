
from flask import Blueprint, request, jsonify, session

from app.services.team_service import (
    get_all_teams,
    get_team_by_id,
    create_team,
    get_team_members,
    add_team_member,
    remove_team_member,
    assign_team_leader,
    deactivate_team,
    restore_team
)

team_bp = Blueprint("team", __name__)


def login_required():
    return "user_id" in session


def has_management_permission():
    return session.get("role_name") in ["Admin", "Manager"]


@team_bp.route("/teams", methods=["GET"])
def teams_list():
    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    try:
        teams = get_all_teams(
        session.get("user_id"),
        session.get("role_name")
    )

        return jsonify({
            "success": True,
            "total_teams": len(teams),
            "teams": teams
        }), 200

    except Exception:
        return jsonify({
            "success": False,
            "message": "Unable to fetch teams."
        }), 500


@team_bp.route("/teams/<int:team_id>", methods=["GET"])
def team_details(team_id):
    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    try:

        team = get_team_by_id(
            team_id,
            session.get("user_id"),
            session.get("role_name")
        )

        if not team:
            return jsonify({
                "success": False,
                "message": "Team not found."
            }), 404

        return jsonify({
            "success": True,
            "team": team
        }), 200

    except Exception:
        return jsonify({
            "success": False,
            "message": "Unable to fetch team details."
        }), 500


@team_bp.route("/teams", methods=["POST"])
def create_new_team():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if not has_management_permission():
        return jsonify({
            "success": False,
            "message": "Only Admin and Manager can create teams."
        }), 403

    data = request.get_json(silent=True) or {}

    team_name = data.get("team_name")
    description = data.get("description")
    team_leader_id = data.get("team_leader_id")

    created_by = session.get("user_id")

    success, result = create_team(
        team_name,
        description,
        team_leader_id,
        created_by
    )

    if not success:
        return jsonify({
            "success": False,
            "message": result
        }), 400

    return jsonify({
        "success": True,
        "message": "Team created successfully.",
        "team": result
    }), 201


@team_bp.route("/teams/<int:team_id>/members", methods=["GET"])
def team_members_list(team_id):
    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    try:
        team = get_team_by_id(
            team_id,
            session.get("user_id"),
            session.get("role_name")
    )

        if not team:
            return jsonify({
                "success": False,
                "message": "Team not found."
            }), 404

        members = get_team_members(team_id)

        return jsonify({
            "success": True,
            "team_id": team_id,
            "total_members": len(members),
            "members": members
        }), 200

    except Exception:
        return jsonify({
            "success": False,
            "message": "Unable to fetch team members."
        }), 500


@team_bp.route("/teams/<int:team_id>/members", methods=["POST"])
def add_member_to_team(team_id):
    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if not has_management_permission():
        return jsonify({
            "success": False,
            "message": "Only Admin and Manager can add team members."
        }), 403

    data = request.get_json(silent=True) or {}
    user_id = data.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "user_id is required."
        }), 400

    success, message = add_team_member(
    team_id,
    user_id,
    session.get("user_id"),
    session.get("role_name")
    )

    if not success:
        return jsonify({
            "success": False,
            "message": message
        }), 400

    return jsonify({
        "success": True,
        "message": message
    }), 201


@team_bp.route("/teams/<int:team_id>/members/<int:user_id>", methods=["DELETE"])
def remove_member_from_team(team_id, user_id):
    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if not has_management_permission():
        return jsonify({
            "success": False,
            "message": "Only Admin and Manager can remove team members."
        }), 403

    success, message = remove_team_member(
    team_id,
    user_id,
    session.get("user_id"),
    session.get("role_name")
    )

    if not success:
        return jsonify({
            "success": False,
            "message": message
        }), 400

    return jsonify({
        "success": True,
        "message": message
    }), 200


@team_bp.route("/teams/<int:team_id>/leader", methods=["PATCH"])
def update_team_leader(team_id):
    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if not has_management_permission():
        return jsonify({
            "success": False,
            "message": "Only Admin and Manager can assign a Team Leader."
        }), 403

    data = request.get_json(silent=True) or {}
    team_leader_id = data.get("team_leader_id")

    if not team_leader_id:
        return jsonify({
            "success": False,
            "message": "team_leader_id is required."
        }), 400

    success, message = assign_team_leader(
    team_id,
    team_leader_id,
    session.get("user_id"),
    session.get("role_name")
    )

    if not success:
        return jsonify({
            "success": False,
            "message": message
        }), 400

    return jsonify({
        "success": True,
        "message": message
    }), 200

@team_bp.route("/teams/<int:team_id>/deactivate", methods=["PATCH"])
def deactivate_team_route(team_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if not has_management_permission():
        return jsonify({
            "success": False,
            "message": "Only Admin and Manager can deactivate teams."
        }), 403

    actor_id = session.get("user_id")
    actor_role = session.get("role_name")

    success, message = deactivate_team(
        team_id,
        actor_id,
        actor_role
    )

    if not success:
        return jsonify({
            "success": False,
            "message": message
        }), 403 if "permission" in message.lower() or "only teams created" in message.lower() else 400

    return jsonify({
        "success": True,
        "message": message
    }), 200

@team_bp.route("/teams/<int:team_id>/restore", methods=["PATCH"])
def restore_team_route(team_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    if not has_management_permission():
        return jsonify({
            "success": False,
            "message": "Only Admin and Manager can restore teams."
        }), 403

    actor_id = session.get("user_id")
    actor_role = session.get("role_name")

    success, message = restore_team(
        team_id,
        actor_id,
        actor_role
    )

    if not success:
        return jsonify({
            "success": False,
            "message": message
        }), 403 if "permission" in message.lower() or "only teams created" in message.lower() else 400

    return jsonify({
        "success": True,
        "message": message
    }), 200
