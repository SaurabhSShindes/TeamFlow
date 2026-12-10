
from app.services.database import get_db_connection



def check_team_management_access(cursor, team_id, actor_id, actor_role):

    cursor.execute(
        """
        SELECT team_id, created_by
        FROM teams
        WHERE team_id = %s
        """,
        (team_id,)
    )

    team = cursor.fetchone()

    if not team:
        return False, "Team not found."

    if actor_role == "Admin":
        return True, None

    if actor_role == "Manager":
        if team["created_by"] == actor_id:
            return True, None

        return False, "You can manage only teams created by you."

    return False, "You do not have permission to manage this team."


def get_all_teams(user_id, user_role):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                SELECT
                    t.team_id,
                    t.team_name,
                    t.description,
                    t.team_leader_id,
                    t.created_by,
                    t.is_active,
                    u.full_name AS team_leader_name,
                    t.created_at,
                    COUNT(tm.user_id) AS total_members
                FROM teams t
                LEFT JOIN users u
                    ON t.team_leader_id = u.user_id
                LEFT JOIN team_members tm
                    ON t.team_id = tm.team_id
            """

            params = []

            if user_role == "Admin":
                pass

            elif user_role == "Manager":
                query += """
                    WHERE (
                        t.created_by = %s
                        OR EXISTS (
                            SELECT 1
                            FROM team_members tm2
                            WHERE tm2.team_id = t.team_id
                              AND tm2.user_id = %s
                        )
                    )
                """
                params.extend([user_id, user_id])

            elif user_role == "Team Leader":
                query += """
                    WHERE (
                        t.team_leader_id = %s
                        OR EXISTS (
                            SELECT 1
                            FROM team_members tm2
                            WHERE tm2.team_id = t.team_id
                              AND tm2.user_id = %s
                        )
                    )
                """
                params.extend([user_id, user_id])

            elif user_role == "Employee":
                query += """
                    WHERE EXISTS (
                        SELECT 1
                        FROM team_members tm2
                        WHERE tm2.team_id = t.team_id
                          AND tm2.user_id = %s
                    )
                """
                params.append(user_id)

            else:
                return []

            query += """
                GROUP BY
                    t.team_id,
                    t.team_name,
                    t.description,
                    t.team_leader_id,
                    t.created_by,
                    t.is_active,
                    u.full_name,
                    t.created_at
                ORDER BY t.team_id DESC
            """

            cursor.execute(query, tuple(params))
            return cursor.fetchall()

    finally:
        connection.close()


def get_team_by_id(team_id, user_id, user_role):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                SELECT
                    t.team_id,
                    t.team_name,
                    t.description,
                    t.team_leader_id,
                    t.created_by,
                    t.is_active,
                    u.full_name AS team_leader_name,
                    t.created_at,
                    COUNT(tm.user_id) AS total_members
                FROM teams t
                LEFT JOIN users u
                    ON t.team_leader_id = u.user_id
                LEFT JOIN team_members tm
                    ON t.team_id = tm.team_id
                WHERE t.team_id = %s
            """

            params = [team_id]

            if user_role == "Admin":
                pass

            elif user_role == "Manager":
                query += """
                    AND (
                        t.created_by = %s
                        OR EXISTS (
                            SELECT 1
                            FROM team_members tm2
                            WHERE tm2.team_id = t.team_id
                              AND tm2.user_id = %s
                        )
                    )
                """
                params.extend([user_id, user_id])

            elif user_role == "Team Leader":
                query += """
                    AND (
                        t.team_leader_id = %s
                        OR EXISTS (
                            SELECT 1
                            FROM team_members tm2
                            WHERE tm2.team_id = t.team_id
                              AND tm2.user_id = %s
                        )
                    )
                """
                params.extend([user_id, user_id])

            elif user_role == "Employee":
                query += """
                    AND EXISTS (
                        SELECT 1
                        FROM team_members tm2
                        WHERE tm2.team_id = t.team_id
                          AND tm2.user_id = %s
                    )
                """
                params.append(user_id)

            else:
                return None

            query += """
                GROUP BY
                    t.team_id,
                    t.team_name,
                    t.description,
                    t.team_leader_id,
                    t.created_by,
                    t.is_active,
                    u.full_name,
                    t.created_at
            """

            cursor.execute(query, tuple(params))
            return cursor.fetchone()

    finally:
        connection.close()



def create_team(team_name, description=None, team_leader_id=None, created_by=None):

    if not team_name or not team_name.strip():
        return False, "Team name is required."

    team_name = team_name.strip()

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            # Validate Team Leader
            if team_leader_id is not None:

                cursor.execute(
                    """
                    SELECT user_id
                    FROM users u
                    JOIN roles r ON u.role_id = r.role_id
                    WHERE u.user_id = %s
                      AND r.role_name = 'Team Leader'
                      AND u.is_active = 1
                    """,
                    (team_leader_id,)
                )

                if not cursor.fetchone():
                    return False, "Invalid or inactive Team Leader."

            # Validate Creator
            if created_by is None:
                return False, "Team creator is required."

            cursor.execute(
                """
                SELECT user_id
                FROM users
                WHERE user_id = %s
                  AND is_active = 1
                """,
                (created_by,)
            )

            if not cursor.fetchone():
                return False, "Invalid or inactive team creator."

            # Create Team
            cursor.execute(
                """
                INSERT INTO teams
                    (team_name, team_leader_id, description, created_by)
                VALUES (%s, %s, %s, %s)
                """,
                (team_name, team_leader_id, description, created_by)
            )

            team_id = cursor.lastrowid

            connection.commit()

            return True, {
                "team_id": team_id,
                "team_name": team_name,
                "created_by": created_by
            }

    except Exception as error:
        connection.rollback()

        if "Duplicate entry" in str(error):
            return False, "A team with this name already exists."

        return False, "Unable to create team."

    finally:
        connection.close()


def get_team_members(team_id):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            query = """
                SELECT
                    u.user_id,
                    u.full_name,
                    u.email,
                    u.phone,
                    r.role_name,
                    tm.joined_at
                FROM team_members tm
                JOIN users u
                    ON tm.user_id = u.user_id
                JOIN roles r
                    ON u.role_id = r.role_id
                WHERE tm.team_id = %s
                  AND u.is_active = 1
                ORDER BY tm.joined_at ASC
            """

            cursor.execute(query, (team_id,))
            return cursor.fetchall()

    finally:
        connection.close()


def add_team_member(team_id, user_id, actor_id, actor_role):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            allowed, message = check_team_management_access(
                cursor,
                team_id,
                actor_id,
                actor_role
            )

            if not allowed:
                return False, message

            cursor.execute(
                """
                SELECT user_id, is_active
                FROM users
                WHERE user_id = %s
                """,
                (user_id,)
            )

            user = cursor.fetchone()

            if not user or not user["is_active"]:
                return False, "User not found or inactive."

            cursor.execute(
                """
                SELECT team_member_id
                FROM team_members
                WHERE team_id = %s AND user_id = %s
                """,
                (team_id, user_id)
            )

            if cursor.fetchone():
                return False, "User is already a member of this team."

            cursor.execute(
                """
                INSERT INTO team_members (team_id, user_id)
                VALUES (%s, %s)
                """,
                (team_id, user_id)
            )

            connection.commit()

            return True, "Team member added successfully."

    except Exception:
        connection.rollback()
        return False, "Unable to add team member."

    finally:
        connection.close()

def remove_team_member(team_id, user_id, actor_id, actor_role):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            allowed, message = check_team_management_access(
                cursor,
                team_id,
                actor_id,
                actor_role
            )

            if not allowed:
                return False, message

            cursor.execute(
                """
                DELETE FROM team_members
                WHERE team_id = %s AND user_id = %s
                """,
                (team_id, user_id)
            )

            if cursor.rowcount == 0:
                return False, "Team member not found."

            connection.commit()

            return True, "Team member removed successfully."

    except Exception:
        connection.rollback()
        return False, "Unable to remove team member."

    finally:
        connection.close()


def assign_team_leader(team_id, team_leader_id, actor_id, actor_role):
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            allowed, message = check_team_management_access(
                cursor,
                team_id,
                actor_id,
                actor_role
            )

            if not allowed:
                return False, message

            cursor.execute(
                """
                SELECT user_id
                FROM users u
                JOIN roles r ON u.role_id = r.role_id
                WHERE u.user_id = %s
                  AND r.role_name = 'Team Leader'
                  AND u.is_active = 1
                """,
                (team_leader_id,)
            )

            if not cursor.fetchone():
                return False, "Invalid or inactive Team Leader."

            cursor.execute(
                """
                UPDATE teams
                SET team_leader_id = %s
                WHERE team_id = %s
                """,
                (team_leader_id, team_id)
            )

            cursor.execute(
                """
                SELECT user_id
                FROM team_members
                WHERE team_id = %s AND user_id = %s
                """,
                (team_id, team_leader_id)
            )

            if not cursor.fetchone():
                cursor.execute(
                    """
                    INSERT INTO team_members (team_id, user_id)
                    VALUES (%s, %s)
                    """,
                    (team_id, team_leader_id)
                )

            connection.commit()

            return True, "Team Leader assigned successfully."

    except Exception:
        connection.rollback()
        return False, "Unable to assign Team Leader."

    finally:
        connection.close()


def deactivate_team(team_id, actor_id, actor_role):

    if actor_role not in ["Admin", "Manager"]:
        return False, "You do not have permission to deactivate teams."

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            cursor.execute(
                """
                SELECT team_id, created_by, is_active
                FROM teams
                WHERE team_id = %s
                """,
                (team_id,)
            )

            team = cursor.fetchone()

            if not team:
                return False, "Team not found."

            if actor_role == "Manager" and team["created_by"] != actor_id:
                return False, "You can deactivate only teams created by you."

            if not team["is_active"]:
                return False, "Team is already deactivated."

            cursor.execute(
                """
                UPDATE teams
                SET is_active = 0
                WHERE team_id = %s
                """,
                (team_id,)
            )

            connection.commit()

            return True, "Team deactivated successfully."

    except Exception:
        connection.rollback()
        return False, "Unable to deactivate team."

    finally:
        connection.close()

def restore_team(team_id, actor_id, actor_role):

    if actor_role not in ["Admin", "Manager"]:
        return False, "You do not have permission to restore teams."

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            cursor.execute(
                """
                SELECT team_id, created_by, is_active
                FROM teams
                WHERE team_id = %s
                """,
                (team_id,)
            )

            team = cursor.fetchone()

            if not team:
                return False, "Team not found."

            if actor_role == "Manager" and team["created_by"] != actor_id:
                return False, "You can restore only teams created by you."

            if team["is_active"]:
                return False, "Team is already active."

            cursor.execute(
                """
                UPDATE teams
                SET is_active = 1
                WHERE team_id = %s
                """,
                (team_id,)
            )

            connection.commit()

            return True, "Team restored successfully."

    except Exception:
        connection.rollback()
        return False, "Unable to restore team."

    finally:
        connection.close()
