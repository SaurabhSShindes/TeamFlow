
from flask import Flask
from config import Config

from app.routes.main_routes import main_bp
from app.routes.auth_routes import auth_bp
from app.routes.user_routes import user_bp
from app.routes.project_routes import project_bp
from app.routes.task_routes import task_bp
from app.routes.team_routes import team_bp
from app.routes.notification_routes import notification_bp
from app.routes.problem_report_routes import problem_report_bp


def create_app():

    app = Flask(__name__)

    app.config.from_object(Config)

    # Register Application Blueprints
    app.register_blueprint(main_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(project_bp)
    app.register_blueprint(task_bp)
    app.register_blueprint(team_bp)
    app.register_blueprint(notification_bp)
    app.register_blueprint(problem_report_bp)

    return app
