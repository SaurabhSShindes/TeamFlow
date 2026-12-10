import re
import pymysql
from werkzeug.security import generate_password_hash, check_password_hash
from app.services.database import get_db_connection


def register_user(full_name, email, password, phone=None):

    # 1. Clean input values
    full_name = full_name.strip()
    email = email.strip().lower()
    phone = phone.strip() if phone else None

    # 2. Validate full name
    if len(full_name) < 3 or len(full_name) > 100:
        return {
            "success": False,
            "message": "Name must contain 3 to 100 characters."
        }

    # 3. Validate email
    email_pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

    if not re.match(email_pattern, email):
        return {
            "success": False,
            "message": "Please enter a valid email address."
        }

    # 4. Validate password
    if len(password) < 8:
        return {
            "success": False,
            "message": "Password must contain at least 8 characters."
        }

    # 5. Validate phone number (optional)
    if phone and not re.fullmatch(r"\+?[0-9]{10,15}", phone):
        return {
            "success": False,
            "message": "Please enter a valid phone number."
        }

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            # 6. Check duplicate email
            cursor.execute(
                "SELECT user_id FROM users WHERE email = %s",
                (email,)
            )

            existing_user = cursor.fetchone()

            if existing_user:
                return {
                    "success": False,
                    "message": "Email is already registered."
                }

            # 7. Get Employee role ID
            cursor.execute(
                "SELECT role_id FROM roles WHERE role_name = %s",
                ("Employee",)
            )

            employee_role = cursor.fetchone()

            if not employee_role:
                return {
                    "success": False,
                    "message": "Employee role not found."
                }

            # 8. Hash password securely
            password_hash = generate_password_hash(password)

            # 9. Insert new user
            cursor.execute(
                """
                INSERT INTO users
                (role_id, full_name, email, password_hash, phone)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (
                    employee_role["role_id"],
                    full_name,
                    email,
                    password_hash,
                    phone
                )
            )

            new_user_id = cursor.lastrowid

        # 10. Save transaction
        connection.commit()

        return {
            "success": True,
            "message": "User registered successfully.",
            "user_id": new_user_id
        }

    except pymysql.err.IntegrityError:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Email may already be registered or data violates a database constraint."
        }

    except Exception:
        if connection:
            connection.rollback()

        return {
            "success": False,
            "message": "Registration failed due to a server error."
        }

    finally:
        if connection:
            connection.close()

def login_user(email, password):

    email = email.strip().lower()

    if not email or not password:
        return {
            "success": False,
            "message": "Email and password are required."
        }

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute(
                """
                SELECT
                    users.user_id,
                    users.role_id,
                    users.full_name,
                    users.email,
                    users.password_hash,
                    users.is_active,
                    roles.role_name
                FROM users
                INNER JOIN roles
                    ON users.role_id = roles.role_id
                WHERE users.email = %s
                """,
                (email,)
            )

            user = cursor.fetchone()

        if not user:
            return {
                "success": False,
                "message": "Invalid email or password."
            }

        if not user["is_active"]:
            return {
                "success": False,
                "message": "Your account is inactive."
            }

        # Verify entered password against stored hash
        if not check_password_hash(user["password_hash"], password):
            return {
                "success": False,
                "message": "Invalid email or password."
            }

        # Return safe user information only
        return {
            "success": True,
            "message": "Login successful.",
            "user": {
                "user_id": user["user_id"],
                "role_id": user["role_id"],
                "full_name": user["full_name"],
                "email": user["email"],
                "role_name": user["role_name"]
            }
        }

    except Exception:
        return {
            "success": False,
            "message": "Login failed due to a server error."
        }

    finally:
        if connection:
            connection.close()
