from app.services.database import get_db_connection


def get_dashboard_stats(user_id, role_name):

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            # ADMIN DASHBOARD
            if role_name == "Admin":

                cursor.execute("""
                    SELECT COUNT(*) AS total_projects
                    FROM projects
                """)
                projects = cursor.fetchone()

                cursor.execute("""
                    SELECT
                        COUNT(*) AS total_tasks,
                        SUM(status = 'Todo') AS pending_tasks,
                        SUM(status = 'In Progress') AS in_progress_tasks,
                        SUM(status = 'Completed') AS completed_tasks
                    FROM tasks
                """)
                tasks = cursor.fetchone()

                cursor.execute("""
                    SELECT COUNT(*) AS total_employees
                    FROM users u
                    INNER JOIN roles r
                        ON u.role_id = r.role_id
                    WHERE u.is_active = 1
                    AND r.role_name != 'Admin'
                """)
                employees = cursor.fetchone()

            # MANAGER DASHBOARD
            elif role_name == "Manager":

                cursor.execute("""
                    SELECT COUNT(*) AS total_projects
                    FROM projects
                    WHERE manager_id = %s
                """, (user_id,))
                projects = cursor.fetchone()

                cursor.execute("""
                    SELECT
                        COUNT(t.task_id) AS total_tasks,
                        COALESCE(SUM(t.status = 'Todo'), 0)
                            AS pending_tasks,
                        COALESCE(SUM(t.status = 'In Progress'), 0)
                            AS in_progress_tasks,
                        COALESCE(SUM(t.status = 'Completed'), 0)
                            AS completed_tasks
                    FROM projects p
                    LEFT JOIN tasks t
                        ON p.project_id = t.project_id
                    WHERE p.manager_id = %s
                """, (user_id,))
                tasks = cursor.fetchone()

                cursor.execute("""
                    SELECT COUNT(DISTINCT pm.user_id)
                        AS total_employees
                    FROM projects p
                    INNER JOIN project_members pm
                        ON p.project_id = pm.project_id
                    INNER JOIN users u
                        ON pm.user_id = u.user_id
                    INNER JOIN roles r
                        ON u.role_id = r.role_id
                    WHERE p.manager_id = %s
                    AND u.is_active = 1
                    AND r.role_name != 'Admin'
                """, (user_id,))
                employees = cursor.fetchone()

            # TEAM LEADER DASHBOARD
            elif role_name == "Team Leader":

                cursor.execute("""
                    SELECT COUNT(DISTINCT pm.project_id)
                        AS total_projects
                    FROM project_members pm
                    WHERE pm.user_id = %s
                """, (user_id,))
                projects = cursor.fetchone()

                cursor.execute("""
                    SELECT COUNT(DISTINCT tm.user_id)
                        AS total_employees
                    FROM teams t
                    LEFT JOIN team_members tm
                        ON t.team_id = tm.team_id
                    INNER JOIN users u
                        ON tm.user_id = u.user_id
                    INNER JOIN roles r
                        ON u.role_id = r.role_id
                    WHERE t.team_leader_id = %s
                    AND u.is_active = 1
                    AND r.role_name != 'Admin'
                """, (user_id,))
                employees = cursor.fetchone()

                cursor.execute("""
                    SELECT
                        COUNT(*) AS total_tasks,
                        COALESCE(SUM(status = 'Todo'), 0)
                            AS pending_tasks,
                        COALESCE(SUM(status = 'In Progress'), 0)
                            AS in_progress_tasks,
                        COALESCE(SUM(status = 'Completed'), 0)
                            AS completed_tasks
                    FROM tasks
                    WHERE assigned_to = %s
                """, (user_id,))
                tasks = cursor.fetchone()


            # EMPLOYEE DASHBOARD
            elif role_name == "Employee":

                cursor.execute("""
                    SELECT
                        COUNT(*) AS total_tasks,
                        COALESCE(SUM(status = 'Todo'), 0)
                            AS pending_tasks,
                        COALESCE(SUM(status = 'In Progress'), 0)
                            AS in_progress_tasks,
                        COALESCE(SUM(status = 'Completed'), 0)
                            AS completed_tasks
                    FROM tasks
                    WHERE assigned_to = %s
                """, (user_id,))
                tasks = cursor.fetchone()

                cursor.execute("""
                    SELECT COUNT(DISTINCT project_id)
                        AS total_projects
                    FROM project_members
                    WHERE user_id = %s
                """, (user_id,))
                projects = cursor.fetchone()

                employees = {"total_employees": 0}

            else:
                return {
                    "success": False,
                    "message": "Invalid user role."
                }

        return {
            "success": True,
            "role": role_name,
            "total_projects": projects["total_projects"] or 0,
            "total_tasks": tasks["total_tasks"] or 0,
            "pending_tasks": tasks["pending_tasks"] or 0,
            "in_progress_tasks": tasks["in_progress_tasks"] or 0,
            "completed_tasks": tasks["completed_tasks"] or 0,
            "total_employees": employees["total_employees"] or 0
        }

    except Exception:
        return {
            "success": False,
            "message": "Unable to load dashboard statistics."
        }

    finally:
        if connection:
            connection.close()
