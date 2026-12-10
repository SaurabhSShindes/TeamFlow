
from app.services.database import get_db_connection


def get_my_notifications(user_id):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                SELECT
                    notification_id,
                    user_id,
                    message,
                    is_read,
                    created_at
                FROM notifications
                WHERE user_id = %s
                ORDER BY created_at DESC
            """

            cursor.execute(query, (user_id,))
            return cursor.fetchall()

    finally:
        connection.close()


def get_unread_notification_count(user_id):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                SELECT COUNT(*) AS unread_count
                FROM notifications
                WHERE user_id = %s
                  AND is_read = 0
            """

            cursor.execute(query, (user_id,))
            result = cursor.fetchone()

            return result["unread_count"]

    finally:
        connection.close()


def mark_notification_as_read(notification_id, user_id):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                UPDATE notifications
                SET is_read = 1
                WHERE notification_id = %s
                  AND user_id = %s
            """

            cursor.execute(query, (notification_id, user_id))

            if cursor.rowcount == 0:
                cursor.execute(
                    """
                    SELECT notification_id
                    FROM notifications
                    WHERE notification_id = %s
                      AND user_id = %s
                    """,
                    (notification_id, user_id)
                )

                if not cursor.fetchone():
                    return False, "Notification not found."

            connection.commit()

            return True, "Notification marked as read."

    except Exception:
        connection.rollback()
        return False, "Unable to update notification."

    finally:
        connection.close()


def mark_all_notifications_as_read(user_id):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                UPDATE notifications
                SET is_read = 1
                WHERE user_id = %s
                  AND is_read = 0
            """

            cursor.execute(query, (user_id,))
            updated_count = cursor.rowcount

            connection.commit()

            return True, updated_count

    except Exception:
        connection.rollback()
        return False, 0

    finally:
        connection.close()

def create_notification(cursor, user_id, message):
    cursor.execute(
        """
        INSERT INTO notifications (user_id, message)
        VALUES (%s, %s)
        """,
        (user_id, message)
    )
