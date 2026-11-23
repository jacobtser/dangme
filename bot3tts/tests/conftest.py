import pytest
import sys
import os
import shutil
import tempfile
from pathlib import Path

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Tests do not need the neural model warmed in the background; leaving the
# warm-up thread running can delay interpreter shutdown after the suite.
os.environ.setdefault("DISABLE_MODEL_WARMUP", "1")

# Never let the suite touch the real site.db.  A throw-away SQLite database is
# created before app.py is imported (app.py reads DATABASE_URI at import time).
TEST_DB_DIR = tempfile.mkdtemp(prefix="dangme-tests-")
TEST_DB_PATH = Path(TEST_DB_DIR) / "test.db"
os.environ["DATABASE_URI"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ.setdefault("SECRET_KEY", "test-secret-key-not-for-production")
# Email links must be stable inside tests regardless of the request host.
os.environ.setdefault("PUBLIC_APP_URL", "http://localhost:3100")

from app import app
from extensions import db
from models import User


def pytest_sessionfinish(session, exitstatus):
    """Dispose the engine before deleting the temporary database directory."""
    try:
        with app.app_context():
            db.session.remove()
            db.engine.dispose()
    finally:
        shutil.rmtree(TEST_DB_DIR, ignore_errors=True)


@pytest.fixture
def client():
    """Create a test client for the Flask app."""
    app.config['TESTING'] = True
    app.config['WTF_CSRF_ENABLED'] = False  # Disable CSRF for testing
    with app.test_client() as client:
        yield client


@pytest.fixture
def auth_client(client):
    """Create an authenticated test client."""
    # Register and login a test user
    client.post('/register', data={
        'username': 'testuser',
        'email': 'test@example.com',
        'password': 'testpass123',
        'confirm_password': 'testpass123',
        'terms': 'on',
    }, follow_redirects=True)
    # New accounts must confirm their email before signing in. In tests the
    # confirmation email is not delivered, so mark the account confirmed
    # directly — the confirmation flow itself is covered by the auth smoke test.
    with app.app_context():
        user = User.query.filter_by(username='testuser').first()
        if user is not None and not user.email_confirmed:
            user.email_confirmed = True
            db.session.commit()
    client.post('/login', data={
        'username': 'testuser',
        'password': 'testpass123'
    }, follow_redirects=True)
    return client
