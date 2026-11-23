import os
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager
from flask_migrate import Migrate
from flask_wtf.csrf import CSRFProtect
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

db = SQLAlchemy()
login_manager = LoginManager()
migrate = Migrate()
csrf = CSRFProtect()

# Use Redis storage in production if REDIS_URL is set; otherwise in-memory is fine
# for single-process dev. For multi-worker production, set REDIS_URL.
_limiter_storage_uri = os.getenv('REDIS_URL')
if _limiter_storage_uri:
    limiter = Limiter(key_func=get_remote_address, storage_uri=_limiter_storage_uri)
else:
    limiter = Limiter(key_func=get_remote_address)