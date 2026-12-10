
from datetime import date, datetime

from app.services.database import get_db_connection


# ==========================================
# 1. GET PROJECTS BASED ON USER ROLE
# ==========================================

def get_projects(user_id, user_role):

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            if user_role == "Admin":
                access_condition = ""
                params = ()

            elif user_role == "Manager":
                access_condition = "AND p.manager_id = %s"
                params = (user_id,)

            elif user_role in ["Team Leader", "Employee"]:
                access_condition = """
                    AND EXISTS (
                        SELECT 1
                        FROM project_members pm
                        WHERE pm.project_id = p.project_id
                          AND pm.user_id = %s
                    )
                """
                params = (user_id,)

            else:
                return {
                    "success": False,
                    "message": "Invalid user role."
                }

            cursor.execute(f"""
                SELECT
                    p.project_id,
                    p.project_name,
                    p.description,
                    p.manager_id,
                    u.full_name AS manager_name,
                    u.email AS manager_email,
                    p.start_date,
                    p.end_date,
                    p.status,
                    p.created_at
                FROM projects p
                INNER JOIN users u
                    ON p.manager_id = u.user_id
                WHERE u.is_active = 1
                    AND p.is_archived = 0
                {access_condition}
                ORDER BY p.project_id DESC
            """, params)

            projects = cursor.fetchall()

            return {
                "success": True,
                "projects": projects,
                "total_projects": len(projects)
            }

    except Exception:
        return {
            "success": False,
            "message": "Unable to fetch projects."
        }

    finally:
        if connection:
            connection.close()


# ==========================================
# 2. GET PROJECT BY ID WITH ACCESS CHECK
# ==========================================

def get_project_by_id(project_id, user_id, user_role):

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    p.project_id,
                    p.project_name,
                    p.description,
                    p.manager_id,
                    u.full_name AS manager_name,
                    u.email AS manager_email,
                    p.start_date,
                    p.end_date,
                    p.status,
                    p.created_at
                FROM projects p
                INNER JOIN users u
                    ON p.manager_id = u.user_id
                WHERE p.project_id = %s
            """, (project_id,))

            project = cursor.fetchone()

            if not project:
                return {
                    "success": False,
                    "message": "Project not found."
                }

            if user_role == "Admin":
                has_access = True

            elif user_role == "Manager":
                has_access = project["manager_id"] == user_id

            elif user_role in ["Team Leader", "Employee"]:
                cursor.execute("""
                    SELECT project_member_id
                    FROM project_members
                    WHERE project_id = %s
                      AND user_id = %s
                """, (project_id, user_id))

                has_access = cursor.fetchone() is not None

            else:
                has_access = False

            if not has_access:
                return {
                    "success": False,
                    "message": "You are not authorized to access this project."
                }

            cursor.execute("""
                SELECT
                    u.user_id,
                    u.full_name,
                    u.email,
                    r.role_name,
                    pm.assigned_at
                FROM project_members pm
                INNER JOIN users u
                    ON pm.user_id = u.user_id
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE pm.project_id = %s
                  AND u.is_active = 1
                ORDER BY u.full_name
            """, (project_id,))

            project["members"] = cursor.fetchall()

            return {
                "success": True,
                "project": project
            }

    except Exception:
        return {
            "success": False,
            "message": "Unable to fetch project details."
        }

    finally:
        if connection:
            connection.close()


# ==========================================
# 3. CREATE NEW PROJECT
# ==========================================

def create_project(
    project_name,
    manager_id,
    description=None,
    start_date=None,
    end_date=None,
    created_by=None,
    status="Planning"
):

    connection = None

    try:
        if not project_name or not isinstance(project_name, str):
            return {
                "success": False,
                "message": "Project name is required."
            }

        project_name = project_name.strip()

        if status not in ["Planning", "Active", "On Hold", "Completed"]:
            return {
                "success": False,
                "message": "Invalid project status."
            }

        if len(project_name) < 3 or len(project_name) > 150:
            return {
                "success": False,
                "message": "Project name must be between 3 and 150 characters."
            }

        if (
            not isinstance(manager_id, int)
            or isinstance(manager_id, bool)
            or manager_id <= 0
        ):
            return {
                "success": False,
                "message": "Invalid manager ID."
            }

        if description is not None:
            if not isinstance(description, str):
                return {
                    "success": False,
                    "message": "Invalid project description."
                }

            description = description.strip()

        try:
            if start_date == "":
                start_date = None

            if end_date == "":
                end_date = None

            if start_date is not None:
                if isinstance(start_date, str):
                    start_date = datetime.strptime(
                        start_date, "%Y-%m-%d"
                    ).date()

                elif not isinstance(start_date, date):
                    return {
                        "success": False,
                        "message": "Invalid start date."
                    }

            if end_date is not None:
                if isinstance(end_date, str):
                    end_date = datetime.strptime(
                        end_date, "%Y-%m-%d"
                    ).date()

                elif not isinstance(end_date, date):
                    return {
                        "success": False,
                        "message": "Invalid end date."
                    }

        except ValueError:
            return {
                "success": False,
                "message": "Dates must be in YYYY-MM-DD format."
            }

        if start_date and end_date and end_date < start_date:
            return {
                "success": False,
                "message": "End date cannot be before start date."
            }

        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT u.user_id
                FROM users u
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE u.user_id = %s
                  AND r.role_name = 'Manager'
                  AND u.is_active = 1
            """, (manager_id,))

            manager = cursor.fetchone()

            if not manager:
                return {
                    "success": False,
                    "message": "Selected manager is invalid or inactive."
                }

            cursor.execute("""
                INSERT INTO projects (
                    project_name,
                    description,
                    manager_id,
                    start_date,
                    end_date,
                    status
                )
                VALUES (%s, %s, %s, %s, %s,%s)
            """, (
                project_name,
                description,
                manager_id,
                start_date,
                end_date,
                status
            ))

            project_id = cursor.lastrowid


            # Create activity log for project creation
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
                (
                    created_by,
                    f"Created a new project: {project_name}",
                    "Project",
                    project_id
                )
            )

        connection.commit()

        return {
            "success": True,
            "message": "Project created successfully.",
            "project_id": project_id
        }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to create project."
        }

    finally:
        if connection:
            connection.close()



# ==========================================
# 4. UPDATE EXISTING PROJECT
# ==========================================

def update_project(
    project_id,
    project_name,
    description,
    manager_id,
    start_date,
    end_date,
    status,
    actor_id,
    actor_role
):

    connection = None

    try:
        # Validate IDs
        if not isinstance(project_id, int) or isinstance(project_id, bool) or project_id <= 0:
            return {"success": False, "message": "Invalid project ID."}

        if not isinstance(actor_id, int) or isinstance(actor_id, bool) or actor_id <= 0:
            return {"success": False, "message": "Invalid user ID."}

        if actor_role not in ["Admin", "Manager"]:
            return {"success": False, "message": "You are not authorized to edit projects."}

        # Validate project name
        if not isinstance(project_name, str):
            return {"success": False, "message": "Project name is required."}

        project_name = project_name.strip()

        if len(project_name) < 3 or len(project_name) > 150:
            return {"success": False, "message": "Project name must be between 3 and 150 characters."}

        # Validate description
        if description is not None:
            if not isinstance(description, str):
                return {"success": False, "message": "Invalid project description."}

            description = description.strip()

        # Validate manager ID
        if not isinstance(manager_id, int) or isinstance(manager_id, bool) or manager_id <= 0:
            return {"success": False, "message": "Invalid manager ID."}

        # Validate status
               # Validate status
        if status not in ["Planning", "Active", "On Hold", "Completed"]:
            return {
                "success": False,
                "message": "Invalid project status."
            }

        # Validate dates
        try:
            if start_date == "":
                start_date = None

            if end_date == "":
                end_date = None

            if isinstance(start_date, str):
                start_date = datetime.strptime(start_date, "%Y-%m-%d").date()

            elif start_date is not None and not isinstance(start_date, date):
                return {"success": False, "message": "Invalid start date."}

            if isinstance(end_date, str):
                end_date = datetime.strptime(end_date, "%Y-%m-%d").date()

            elif end_date is not None and not isinstance(end_date, date):
                return {"success": False, "message": "Invalid end date."}

        except ValueError:
            return {"success": False, "message": "Dates must be in YYYY-MM-DD format."}

        if start_date and end_date and end_date < start_date:
            return {"success": False, "message": "End date cannot be before start date."}

        connection = get_db_connection()

        with connection.cursor() as cursor:

            # Fetch existing project
            cursor.execute("""
                SELECT
                    project_id,
                    project_name,
                    description,
                    manager_id,
                    start_date,
                    end_date,
                    status,
                    is_archived
                FROM projects
                WHERE project_id = %s
                FOR UPDATE
            """, (project_id,))

            old_project = cursor.fetchone()

            if not old_project:
                return {"success": False, "message": "Project not found."}

            if old_project["is_archived"]:
                return {"success": False, "message": "Archived projects cannot be edited."}

            # Manager can edit only own projects
            if actor_role == "Manager":
                if old_project["manager_id"] != actor_id:
                    return {"success": False, "message": "You are not authorized to edit this project."}

                if manager_id != actor_id:
                    return {"success": False, "message": "Managers cannot change project manager."}

            # Validate selected manager
            cursor.execute("""
                SELECT u.user_id
                FROM users u
                INNER JOIN roles r ON u.role_id = r.role_id
                WHERE u.user_id = %s
                  AND r.role_name = 'Manager'
                  AND u.is_active = 1
            """, (manager_id,))

            if not cursor.fetchone():
                return {"success": False, "message": "Selected manager is invalid or inactive."}

            # Find changed fields
            changes = []

            fields = [
                ("Project Name", "project_name", project_name),
                ("Description", "description", description),
                ("Manager", "manager_id", manager_id),
                ("Start Date", "start_date", start_date),
                ("End Date", "end_date", end_date),
                ("Status", "status", status)
            ]

            for label, key, new_value in fields:
                old_value = old_project[key]

                if key in ["start_date", "end_date"] and old_value is not None:
                    if isinstance(old_value, datetime):
                        old_value = old_value.date()

                if old_value != new_value:
                    changes.append(label)

            if not changes:
                connection.rollback()
                return {
                    "success": True,
                    "message": "No changes detected.",
                    "project_id": project_id
                }

            # Update project
            cursor.execute("""
                UPDATE projects
                SET
                    project_name = %s,
                    description = %s,
                    manager_id = %s,
                    start_date = %s,
                    end_date = %s,
                    status = %s
                WHERE project_id = %s
            """, (
                project_name,
                description,
                manager_id,
                start_date,
                end_date,
                status,
                project_id
            ))

            # Create activity log
            cursor.execute("""
                INSERT INTO activity_logs (
                    user_id,
                    action,
                    entity_type,
                    entity_id
                )
                VALUES (%s, %s, %s, %s)
            """, (
                actor_id,
                f"Updated project: {project_name} (Changed: {', '.join(changes)})",
                "Project",
                project_id
            ))

        connection.commit()

        return {
            "success": True,
            "message": "Project updated successfully.",
            "project_id": project_id,
            "changes": changes
        }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to update project."
        }

    finally:
        if connection:
            connection.close()





# ==========================================
# 4. ADD PROJECT MEMBER
# ==========================================

def add_project_member(project_id, user_id, actor_id, actor_role):

    if not isinstance(project_id, int) or isinstance(project_id, bool) or project_id <= 0:
        return {"success": False, "message": "Invalid project ID."}

    if not isinstance(user_id, int) or isinstance(user_id, bool) or user_id <= 0:
        return {"success": False, "message": "Invalid user ID."}

    if not isinstance(actor_id, int) or isinstance(actor_id, bool) or actor_id <= 0:
        return {"success": False, "message": "Invalid actor ID."}

    if actor_role not in ["Admin", "Manager"]:
        return {"success": False, "message": "You do not have permission to add project members."}

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT project_id, manager_id
                FROM projects
                WHERE project_id = %s
            """, (project_id,))

            project = cursor.fetchone()

            if not project:
                return {"success": False, "message": "Project not found."}

            if actor_role == "Manager" and project["manager_id"] != actor_id:
                return {"success": False, "message": "You can only manage your own projects."}

            cursor.execute("""
                SELECT
                    u.user_id,
                    u.full_name,
                    u.email,
                    u.is_active,
                    r.role_name
                FROM users u
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE u.user_id = %s
            """, (user_id,))

            user = cursor.fetchone()

            if not user:
                return {"success": False, "message": "User not found."}

            if user["is_active"] != 1:
                return {"success": False, "message": "Cannot add an inactive user."}

            if actor_role == "Manager" and user["role_name"] not in ["Employee", "Team Leader"]:
                return {"success": False, "message": "Managers can add only Employees and Team Leaders."}

            cursor.execute("""
                SELECT project_member_id
                FROM project_members
                WHERE project_id = %s AND user_id = %s
            """, (project_id, user_id))

            if cursor.fetchone():
                return {
                    "success": False,
                    "message": "User is already a member of this project."
                }

            cursor.execute("""
                INSERT INTO project_members (project_id, user_id)
                VALUES (%s, %s)
            """, (project_id, user_id))

            connection.commit()

            return {
                "success": True,
                "message": "Project member added successfully.",
                "project_member_id": cursor.lastrowid,
                "user": {
                    "user_id": user["user_id"],
                    "full_name": user["full_name"],
                    "email": user["email"]
                }
            }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to add project member."
        }

    finally:
        if connection:
            connection.close()


# ==========================================
# 5. GET PROJECT MEMBERS WITH ACCESS CHECK
# ==========================================

def get_project_members(project_id, user_id, user_role):

    if not isinstance(project_id, int) or isinstance(project_id, bool) or project_id <= 0:
        return {
            "success": False,
            "message": "Invalid project ID."
        }

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT project_id, project_name, manager_id, status
                FROM projects
                WHERE project_id = %s
            """, (project_id,))

            project = cursor.fetchone()

            if not project:
                return {
                    "success": False,
                    "message": "Project not found."
                }

            if user_role == "Admin":
                has_access = True

            elif user_role == "Manager":
                has_access = project["manager_id"] == user_id

            elif user_role in ["Team Leader", "Employee"]:
                cursor.execute("""
                    SELECT project_member_id
                    FROM project_members
                    WHERE project_id = %s
                      AND user_id = %s
                """, (project_id, user_id))

                has_access = cursor.fetchone() is not None

            else:
                has_access = False

            if not has_access:
                return {
                    "success": False,
                    "message": "You are not authorized to access this project's members."
                }

            cursor.execute("""
                SELECT
                    u.user_id,
                    u.full_name,
                    u.email,
                    r.role_name,
                    pm.assigned_at
                FROM project_members pm
                INNER JOIN users u
                    ON pm.user_id = u.user_id
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE pm.project_id = %s
                  AND u.is_active = 1
                ORDER BY pm.assigned_at DESC
            """, (project_id,))

            members = cursor.fetchall()

            return {
                "success": True,
                "project": {
                    "project_id": project["project_id"],
                    "project_name": project["project_name"],
                    "status": project["status"]
                },
                "total_members": len(members),
                "members": members
            }

    except Exception:
        return {
            "success": False,
            "message": "Unable to retrieve project members."
        }

    finally:
        if connection:
            connection.close()


# ==========================================
# 6. ARCHIVE PROJECT
# ==========================================

def archive_project(project_id, actor_id, actor_role):

    if not isinstance(project_id, int) or isinstance(project_id, bool) or project_id <= 0:
        return {
            "success": False,
            "message": "Invalid project ID."
        }

    if actor_role not in ["Admin", "Manager"]:
        return {
            "success": False,
            "message": "You do not have permission to archive projects."
        }

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT project_id, project_name, manager_id, is_archived
                FROM projects
                WHERE project_id = %s
            """, (project_id,))

            project = cursor.fetchone()

            if not project:
                return {
                    "success": False,
                    "message": "Project not found."
                }

            if not isinstance(actor_id, int) or isinstance(actor_id, bool) or actor_id <= 0:
                return {
                     "success": False,
                     "message": "Invalid user ID."
                }

            if actor_role == "Manager" and project["manager_id"] != actor_id:
                return {
                    "success": False,
                    "message": "You can archive only your own projects."
                }

            if project["is_archived"] == 1:
                return {
                    "success": False,
                    "message": "Project is already archived."
                }

            cursor.execute("""
                UPDATE projects
                SET is_archived = 1
                WHERE project_id = %s
            """, (project_id,))


             # Create activity log for project archive
            cursor.execute("""
                INSERT INTO activity_logs (
                    user_id,
                    action,
                    entity_type,
                    entity_id
                )
                VALUES (%s, %s, %s, %s)
            """, (
                actor_id,
                f"Archived project: {project['project_name']}",
                "Project",
                project_id
            ))

        connection.commit()

        return {
            "success": True,
            "message": "Project archived successfully.",
            "project_id": project_id
        }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to archive project."
        }

    finally:
        if connection:
            connection.close()


# ==========================================
# 7. GET ARCHIVED PROJECTS
# ==========================================

def get_archived_projects(user_id, user_role):

    if user_role not in ["Admin", "Manager"]:
        return {
            "success": False,
            "message": "You do not have permission to view archived projects."
        }

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            if user_role == "Admin":
                access_condition = ""
                params = ()

            else:
                access_condition = "AND p.manager_id = %s"
                params = (user_id,)

            cursor.execute(f"""
                SELECT
                    p.project_id,
                    p.project_name,
                    p.description,
                    p.manager_id,
                    u.full_name AS manager_name,
                    u.email AS manager_email,
                    p.start_date,
                    p.end_date,
                    p.status,
                    p.created_at
                FROM projects p
                INNER JOIN users u
                    ON p.manager_id = u.user_id
                WHERE p.is_archived = 1
                {access_condition}
                ORDER BY p.project_id DESC
            """, params)

            archived_projects = cursor.fetchall()

            return {
                "success": True,
                "projects": archived_projects,
                "total_projects": len(archived_projects)
            }

    except Exception:
        return {
            "success": False,
            "message": "Unable to fetch archived projects."
        }

    finally:
        if connection:
            connection.close()


# ==========================================
# 8. RESTORE ARCHIVED PROJECT
# ==========================================

def restore_project(project_id, actor_id, actor_role):

    if not isinstance(project_id, int) or isinstance(project_id, bool) or project_id <= 0:
        return {
            "success": False,
            "message": "Invalid project ID."
        }

    if not isinstance(actor_id, int) or isinstance(actor_id, bool) or actor_id <= 0:
        return {
            "success": False,
            "message": "Invalid user ID."
        }

    if actor_role not in ["Admin", "Manager"]:
        return {
            "success": False,
            "message": "You do not have permission to restore projects."
        }

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    project_id,
                    project_name,
                    manager_id,
                    is_archived
                FROM projects
                WHERE project_id = %s
            """, (project_id,))

            project = cursor.fetchone()

            if not project:
                return {
                    "success": False,
                    "message": "Project not found."
                }

            if (
                actor_role == "Manager"
                and project["manager_id"] != actor_id
            ):
                return {
                    "success": False,
                    "message": "You can restore only your own projects."
                }

            if project["is_archived"] != 1:
                return {
                    "success": False,
                    "message": "Project is not archived."
                }

            cursor.execute("""
                UPDATE projects
                SET is_archived = 0
                WHERE project_id = %s
                  AND is_archived = 1
            """, (project_id,))

            # Create activity log for project restore
            cursor.execute("""
                INSERT INTO activity_logs (
                    user_id,
                    action,
                    entity_type,
                    entity_id
                )
                VALUES (%s, %s, %s, %s)
            """, (
                actor_id,
                f"Restored project: {project['project_name']}",
                "Project",
                project_id
            ))


        connection.commit()

        return {
            "success": True,
            "message": "Project restored successfully.",
            "project_id": project_id
        }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to restore project."
        }

    finally:
        if connection:
            connection.close()

# ==========================================
# 9. GET AVAILABLE PROJECT MEMBERS
# ==========================================

def get_available_project_members(project_id, actor_id, actor_role):

    connection = None

    try:
        if (
            not isinstance(project_id, int)
            or isinstance(project_id, bool)
            or project_id <= 0
            or not isinstance(actor_id, int)
            or isinstance(actor_id, bool)
            or actor_id <= 0
        ):
            return {
                "success": False,
                "message": "Invalid project or user ID."
            }

        if actor_role not in ["Admin", "Manager"]:
            return {
                "success": False,
                "message": "You do not have permission to view available members."
            }

        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT project_id, manager_id, is_archived
                FROM projects
                WHERE project_id = %s
            """, (project_id,))

            project = cursor.fetchone()

            if not project:
                return {
                    "success": False,
                    "message": "Project not found."
                }

            if project["is_archived"] == 1:
                return {
                    "success": False,
                    "message": "Cannot add members to an archived project."
                }

            if (
                actor_role == "Manager"
                and project["manager_id"] != actor_id
            ):
                return {
                    "success": False,
                    "message": "You can manage only your own projects."
                }

            cursor.execute("""
                SELECT
                    u.user_id,
                    u.full_name,
                    u.email,
                    r.role_name
                FROM users u
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                LEFT JOIN project_members pm
                    ON u.user_id = pm.user_id
                   AND pm.project_id = %s
                WHERE u.is_active = 1
                  AND r.role_name IN ('Employee', 'Team Leader')
                  AND pm.user_id IS NULL
                ORDER BY u.full_name ASC
            """, (project_id,))

            members = cursor.fetchall()

        return {
            "success": True,
            "members": members,
            "total": len(members)
        }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to load available project members."
        }

    finally:
        if connection:
            connection.close()



# ==========================================
# 10. REMOVE PROJECT MEMBER
# ==========================================

def remove_project_member(project_id, member_id, actor_id, actor_role):

    connection = None

    try:
        if (
            not isinstance(project_id, int)
            or isinstance(project_id, bool)
            or project_id <= 0
            or not isinstance(member_id, int)
            or isinstance(member_id, bool)
            or member_id <= 0
            or not isinstance(actor_id, int)
            or isinstance(actor_id, bool)
            or actor_id <= 0
        ):
            return {
                "success": False,
                "message": "Invalid project or user ID."
            }

        if actor_role not in ["Admin", "Manager"]:
            return {
                "success": False,
                "message": "You do not have permission to remove members."
            }

        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT project_id, manager_id, is_archived
                FROM projects
                WHERE project_id = %s
                FOR UPDATE
            """, (project_id,))

            project = cursor.fetchone()

            if not project:
                return {
                    "success": False,
                    "message": "Project not found."
                }

            if project["is_archived"] == 1:
                return {
                    "success": False,
                    "message": "Cannot remove members from an archived project."
                }

            if (
                actor_role == "Manager"
                and project["manager_id"] != actor_id
            ):
                return {
                    "success": False,
                    "message": "You can manage only your own projects."
                }

            if project["manager_id"] == member_id:
                return {
                    "success": False,
                    "message": "Project Manager cannot be removed from the project."
                }

            cursor.execute("""
                SELECT user_id
                FROM project_members
                WHERE project_id = %s
                  AND user_id = %s
                FOR UPDATE
            """, (project_id, member_id))

            membership = cursor.fetchone()

            if not membership:
                return {
                    "success": False,
                    "message": "Member is not part of this project."
                }

            cursor.execute("""
                DELETE FROM project_members
                WHERE project_id = %s
                  AND user_id = %s
            """, (project_id, member_id))

        connection.commit()

        return {
            "success": True,
            "message": "Project member removed successfully."
        }

    except Exception as error:
        print("REMOVE PROJECT MEMBER ERROR:", repr(error))

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to remove project member."
        }

    finally:
        if connection:
            connection.close()
