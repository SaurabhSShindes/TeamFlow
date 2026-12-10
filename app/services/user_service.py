from app.services.database import get_db_connection
from werkzeug.security import generate_password_hash
import re
import pymysql


# =====================================================
# 1. GET ALL USERS
# =====================================================

def get_users():

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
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
                ORDER BY u.user_id DESC
            """)

            users = cursor.fetchall()

        return {
            "success": True,
            "users": users
        }

    except Exception:
        return {
            "success": False,
            "message": "Unable to fetch users."
        }

    finally:
        if connection:
            connection.close()


# =====================================================
# CREATE NEW USER
# =====================================================

def create_user(actor_id, actor_role, full_name, email, password, phone=None, role_id=4):

    # Only Admin can create users
    if actor_role != "Admin":
        return {
            "success": False,
            "message": "Only Admin can create users."
        }

    # Clean input values
    if not isinstance(full_name, str) or not isinstance(email, str):
        return {
            "success": False,
            "message": "Name and email are required."
        }

    if not isinstance(password, str):
        return {
            "success": False,
            "message": "Password is required."
        }

    full_name = full_name.strip()
    email = email.strip().lower()
    phone = phone.strip() if isinstance(phone, str) else None

    # Validate name
    if len(full_name) < 3 or len(full_name) > 100:
        return {
            "success": False,
            "message": "Name must contain 3 to 100 characters."
        }

    # Validate email
    if not re.fullmatch(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return {
            "success": False,
            "message": "Please enter a valid email address."
        }

    # Validate password
    if len(password) < 8:
        return {
            "success": False,
            "message": "Password must contain at least 8 characters."
        }

    # Validate phone
    if phone and not re.fullmatch(r"\+?[0-9]{10,15}", phone):
        return {
            "success": False,
            "message": "Please enter a valid phone number."
        }

    # Validate role ID
    try:
        role_id = int(role_id)
    except (TypeError, ValueError):
        return {
            "success": False,
            "message": "Invalid role selected."
        }

    if role_id not in (1, 2, 3, 4):
        return {
            "success": False,
            "message": "Invalid role selected."
        }

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            # Check duplicate email
            cursor.execute(
                "SELECT user_id FROM users WHERE email = %s",
                (email,)
            )

            if cursor.fetchone():
                return {
                    "success": False,
                    "message": "Email is already registered."
                }

            # Check role exists
            cursor.execute(
                "SELECT role_id FROM roles WHERE role_id = %s",
                (role_id,)
            )

            if not cursor.fetchone():
                return {
                    "success": False,
                    "message": "Selected role does not exist."
                }

            # Generate secure password hash
            password_hash = generate_password_hash(password)

            # Insert new user
            cursor.execute(
                """
                INSERT INTO users
                (role_id, full_name, email, password_hash, phone)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (
                    role_id,
                    full_name,
                    email,
                    password_hash,
                    phone
                )
            )

            new_user_id = cursor.lastrowid

        connection.commit()

        return {
            "success": True,
            "message": "User created successfully.",
            "user_id": new_user_id
        }

    except pymysql.err.IntegrityError:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Email already exists or database constraint failed."
        }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "User creation failed due to a server error."
        }

    finally:
        if connection:
            connection.close()


# =====================================================
# 2. GET USER BY ID
# =====================================================

def get_user_by_id(user_id):

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    u.user_id,
                    u.full_name,
                    u.email,
                    u.phone,
                    u.is_active,
                    u.created_at,
                    r.role_id,
                    r.role_name
                FROM users u
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE u.user_id = %s
            """, (user_id,))

            user = cursor.fetchone()

        if not user:
            return {
                "success": False,
                "message": "User not found."
            }

        return {
            "success": True,
            "user": user
        }

    except Exception:
        return {
            "success": False,
            "message": "Unable to fetch user details."
        }

    finally:
        if connection:
            connection.close()


# =====================================================
# 3. UPDATE USER
# =====================================================

def update_user(actor_id, actor_role, target_user_id, full_name, phone=None):

    connection = None

    try:

        # Validate user name
        if not isinstance(full_name, str):
            return {
                "success": False,
                "message": "Full name must be text."
            }

        full_name = full_name.strip()

        if len(full_name) < 3 or len(full_name) > 100:
            return {
                "success": False,
                "message": "Full name must be between 3 and 100 characters."
            }

        # Validate phone number
        if phone is not None:

            if not isinstance(phone, str):
                return {
                    "success": False,
                    "message": "Phone must be text."
                }

            phone = phone.strip()

            if phone:

                if not re.fullmatch(r"\+?[0-9]{10,15}", phone):
                    return {
                        "success": False,
                        "message": "Invalid phone number."
                    }

            else:
                phone = None

        connection = get_db_connection()

        with connection.cursor() as cursor:

            # Fetch target user
            cursor.execute("""
                SELECT
                    u.user_id,
                    r.role_name
                FROM users u
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE u.user_id = %s
            """, (target_user_id,))

            target_user = cursor.fetchone()

            if not target_user:
                return {
                    "success": False,
                    "message": "User not found."
                }

            target_role = target_user["role_name"]

            # Admin permission
            if actor_role == "Admin":
                pass

            # Manager permission
            elif actor_role == "Manager":

                if target_user_id == actor_id:
                    return {
                        "success": False,
                        "message": "Managers cannot update their account through user management."
                    }

                if target_role not in ["Employee", "Team Leader"]:
                    return {
                        "success": False,
                        "message": "You are not allowed to update this user's account."
                    }

                cursor.execute("""
                    SELECT EXISTS (
                        SELECT 1
                        FROM projects p
                        INNER JOIN project_members pm
                            ON p.project_id = pm.project_id
                        WHERE p.manager_id = %s
                        AND pm.user_id = %s
                    ) AS has_permission
                """, (actor_id, target_user_id))

                permission = cursor.fetchone()

                if not permission["has_permission"]:
                    return {
                        "success": False,
                        "message": "You cannot update users outside your managed projects."
                    }

            else:
                return {
                    "success": False,
                    "message": "You do not have permission to update users."
                }

            # Update user details
            cursor.execute("""
                UPDATE users
                SET
                    full_name = %s,
                    phone = COALESCE(%s, phone)
                WHERE user_id = %s
            """, (full_name, phone, target_user_id))

        connection.commit()

        return {
            "success": True,
            "message": "User updated successfully."
        }

    except Exception:

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to update user."
        }

    finally:

        if connection:
            connection.close()


# =====================================================
# 4. DEACTIVATE USER
# =====================================================

def deactivate_user(actor_id, actor_role, target_user_id):

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            # Fetch target user
            cursor.execute("""
                SELECT
                    u.user_id,
                    u.is_active,
                    r.role_name
                FROM users u
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE u.user_id = %s
                FOR UPDATE
            """, (target_user_id,))

            target_user = cursor.fetchone()

            if not target_user:
                return {
                    "success": False,
                    "message": "User not found."
                }

            target_role = target_user["role_name"]

            if not target_user["is_active"]:
                return {
                    "success": False,
                    "message": "User account is already inactive."
                }

            # Prevent self-deactivation
            if target_user_id == actor_id:
                return {
                    "success": False,
                    "message": "You cannot deactivate your own account."
                }

            # Admin permission
            if actor_role == "Admin":

                # Prevent deactivation of the last active Admin
                if target_role == "Admin":

                    cursor.execute("""
                        SELECT COUNT(*) AS active_admins
                        FROM users u
                        INNER JOIN roles r
                            ON u.role_id = r.role_id
                        WHERE r.role_name = 'Admin'
                        AND u.is_active = 1
                    """)

                    result = cursor.fetchone()

                    if result["active_admins"] <= 1:
                        return {
                            "success": False,
                            "message": "The last active Admin cannot be deactivated."
                        }

            # Manager permission
            elif actor_role == "Manager":

                if target_role not in ["Employee", "Team Leader"]:
                    return {
                        "success": False,
                        "message": "You are not allowed to deactivate this user."
                    }

                cursor.execute("""
                    SELECT EXISTS (
                        SELECT 1
                        FROM projects p
                        INNER JOIN project_members pm
                            ON p.project_id = pm.project_id
                        WHERE p.manager_id = %s
                        AND pm.user_id = %s
                    ) AS has_permission
                """, (actor_id, target_user_id))

                permission = cursor.fetchone()

                if not permission["has_permission"]:
                    return {
                        "success": False,
                        "message": "You cannot deactivate users outside your managed projects."
                    }

            else:
                return {
                    "success": False,
                    "message": "You do not have permission to deactivate users."
                }

            # Deactivate account
            cursor.execute("""
                UPDATE users
                SET is_active = 0
                WHERE user_id = %s
            """, (target_user_id,))

        connection.commit()

        return {
            "success": True,
            "message": "User account deactivated successfully."
        }

    except Exception:

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to deactivate user account."
        }

    finally:

        if connection:
            connection.close()



# -----------------------------------------------------
# RESTORE USER
# -----------------------------------------------------

def restore_user(actor_id, actor_role, target_user_id):

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    u.user_id,
                    u.is_active,
                    r.role_name
                FROM users u
                INNER JOIN roles r
                    ON u.role_id = r.role_id
                WHERE u.user_id = %s
                FOR UPDATE
            """, (target_user_id,))

            target_user = cursor.fetchone()

            if not target_user:
                return {
                    "success": False,
                    "message": "User not found."
                }

            if target_user["is_active"]:
                return {
                    "success": False,
                    "message": "User account is already active."
                }

            target_role = target_user["role_name"]

            # Admin permission
            if actor_role == "Admin":
                pass

            # Manager permission
            elif actor_role == "Manager":

                if target_role not in ["Employee", "Team Leader"]:
                    return {
                        "success": False,
                        "message": "You are not allowed to restore this user."
                    }

                cursor.execute("""
                    SELECT EXISTS (
                        SELECT 1
                        FROM projects p
                        INNER JOIN project_members pm
                            ON p.project_id = pm.project_id
                        WHERE p.manager_id = %s
                        AND pm.user_id = %s
                    ) AS has_permission
                """, (actor_id, target_user_id))

                permission = cursor.fetchone()

                if not permission["has_permission"]:
                    return {
                        "success": False,
                        "message": "You cannot restore users outside your managed projects."
                    }

            else:
                return {
                    "success": False,
                    "message": "You do not have permission to restore users."
                }

            cursor.execute("""
                UPDATE users
                SET is_active = 1
                WHERE user_id = %s
            """, (target_user_id,))

        connection.commit()

        return {
            "success": True,
            "message": "User account restored successfully."
        }

    except Exception:

        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Unable to restore user account."
        }

    finally:

        if connection:
            connection.close()
