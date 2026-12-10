
from app.services.database import get_db_connection


# =========================================
# CREATE PROBLEM REPORT
# =========================================

def create_problem_report(user_id, title, category, description):

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO problem_reports
                    (user_id, title, category, description)
                VALUES (%s, %s, %s, %s)
                """,
                (user_id, title, category, description)
            )

            report_id = cursor.lastrowid
            connection.commit()

            return True, report_id

    except Exception as error:
        connection.rollback()
        print("Create Problem Report Error:", error)
        return False, None

    finally:
        connection.close()


# =========================================
# GET MY PROBLEM REPORTS
# =========================================

def get_my_problem_reports(user_id):

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    report_id,
                    title,
                    category,
                    description,
                    status,
                    admin_response,
                    created_at,
                    updated_at
                FROM problem_reports
                WHERE user_id = %s
                ORDER BY created_at DESC
                """,
                (user_id,)
            )

            return cursor.fetchall()

    finally:
        connection.close()


# =========================================
# GET ALL PROBLEM REPORTS (ADMIN)
# =========================================

def get_all_problem_reports():

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    pr.report_id,
                    pr.user_id,
                    u.full_name,
                    u.email,
                    pr.title,
                    pr.category,
                    pr.description,
                    pr.status,
                    pr.admin_response,
                    pr.created_at,
                    pr.updated_at
                FROM problem_reports pr
                INNER JOIN users u
                    ON pr.user_id = u.user_id
                ORDER BY pr.created_at DESC
                """
            )

            return cursor.fetchall()

    finally:
        connection.close()


# =========================================
# UPDATE REPORT STATUS (ADMIN)
# =========================================

def update_problem_report(
    report_id,
    status,
    admin_response
):

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            cursor.execute(
                """
                SELECT report_id
                FROM problem_reports
                WHERE report_id = %s
                """,
                (report_id,)
            )

            if not cursor.fetchone():
                return False, "Problem report not found."

            cursor.execute(
                """
                UPDATE problem_reports
                SET status = %s,
                    admin_response = %s
                WHERE report_id = %s
                """,
                (status, admin_response, report_id)
            )

            connection.commit()

            return True, "Problem report updated successfully."

    except Exception as error:
        connection.rollback()
        print("Update Problem Report Error:", error)
        return False, "Unable to update problem report."

    finally:
        connection.close()
