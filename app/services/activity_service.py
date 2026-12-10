
from app.services.database import get_db_connection


def get_activity_logs(entity_type=None, limit=100):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            query = """
                SELECT
                    al.log_id,
                    al.user_id,
                    u.full_name AS user_name,
                    al.action,
                    al.entity_type,
                    al.entity_id,
                    al.created_at
                FROM activity_logs al
                LEFT JOIN users u
                    ON al.user_id = u.user_id
            """

            params = []

            if entity_type:
                query += " WHERE al.entity_type = %s"
                params.append(entity_type)

            query += """
                ORDER BY al.created_at DESC, al.log_id DESC
                LIMIT %s
            """

            params.append(limit)

            cursor.execute(query, tuple(params))

            return cursor.fetchall()

    finally:
        connection.close()



def get_recent_activity_by_role(user_id, user_role, limit=5):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            query = """
                SELECT
                    al.log_id,
                    al.user_id,
                    u.full_name AS user_name,
                    al.action,
                    al.entity_type,
                    al.entity_id,
                    al.created_at
                FROM activity_logs al
                LEFT JOIN users u
                    ON al.user_id = u.user_id
            """

            params = []

            if user_role == "Admin":
                pass

            elif user_role == "Manager":
                query += """
                    WHERE
                        (
                            al.entity_type = 'Project'
                            AND EXISTS (
                                SELECT 1
                                FROM projects p
                                WHERE p.project_id = al.entity_id
                                AND p.manager_id = %s
                            )
                        )
                        OR
                        (
                            al.entity_type = 'Task'
                            AND EXISTS (
                                SELECT 1
                                FROM tasks t
                                INNER JOIN projects p
                                    ON p.project_id = t.project_id
                                WHERE t.task_id = al.entity_id
                                AND p.manager_id = %s
                            )
                        )
                """
                params.extend([user_id, user_id])

            elif user_role == "Team Leader":
                query += """
                    WHERE
                        (
                            al.entity_type = 'Project'
                            AND EXISTS (
                                SELECT 1
                                FROM project_members pm
                                WHERE pm.project_id = al.entity_id
                                AND pm.user_id = %s
                            )
                        )
                        OR
                        (
                            al.entity_type = 'Task'
                            AND EXISTS (
                                SELECT 1
                                FROM tasks t
                                INNER JOIN project_members pm
                                    ON pm.project_id = t.project_id
                                WHERE t.task_id = al.entity_id
                                AND pm.user_id = %s
                            )
                        )
                """
                params.extend([user_id, user_id])

            elif user_role == "Employee":
                query += """
                    WHERE
                        al.entity_type = 'Task'
                        AND EXISTS (
                            SELECT 1
                            FROM tasks t
                            INNER JOIN project_members pm
                                ON pm.project_id = t.project_id
                            WHERE t.task_id = al.entity_id
                            AND pm.user_id = %s
                        )
                """
                params.append(user_id)

            else:
                return []

            query += """
                ORDER BY al.created_at DESC, al.log_id DESC
                LIMIT %s
            """

            params.append(limit)

            cursor.execute(query, tuple(params))

            return cursor.fetchall()

    finally:
        connection.close()

def get_activity_log_by_id(log_id):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                SELECT
                    al.log_id,
                    al.user_id,
                    u.full_name AS user_name,
                    al.action,
                    al.entity_type,
                    al.entity_id,
                    al.created_at
                FROM activity_logs al
                LEFT JOIN users u
                    ON al.user_id = u.user_id
                WHERE al.log_id = %s
            """

            cursor.execute(query, (log_id,))

            return cursor.fetchone()

    finally:
        connection.close()
