
from datetime import datetime

from app.services.database import get_db_connection
from app.services.notification_service import create_notification


# --------------------------------------------------
# ACTIVITY LOG HELPER
# --------------------------------------------------

def create_activity_log(
    cursor,
    user_id,
    action,
    entity_type,
    entity_id
):
    cursor.execute(
        """
        INSERT INTO activity_logs (
            user_id,
            action,
            entity_type,
            entity_id
        )
        VALUES (%s, %s, %s, %s)
        """,
        (user_id, action, entity_type, entity_id)
    )


# --------------------------------------------------
# COMMON AUTHORIZATION HELPER
# --------------------------------------------------

def can_access_project(cursor, project_id, user_id, user_role):
    cursor.execute(
        """
        SELECT project_id, manager_id
        FROM projects
        WHERE project_id = %s
        """,
        (project_id,)
    )

    project = cursor.fetchone()

    if not project:
        return False, False

    if user_role == "Admin":
        return True, True

    if user_role == "Manager":
        allowed = project["manager_id"] == user_id
        return allowed, True

    if user_role in ["Team Leader", "Employee"]:
        cursor.execute(
            """
            SELECT project_member_id
            FROM project_members
            WHERE project_id = %s AND user_id = %s
            """,
            (project_id, user_id)
        )

        membership = cursor.fetchone()
        return bool(membership), True

    return False, True


def get_task_access(cursor, task_id, user_id, user_role):
    cursor.execute(
        """
        SELECT
            t.task_id,
            t.project_id,
            t.title,
            t.assigned_to,
            t.created_by,
            p.manager_id
        FROM tasks t
        INNER JOIN projects p
            ON t.project_id = p.project_id
        WHERE t.task_id = %s
        """,
        (task_id,)
    )

    task = cursor.fetchone()

    if not task:
        return None, False

    if user_role == "Admin":
        return task, True

    if user_role == "Manager":
        return task, task["manager_id"] == user_id

    if user_role in ["Team Leader", "Employee"]:
        return task, task["assigned_to"] == user_id

    return task, False


# --------------------------------------------------
# GET PROJECT TASKS
# --------------------------------------------------

def get_project_tasks(project_id, user_id, user_role):
    connection = None

    try:
        if (
            not isinstance(project_id, int)
            or isinstance(project_id, bool)
            or project_id <= 0
        ):
            return {"success": False, "message": "Invalid project ID."}

        connection = get_db_connection()

        with connection.cursor() as cursor:
            allowed, project_exists = can_access_project(
                cursor, project_id, user_id, user_role
            )

            if not project_exists:
                return {"success": False, "message": "Project not found."}

            if not allowed:
                return {
                    "success": False,
                    "message": "You are not authorized to access this project.",
                    "status_code": 403
                }


            cursor.execute(
                """
                SELECT
                    t.task_id,
                    t.project_id,
                    t.title,
                    t.description,
                    t.priority,
                    t.status,
                    t.due_date,
                    t.assigned_to,
                    assigned_user.full_name AS assigned_to_name,
                    t.created_by,
                    creator.full_name AS created_by_name,
                    t.created_at,
                    t.updated_at
                FROM tasks t
                INNER JOIN users assigned_user
                    ON t.assigned_to = assigned_user.user_id
                INNER JOIN users creator
                    ON t.created_by = creator.user_id
                WHERE t.project_id = %s
                AND (
                    %s IN ('Admin', 'Manager')
                    OR t.assigned_to = %s
                    OR (
                        %s = 'Team Leader'
                        AND t.created_by = %s
                    )
                )
                ORDER BY t.created_at DESC
                """,
                (
                    project_id,
                    user_role,
                    user_id,
                    user_role,
                    user_id
                )
            )
            tasks = cursor.fetchall()

        return {
            "success": True,
            "total_tasks": len(tasks),
            "tasks": tasks
        }

    except Exception as error:
        print("GET PROJECT TASKS ERROR:", repr(error))
        return {
            "success": False,
            "message": "Unable to retrieve project tasks."
        }

    finally:
        if connection:
            connection.close()


# --------------------------------------------------
# CREATE TASK
# --------------------------------------------------

def create_task(
    project_id,
    assigned_to,
    created_by,
    title,
    description=None,
    priority="Medium",
    due_date=None,
    user_role=None
):
    connection = None

    try:
        for value in [project_id, assigned_to, created_by]:
            if (
                not isinstance(value, int)
                or isinstance(value, bool)
                or value <= 0
            ):
                return {
                    "success": False,
                    "message": "Invalid project, employee, or creator ID."
                }

        if not isinstance(title, str) or not title.strip():
            return {"success": False, "message": "Task title is required."}

        title = title.strip()

        if len(title) > 200:
            return {
                "success": False,
                "message": "Task title cannot exceed 200 characters."
            }

        if description is not None and not isinstance(description, str):
            return {
                "success": False,
                "message": "Invalid task description."
            }

        if priority not in ["Low", "Medium", "High"]:
            return {
                "success": False,
                "message": "Priority must be Low, Medium, or High."
            }

        if due_date:
            try:
                due_date = datetime.strptime(
                    due_date, "%Y-%m-%d"
                ).date()
            except (ValueError, TypeError):
                return {
                    "success": False,
                    "message": "Invalid due date. Use YYYY-MM-DD format."
                }
        else:
            due_date = None

        connection = get_db_connection()

        with connection.cursor() as cursor:
            allowed, project_exists = can_access_project(
                cursor, project_id, created_by, user_role
            )

            if not project_exists:
                return {"success": False, "message": "Project not found."}

            if not allowed:
                return {
                    "success": False,
                    "message": "You are not authorized to create tasks in this project.",
                    "status_code": 403
                }

            cursor.execute(
                """
                SELECT user_id
                FROM users
                WHERE user_id = %s AND is_active = 1
                """,
                (created_by,)
            )

            if not cursor.fetchone():
                return {
                    "success": False,
                    "message": "Task creator is invalid or inactive."
                }

            cursor.execute(
                """
                SELECT u.user_id
                FROM users u
                INNER JOIN project_members pm
                    ON u.user_id = pm.user_id
                WHERE u.user_id = %s
                  AND pm.project_id = %s
                  AND u.is_active = 1
                """,
                (assigned_to, project_id)
            )

            if not cursor.fetchone():
                return {
                    "success": False,
                    "message": "Assigned user must be an active member of this project."
                }

            cursor.execute(
                """
                INSERT INTO tasks (
                    project_id, assigned_to, created_by,
                    title, description, priority, status, due_date
                )
                VALUES (%s, %s, %s, %s, %s, %s, 'Todo', %s)
                """,
                (
                    project_id, assigned_to, created_by,
                    title, description, priority, due_date
                )
            )



            task_id = cursor.lastrowid

            create_activity_log(
                cursor,
                created_by,
                f"Created a new task: {title}",
                "Task",
                task_id
            )

            create_notification(
            cursor,
            assigned_to,
            f"You have been assigned a new task: {title}"
        )

        connection.commit()

        return {
            "success": True,
            "message": "Task created successfully.",
            "task_id": task_id
        }

    except Exception as error:
        print("CREATE TASK ERROR:", repr(error))

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to create task."
        }

    finally:
        if connection:
            connection.close()


# --------------------------------------------------
# UPDATE TASK
# --------------------------------------------------


def update_task(
    task_id,
    title,
    description=None,
    priority="Medium",
    due_date=None,
    user_id=None,
    user_role=None,
    assigned_to=None
):
    connection = None

    try:
        if (
            not isinstance(task_id, int)
            or isinstance(task_id, bool)
            or task_id <= 0
        ):
            return {"success": False, "message": "Invalid task ID."}

        if not isinstance(title, str) or not title.strip():
            return {"success": False, "message": "Task title is required."}

        title = title.strip()

        if len(title) > 200:
            return {
                "success": False,
                "message": "Task title cannot exceed 200 characters."
            }

        if description is not None and not isinstance(description, str):
            return {
                "success": False,
                "message": "Invalid task description."
            }

        if priority not in ["Low", "Medium", "High"]:
            return {
                "success": False,
                "message": "Priority must be Low, Medium, or High."
            }

        if assigned_to is not None:
            if (
                not isinstance(assigned_to, int)
                or isinstance(assigned_to, bool)
                or assigned_to <= 0
            ):
                return {
                    "success": False,
                    "message": "Invalid assignee."
                }

        if due_date:
            try:
                due_date = datetime.strptime(
                    due_date, "%Y-%m-%d"
                ).date()
            except (ValueError, TypeError):
                return {
                    "success": False,
                    "message": "Invalid due date. Use YYYY-MM-DD format."
                }
        else:
            due_date = None

        connection = get_db_connection()

        with connection.cursor() as cursor:
            task, allowed = get_task_access(
                cursor, task_id, user_id, user_role
            )

            if not task:
                return {"success": False, "message": "Task not found."}

            # Team Leader can edit only tasks created by them.
            if user_role == "Team Leader":
                allowed = task["created_by"] == user_id

            if not allowed:
                return {
                    "success": False,
                    "message": "You are not authorized to update this task.",
                    "status_code": 403
                }

            old_assignee = task["assigned_to"]
            new_assignee = (
                assigned_to
                if assigned_to is not None
                else old_assignee
            )

            # Validate new assignee is an active member of this project.
            if assigned_to is not None:
                cursor.execute(
                    """
                    SELECT u.user_id
                    FROM users u
                    INNER JOIN project_members pm
                        ON pm.user_id = u.user_id
                    WHERE pm.project_id = %s
                      AND u.user_id = %s
                      AND u.is_active = 1
                    """,
                    (task["project_id"], new_assignee)
                )

                valid_assignee = cursor.fetchone()

                if not valid_assignee:
                    return {
                        "success": False,
                        "message": "Assignee must be an active member of this project."
                    }

            cursor.execute(
                """
                UPDATE tasks
                SET title = %s,
                    description = %s,
                    priority = %s,
                    due_date = %s,
                    assigned_to = %s
                WHERE task_id = %s
                """,
                (
                    title,
                    description,
                    priority,
                    due_date,
                    new_assignee,
                    task_id
                )
            )

            create_activity_log(
                cursor,
                user_id,
                f"Updated task: {title}",
                "Task",
                task_id
            )

            # Notify only when the assignee actually changes.
            if new_assignee != old_assignee:
                create_notification(
                    cursor,
                    new_assignee,
                    f"You have been assigned a task: {title}"
                )

        connection.commit()

        return {
            "success": True,
            "message": "Task updated successfully.",
            "task_id": task_id
        }

    except Exception as error:
        print("UPDATE TASK ERROR:", repr(error))

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to update task."
        }

    finally:
        if connection:
            connection.close()



# --------------------------------------------------
# UPDATE TASK STATUS
# --------------------------------------------------

def update_task_status(task_id, user_id, new_status, user_role):
    connection = None

    try:
        for value in [task_id, user_id]:
            if (
                not isinstance(value, int)
                or isinstance(value, bool)
                or value <= 0
            ):
                return {
                    "success": False,
                    "message": "Invalid task or user ID.",
                    "status_code": 400
                }

        if new_status not in ["Todo", "In Progress", "Completed"]:
            return {
                "success": False,
                "message": "Invalid task status.",
                "status_code": 400
            }

        connection = get_db_connection()

        with connection.cursor() as cursor:
            task, allowed = get_task_access(
                cursor, task_id, user_id, user_role
            )

            if not task:
                return {
                    "success": False,
                    "message": "Task not found.",
                    "status_code": 404
                }

            if user_role == "Employee":
                allowed = task["assigned_to"] == user_id
            elif user_role == "Team Leader":
                allowed = task["created_by"] == user_id

            if not allowed:
                return {
                    "success": False,
                    "message": "You do not have permission to update this task.",
                    "status_code": 403
                }


            cursor.execute(
                """
                SELECT status
                FROM tasks
                WHERE task_id = %s
                """,
                (task_id,)
            )

            old_task = cursor.fetchone()
            old_status = old_task["status"]

            cursor.callproc(
                "sp_update_task_status",
                (task_id, new_status)
            )

            updated_task = cursor.fetchone()

            if not updated_task:
                raise Exception(
                    "Stored procedure did not return updated task."
                )


            if old_status != updated_task["status"]:
                create_activity_log(
                    cursor,
                    user_id,
                    f"Task status changed from {old_status} to {updated_task['status']}",
                    "Task",
                    task_id
                )


        connection.commit()

        return {
            "success": True,
            "message": "Task status updated successfully.",
            "task_id": updated_task["task_id"],
            "title": updated_task["title"],
            "status": updated_task["status"],
            "updated_at": updated_task["updated_at"]
        }

    except Exception as error:
        print("UPDATE TASK STATUS ERROR:", repr(error))

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to update task status.",
            "status_code": 400
        }

    finally:
        if connection:
            connection.close()


# --------------------------------------------------
# GET TASK COMMENTS
# --------------------------------------------------

def get_task_comments(task_id, user_id, user_role):
    connection = None

    try:
        if (
            not isinstance(task_id, int)
            or isinstance(task_id, bool)
            or task_id <= 0
        ):
            return {"success": False, "message": "Invalid task ID."}

        connection = get_db_connection()

        with connection.cursor() as cursor:
            task, allowed = get_task_access(
                cursor, task_id, user_id, user_role
            )

            if not task:
                return {"success": False, "message": "Task not found."}

            if not allowed:
                return {
                    "success": False,
                    "message": "You are not authorized to view these comments.",
                    "status_code": 403
                }

            cursor.execute(
                """
                SELECT
                    c.comment_id,
                    c.task_id,
                    c.user_id,
                    u.full_name AS user_name,
                    c.comment,
                    c.created_at
                FROM task_comments c
                INNER JOIN users u
                    ON c.user_id = u.user_id
                WHERE c.task_id = %s
                ORDER BY c.created_at ASC
                """,
                (task_id,)
            )

            comments = cursor.fetchall()

        return {
            "success": True,
            "total_comments": len(comments),
            "comments": comments
        }

    except Exception as error:
        print("GET TASK COMMENTS ERROR:", repr(error))
        return {
            "success": False,
            "message": "Unable to retrieve task comments."
        }

    finally:
        if connection:
            connection.close()


# --------------------------------------------------
# ADD TASK COMMENT
# --------------------------------------------------

def add_task_comment(task_id, user_id, comment, user_role):
    connection = None

    try:
        for value in [task_id, user_id]:
            if (
                not isinstance(value, int)
                or isinstance(value, bool)
                or value <= 0
            ):
                return {
                    "success": False,
                    "message": "Invalid task or user ID."
                }

        if not isinstance(comment, str) or not comment.strip():
            return {
                "success": False,
                "message": "Comment cannot be empty."
            }

        comment = comment.strip()

        connection = get_db_connection()

        with connection.cursor() as cursor:
            task, allowed = get_task_access(
                cursor, task_id, user_id, user_role
            )

            if not task:
                return {"success": False, "message": "Task not found."}

            if not allowed:
                return {
                    "success": False,
                    "message": "You are not authorized to comment on this task.",
                    "status_code": 403
                }

            cursor.execute(
                """
                SELECT user_id
                FROM users
                WHERE user_id = %s AND is_active = 1
                """,
                (user_id,)
            )

            if not cursor.fetchone():
                return {
                    "success": False,
                    "message": "User not found or inactive."
                }

            cursor.execute(
                """
                INSERT INTO task_comments (task_id, user_id, comment)
                VALUES (%s, %s, %s)
                """,
                (task_id, user_id, comment)
            )

            comment_id = cursor.lastrowid

        connection.commit()

        return {
            "success": True,
            "message": "Comment added successfully.",
            "comment_id": comment_id,
            "task_id": task_id
        }

    except Exception as error:
        print("ADD TASK COMMENT ERROR:", repr(error))

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to add task comment."
        }

    finally:
        if connection:
            connection.close()



# --------------------------------------------------
# DELETE TASK COMMENT
# --------------------------------------------------

def delete_task_comment(task_id, comment_id, user_id, user_role):
    connection = None

    try:
        for value in [task_id, comment_id, user_id]:
            if (
                not isinstance(value, int)
                or isinstance(value, bool)
                or value <= 0
            ):
                return {
                    "success": False,
                    "message": "Invalid task, comment or user ID."
                }

        connection = get_db_connection()

        with connection.cursor() as cursor:

            # Check task access
            task, allowed = get_task_access(
                cursor, task_id, user_id, user_role
            )

            if not task:
                return {
                    "success": False,
                    "message": "Task not found.",
                    "status_code": 404
                }

            if not allowed:
                return {
                    "success": False,
                    "message": "You are not authorized to access this task.",
                    "status_code": 403
                }

            # Check comment ownership
            cursor.execute(
                """
                SELECT comment_id, user_id
                FROM task_comments
                WHERE comment_id = %s AND task_id = %s
                """,
                (comment_id, task_id)
            )

            comment_data = cursor.fetchone()

            if not comment_data:
                return {
                    "success": False,
                    "message": "Comment not found.",
                    "status_code": 404
                }

            # Only Admin or comment owner can delete
            if (
                user_role != "Admin"
                and comment_data["user_id"] != user_id
            ):
                return {
                    "success": False,
                    "message": "You can delete only your own comments.",
                    "status_code": 403
                }

            cursor.execute(
                """
                DELETE FROM task_comments
                WHERE comment_id = %s AND task_id = %s
                """,
                (comment_id, task_id)
            )

        connection.commit()

        return {
            "success": True,
            "message": "Comment deleted successfully.",
            "comment_id": comment_id
        }

    except Exception as error:
        print("DELETE TASK COMMENT ERROR:", repr(error))

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to delete task comment."
        }

    finally:
        if connection:
            connection.close()



# --------------------------------------------------
# GET MY TASKS
# --------------------------------------------------

def get_my_tasks(user_id, user_role):
    connection = None

    try:
        if (
            not isinstance(user_id, int)
            or isinstance(user_id, bool)
            or user_id <= 0
        ):
            return {"success": False, "message": "Invalid user ID."}

        if user_role not in [
            "Admin", "Manager", "Team Leader", "Employee"
        ]:
            return {"success": False, "message": "Invalid user role."}

        connection = get_db_connection()

        with connection.cursor() as cursor:
            base_query = """
                SELECT
                    t.task_id,
                    t.project_id,
                    p.project_name,
                    t.title,
                    t.description,
                    t.priority,
                    t.status,
                    t.due_date,
                    t.assigned_to,
                    assigned_user.full_name AS assigned_to_name,
                    t.created_by,
                    creator.full_name AS created_by_name,
                    t.created_at,
                    t.updated_at
                FROM tasks t
                INNER JOIN projects p
                    ON t.project_id = p.project_id
                INNER JOIN users assigned_user
                    ON t.assigned_to = assigned_user.user_id
                INNER JOIN users creator
                    ON t.created_by = creator.user_id
            """

            if user_role == "Admin":
                cursor.execute(
                    base_query + " ORDER BY t.created_at DESC"
                )

            elif user_role == "Manager":
                cursor.execute(
                    base_query +
                    " WHERE p.manager_id = %s ORDER BY t.created_at DESC",
                    (user_id,)
                )

            else:
                cursor.execute(
                    base_query +
                    " WHERE t.assigned_to = %s ORDER BY t.created_at DESC",
                    (user_id,)
                )

            tasks = cursor.fetchall()

        return {
            "success": True,
            "total_tasks": len(tasks),
            "tasks": tasks
        }

    except Exception as error:
        print("GET MY TASKS ERROR:", repr(error))
        return {
            "success": False,
            "message": "Unable to retrieve your tasks."
        }

    finally:
        if connection:
            connection.close()



# --------------------------------------------------
# DELETE TASK
# --------------------------------------------------


def delete_task(task_id, user_id, user_role):
    connection = None

    try:
        for value in [task_id, user_id]:
            if (
                not isinstance(value, int)
                or isinstance(value, bool)
                or value <= 0
            ):
                return {
                    "success": False,
                    "message": "Invalid task or user ID.",
                    "status_code": 400
                }

        # Admin, Manager and Team Leader can delete tasks
        if user_role not in ["Admin", "Manager", "Team Leader"]:
            return {
                "success": False,
                "message": "You do not have permission to delete tasks.",
                "status_code": 403
            }

        connection = get_db_connection()

        with connection.cursor() as cursor:

            task, allowed = get_task_access(
                cursor, task_id, user_id, user_role
            )

            if not task:
                return {
                    "success": False,
                    "message": "Task not found.",
                    "status_code": 404
                }

            # Check role-based delete permission
            can_delete = False

            if user_role == "Admin":
                can_delete = True

            elif user_role == "Manager":
                can_delete = task["manager_id"] == user_id

            elif user_role == "Team Leader":
                can_delete = task["created_by"] == user_id

            if not can_delete:
                return {
                    "success": False,
                    "message": "You are not authorized to delete this task.",
                    "status_code": 403
                }

            # Create activity log before deleting task
            create_activity_log(
                cursor,
                user_id,
                f"Deleted task: {task['title']}",
                "Task",
                task_id
            )


            # Delete task comments first
            cursor.execute(
                """
                DELETE FROM task_comments
                WHERE task_id = %s
                """,
                (task_id,)
            )

            # Delete task
            cursor.execute(
                """
                DELETE FROM tasks
                WHERE task_id = %s
                """,
                (task_id,)
            )

        connection.commit()

        return {
            "success": True,
            "message": "Task deleted successfully.",
            "task_id": task_id
        }

    except Exception as error:
        print("DELETE TASK ERROR:", repr(error))

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to delete task.",
            "status_code": 500
        }

    finally:
        if connection:
            connection.close()
