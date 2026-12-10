
from flask import Blueprint, jsonify, request, session

from app.services.notification_service import (
    get_my_notifications,
    get_unread_notification_count,
    mark_notification_as_read,
    mark_all_notifications_as_read
)

from app.services.activity_service import (
    get_activity_logs,
    get_recent_activity_by_role
)

notification_bp = Blueprint("notification", __name__)


def login_required():
    return "user_id" in session


@notification_bp.route("/notifications", methods=["GET"])
def my_notifications():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    user_id = session["user_id"]

    try:
        notifications = get_my_notifications(user_id)

        return jsonify({
            "success": True,
            "total_notifications": len(notifications),
            "notifications": notifications
        }), 200

    except Exception:
        return jsonify({
            "success": False,
            "message": "Unable to fetch notifications."
        }), 500


@notification_bp.route("/notifications/unread-count", methods=["GET"])
def unread_notification_count():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    try:
        count = get_unread_notification_count(session["user_id"])

        return jsonify({
            "success": True,
            "unread_count": count
        }), 200

    except Exception:
        return jsonify({
            "success": False,
            "message": "Unable to fetch unread notification count."
        }), 500


@notification_bp.route(
    "/notifications/<int:notification_id>/read",
    methods=["PATCH"]
)
def mark_single_notification_read(notification_id):

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    success, message = mark_notification_as_read(
        notification_id,
        session["user_id"]
    )

    if not success:
        status_code = 404 if message == "Notification not found." else 400

        return jsonify({
            "success": False,
            "message": message
        }), status_code

    return jsonify({
        "success": True,
        "message": message
    }), 200


@notification_bp.route("/notifications/read-all", methods=["PATCH"])
def mark_all_notifications_read():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    success, updated_count = mark_all_notifications_as_read(
        session["user_id"]
    )

    if not success:
        return jsonify({
            "success": False,
            "message": "Unable to mark notifications as read."
        }), 500

    return jsonify({
        "success": True,
        "updated_count": updated_count,
        "message": "All notifications marked as read."
    }), 200


@notification_bp.route("/recent-activity", methods=["GET"])
def recent_activity():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    user_id = session["user_id"]
    user_role = session.get("role_name")

    try:
        logs = get_recent_activity_by_role(
            user_id,
            user_role,
            limit=5
        )

        return jsonify({
            "success": True,
            "total_logs": len(logs),
            "activity_logs": logs
        }), 200

    except Exception as error:
        print("Recent Activity Error:", error)

        return jsonify({
            "success": False,
            "message": "Unable to fetch recent activities."
        }), 500



@notification_bp.route("/activity-logs", methods=["GET"])
def activity_logs():

    if not login_required():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    # Initial access policy:
    # Only Admin can view all activity logs.
    if session.get("role_name") != "Admin":
        return jsonify({
            "success": False,
            "message": "You are not authorized to view activity logs."
        }), 403

    entity_type = request.args.get("entity_type")

    if entity_type:
        entity_type = entity_type.strip()

        if len(entity_type) > 50:
            return jsonify({
                "success": False,
                "message": "Invalid entity type."
            }), 400

    try:
        logs = get_activity_logs(entity_type=entity_type)

        return jsonify({
            "success": True,
            "total_logs": len(logs),
            "activity_logs": logs
        }), 200

    except Exception:
        return jsonify({
            "success": False,
            "message": "Unable to fetch activity logs."
        }), 500
