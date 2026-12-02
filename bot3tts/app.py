from flask import Flask, session
from werkzeug.middleware.proxy_fix import ProxyFix
import os
from datetime import timedelta
from dotenv import load_dotenv
from extensions import db, login_manager, migrate, csrf, limiter
from models import User, ActivityLog

# Load environment variables
load_dotenv()

# Initialize Flask app
app = Flask(__name__)

# Set secret key from environment variable (required)
app.secret_key = os.getenv('SECRET_KEY')
if not app.secret_key:
    raise RuntimeError("SECRET_KEY environment variable is required. Set it in .env or your environment.")

app.config['SQLALCHEMY_DATABASE_URI'] = os.getenv('DATABASE_URI', 'sqlite:///site.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Cache static assets (CSS/JS/images incl. game pictures) in the browser for
# repeat visits. Version-bump the ?v= query in templates for instant updates;
# without a bump, changes appear within an hour.
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = timedelta(hours=1)

# Email configuration
app.config['MAIL_SERVER'] = os.getenv('MAIL_SERVER', 'smtp.gmail.com')
app.config['MAIL_PORT'] = int(os.getenv('MAIL_PORT', 587))
app.config['MAIL_USE_TLS'] = os.getenv('MAIL_USE_TLS', 'True').lower() == 'true'
app.config['MAIL_USERNAME'] = os.getenv('MAIL_USERNAME')
app.config['MAIL_PASSWORD'] = os.getenv('MAIL_PASSWORD')
app.config['MAIL_DEFAULT_SENDER'] = os.getenv('MAIL_DEFAULT_SENDER', 'noreply@dangme.app')

# Initialize extensions
db.init_app(app)
login_manager.init_app(app)
login_manager.login_view = 'login'
migrate.init_app(app, db)
csrf.init_app(app)
limiter.init_app(app)

app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

# Initialize mail
from flask_mail import Mail
mail = Mail(app)
app.mail = mail

app.config['SESSION_COOKIE_SECURE'] = os.getenv('SESSION_COOKIE_SECURE', 'False').lower() == 'true'
app.config['SESSION_COOKIE_SAMESITE'] = os.getenv('SESSION_COOKIE_SAMESITE', 'Lax')
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=int(os.getenv('SESSION_LIFETIME_DAYS', '30')))
app.config['PUBLIC_APP_URL'] = os.getenv('PUBLIC_APP_URL', '').strip()
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['REMEMBER_COOKIE_HTTPONLY'] = True
# Bound upload/translation payloads. Audio and base64 images are the largest
# legitimate bodies; anything bigger is rejected before it reaches a route.
app.config['MAX_CONTENT_LENGTH'] = int(os.getenv('MAX_CONTENT_LENGTH', str(16 * 1024 * 1024)))

if not app.config['PUBLIC_APP_URL'] and os.getenv('FLASK_ENV', '').lower() in ('production', 'prod'):
    print(
        "WARNING: PUBLIC_APP_URL is not set. Confirmation and password-reset "
        "links will use the request host instead of the canonical SPA origin."
    )

# Define the user_loader function
@login_manager.user_loader
def load_user(user_id):
    try:
        user = db.session.get(User, int(user_id))
    except (ValueError, TypeError):
        return None
    if user is None:
        return None
    # A password reset rotates session_epoch; sessions carrying the old value
    # must stop authenticating immediately on every device.
    epoch = session.get('auth_epoch')
    if epoch and user.session_epoch and epoch != user.session_epoch:
        return None
    return user

# Initialize routes
with app.app_context():
    from routes import init_routes
    init_routes(app)

    # Orature — Dangme folk stories (Kenney Nyanya). Self-contained blueprint.
    try:
        from orature_routes import register_orature
        register_orature(app)
    except Exception as e:
        print(f"Orature routes skipped: {e}")

    # Community — private messages, notifications, comments, uploads and
    # translation feedback. Additive only; no existing route is replaced.
    try:
        from community import community_bp
        app.register_blueprint(community_bp)
    except Exception as e:
        print(f"Community routes skipped: {e}")

    db.create_all()

    # SQLite tuning: WAL allows concurrent reads while a student's game
    # progress is written; busy_timeout avoids "database is locked" errors.
    # Safe no-ops when using a non-SQLite database.
    try:
        if db.engine.url.get_backend_name() == 'sqlite':
            from sqlalchemy import event

            with db.engine.connect() as conn:
                conn.execute(db.text('PRAGMA journal_mode=WAL'))

            @event.listens_for(db.engine, 'connect')
            def _sqlite_pragmas(dbapi_conn, _record):
                cursor = dbapi_conn.cursor()
                cursor.execute('PRAGMA busy_timeout=5000')
                cursor.close()
            print("SQLite tuned: WAL mode + 5s busy timeout")
    except Exception as e:
        print(f"SQLite tuning skipped: {e}")

    # Migrate existing databases in place (SQLite has no automatic ALTER from
    # create_all). Existing accounts are treated as confirmed; only accounts
    # created after this migration must click the link we email them.
    try:
        from sqlalchemy import inspect
        inspector = inspect(db.engine)
        columns = [c['name'] for c in inspector.get_columns('users')]
        additions = {
            'user_type': "VARCHAR(20) DEFAULT 'general'",
            'email_confirmed': "BOOLEAN DEFAULT 1",
            'email_confirm_token': "VARCHAR(100)",
            'email_confirm_token_expiry': "DATETIME",
            'terms_accepted': "BOOLEAN DEFAULT 0",
            'session_epoch': "VARCHAR(36)",
            'avatar_url': "VARCHAR(255)",
            'role_chosen': "BOOLEAN DEFAULT 0",
            'gender': "VARCHAR(24)",
            'age_range': "VARCHAR(24)",
            'education_level': "VARCHAR(40)",
            'school': "VARCHAR(160)",
            'program': "VARCHAR(160)",
            'dangme_area': "VARCHAR(80)",
            'dialect': "VARCHAR(40)",
            'bio': "VARCHAR(400)",
        }
        # The DDL above is SQLite-flavoured. Postgres (production on Neon)
        # rejects integer defaults for BOOLEAN and has no DATETIME type, and a
        # failed ALTER aborts the transaction, so translate per dialect and
        # commit each column on its own: one bad column must never stop the
        # others (a missing mapped column breaks every users query).
        postgres = db.engine.url.get_backend_name() in ('postgresql', 'postgres')

        def _ddl_for(ddl):
            if not postgres:
                return ddl
            return (ddl.replace('BOOLEAN DEFAULT 1', 'BOOLEAN DEFAULT TRUE')
                       .replace('BOOLEAN DEFAULT 0', 'BOOLEAN DEFAULT FALSE')
                       .replace('DATETIME', 'TIMESTAMP'))

        added, failed = [], []
        for column, ddl in additions.items():
            if column in columns:
                continue
            try:
                db.session.execute(db.text(f"ALTER TABLE users ADD COLUMN {column} {_ddl_for(ddl)}"))
                db.session.commit()
                added.append(column)
            except Exception as column_error:
                db.session.rollback()
                failed.append(column)
                print(f"Migration failed for users.{column}: {column_error}")
        if added:
            print(f"Added user columns: {', '.join(added)}")
        if failed:
            raise RuntimeError(f"users table is missing columns: {', '.join(failed)}")

        # A missing index only costs a table scan on confirmation links; add it
        # once for existing databases without failing startup if it exists.
        if db.engine.url.get_backend_name() == 'sqlite':
            db.session.execute(db.text(
                "CREATE INDEX IF NOT EXISTS ix_users_email_confirm_token "
                "ON users (email_confirm_token)"
            ))
            db.session.commit()

    except Exception as e:
        db.session.rollback()
        print(f"Migration note: {e}")

if __name__ == '__main__':
    # threaded=True keeps audio/TTS requests from blocking translation.
    debug_mode = os.getenv('FLASK_DEBUG', 'false').lower() == 'true'
    app.run(host='0.0.0.0', port=10000, debug=debug_mode, threaded=True)