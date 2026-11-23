from extensions import db
from flask_login import UserMixin
from datetime import datetime, timezone, timedelta
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy import event
from sqlalchemy.exc import IntegrityError
from uuid import uuid4
import re
import json

class User(UserMixin, db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(db.String(36), unique=True, default=lambda: str(uuid4()))
    username = db.Column(db.String(20), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password = db.Column(db.String(128), nullable=False)
    is_admin = db.Column(db.Boolean, default=False)
    is_active = db.Column(db.Boolean, default=True)
    user_type = db.Column(db.String(20), default='general')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    last_login = db.Column(db.DateTime, nullable=True)
    full_names = db.Column(db.Text, nullable=True)
    
    # Email confirmation fields
    email_confirmed = db.Column(db.Boolean, default=False, nullable=False)
    email_confirm_token = db.Column(db.String(100), nullable=True, index=True)
    email_confirm_token_expiry = db.Column(db.DateTime, nullable=True)

    # Password recovery fields
    reset_token = db.Column(db.String(100), nullable=True, index=True)
    reset_token_expiry = db.Column(db.DateTime, nullable=True)
    
    # Terms of service / privacy consent
    terms_accepted = db.Column(db.Boolean, default=False, nullable=False)

    # Rotated on password reset so existing sessions are invalidated.
    session_epoch = db.Column(db.String(36), default=lambda: str(uuid4()), nullable=True)
    avatar_url = db.Column(db.String(255), nullable=True)
    
    logs = db.relationship('ActivityLog', backref='user', lazy=True)

    def __init__(self, **kwargs):
        super(User, self).__init__(**kwargs)
        if 'username' in kwargs:
            self.username = self.clean_username(kwargs['username'])

    @staticmethod
    def clean_username(username):
        """Sanitize username input"""
        return re.sub(r'[^a-zA-Z0-9_\.]', '', username.strip())

    def set_password(self, password):
        """Hash and set password"""
        if len(password) < 8:
            raise ValueError("Password must be at least 8 characters")
        self.password = generate_password_hash(
            password,
            method='pbkdf2:sha256:600000',
            salt_length=16
        )

    def check_password(self, password):
        """Verify password against hash"""
        return check_password_hash(self.password, password)

    def get_names(self):
        """Return the list of display names for this user.

        Always returns a non-empty list of strings, so callers can safely do
        ``", ".join(user.get_names())``. Stored values are either plain text
        or a JSON list; anything else (a bare number, null, an object) falls
        back to the username instead of raising.
        """
        if self.full_names:
            try:
                parsed = json.loads(self.full_names)
            except (json.JSONDecodeError, TypeError):
                parsed = self.full_names
            if isinstance(parsed, list):
                cleaned = [str(n).strip() for n in parsed if str(n).strip()]
                if cleaned:
                    return cleaned
            elif isinstance(parsed, str) and parsed.strip():
                return [parsed.strip()]
        return [self.username]

    def generate_reset_token(self, expires_in=3600):
        """Generate password reset token"""
        from uuid import uuid4
        
        self.reset_token = str(uuid4())
        self.reset_token_expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
        return self.reset_token

    def verify_reset_token(self, token):
        """Verify reset token validity.

        SQLite returns naive datetimes even though the token was created with
        ``datetime.now(timezone.utc)``. Normalise before comparing, otherwise
        every reset link raises ``TypeError: can't compare offset-naive and
        offset-aware datetimes``.
        """
        expiry = self.reset_token_expiry
        if expiry is not None and expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        return bool(
            token
            and self.reset_token == token
            and expiry
            and expiry > datetime.now(timezone.utc)
        )

    def clear_reset_token(self):
        """Clear reset token after use"""
        self.reset_token = None
        self.reset_token_expiry = None

    def generate_email_confirm_token(self, expires_in=86400):
        """Generate a single-use email confirmation token (24 hours by default)."""
        self.email_confirm_token = str(uuid4())
        self.email_confirm_token_expiry = (
            datetime.now(timezone.utc) + timedelta(seconds=expires_in)
        )
        return self.email_confirm_token

    def verify_email_confirm_token(self, token):
        """True while *token* matches and has not expired."""
        if not token:
            return False
        expiry = self.email_confirm_token_expiry
        # SQLite returns naive datetimes; normalise before comparing.
        if expiry is not None and expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        return bool(
            self.email_confirm_token == token
            and expiry
            and expiry > datetime.now(timezone.utc)
        )

    def clear_email_confirm_token(self):
        """Clear the email confirmation token after it has been used."""
        self.email_confirm_token = None
        self.email_confirm_token_expiry = None

    def get_public_info(self):
        """Return safe user data for public views"""
        return {
            'public_id': self.public_id,
            'username': self.username,
            'is_admin': self.is_admin,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class ActivityLog(db.Model):
    __tablename__ = 'activity_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    username = db.Column(db.String(20), nullable=False, index=True)
    ip_address = db.Column(db.String(45), nullable=False, index=True)
    user_agent = db.Column(db.Text, nullable=True)
    action = db.Column(db.String(100), nullable=False)
    details = db.Column(db.Text, nullable=True)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    status_code = db.Column(db.Integer, nullable=True)

    @classmethod
    def create_entry(cls, user, action, ip_address, **kwargs):
        """Helper method to create log entries"""
        try:
            entry = cls(
                user_id=user.id,
                username=user.username,
                ip_address=ip_address,
                action=action,
                **kwargs
            )
            db.session.add(entry)
            db.session.commit()
            return entry
        except Exception as e:
            db.session.rollback()
            print(f"Failed to log activity: {e}")
            return None


class TranslationCorrection(db.Model):
    """Model for user-submitted translation corrections"""
    __tablename__ = 'translation_corrections'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    username = db.Column(db.String(20), nullable=False)
    
    # Original translation
    dangme_word = db.Column(db.String(200), nullable=False)
    current_english = db.Column(db.String(200), nullable=True)
    
    # Suggested correction
    suggested_english = db.Column(db.String(200), nullable=False)
    
    # Additional context
    reason = db.Column(db.Text, nullable=True)
    context = db.Column(db.Text, nullable=True)
    
    # Status tracking
    status = db.Column(db.String(20), default='pending')  # pending, approved, rejected
    reviewed_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    reviewed_at = db.Column(db.DateTime, nullable=True)
    admin_notes = db.Column(db.Text, nullable=True)
    
    # Timestamps
    submitted_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    
    # Relationships
    submitter = db.relationship('User', foreign_keys=[user_id], backref='submitted_corrections')
    reviewer = db.relationship('User', foreign_keys=[reviewed_by], backref='reviewed_corrections')
    
    def to_dict(self):
        """Convert to dictionary for API responses"""
        return {
            'id': self.id,
            'user_id': self.user_id,
            'username': self.username,
            'dangme_word': self.dangme_word,
            'current_english': self.current_english,
            'suggested_english': self.suggested_english,
            'reason': self.reason,
            'context': self.context,
            'status': self.status,
            'reviewed_by': self.reviewed_by,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'admin_notes': self.admin_notes,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None
        }


class TimeGameProgress(db.Model):
    """Model to track user progress in Time & Seasons game"""
    __tablename__ = 'time_game_progress'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True, index=True)
    total_questions = db.Column(db.Integer, default=0)
    correct_answers = db.Column(db.Integer, default=0)
    score = db.Column(db.Integer, default=0)
    streak = db.Column(db.Integer, default=0)
    high_score = db.Column(db.Integer, default=0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', backref=db.backref('time_progress', uselist=False))


class VocabGameProgress(db.Model):
    """Track user progress in the Vocabulary Game"""
    __tablename__ = 'vocab_game_progress'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    score = db.Column(db.Integer, default=0)
    high_score = db.Column(db.Integer, default=0)
    streak = db.Column(db.Integer, default=0)
    total_questions = db.Column(db.Integer, default=0)
    correct_answers = db.Column(db.Integer, default=0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    user = db.relationship('User', backref=db.backref('vocab_progress', lazy=True))


class NumberGameProgress(db.Model):
    """Track user progress in the Numbering Game"""
    __tablename__ = 'number_game_progress'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    current_level = db.Column(db.Integer, default=1)
    score = db.Column(db.Integer, default=0)
    high_score = db.Column(db.Integer, default=0)
    streak = db.Column(db.Integer, default=0)
    total_questions = db.Column(db.Integer, default=0)
    correct_answers = db.Column(db.Integer, default=0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    user = db.relationship('User', backref=db.backref('number_progress', lazy=True))


class MathGameProgress(db.Model):
    """Track user progress in the Math Game"""
    __tablename__ = 'math_game_progress'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    current_level = db.Column(db.Integer, default=1)
    score = db.Column(db.Integer, default=0)
    high_score = db.Column(db.Integer, default=0)
    streak = db.Column(db.Integer, default=0)
    total_questions = db.Column(db.Integer, default=0)
    correct_answers = db.Column(db.Integer, default=0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', backref=db.backref('math_progress', lazy=True))


class CurrencyGameProgress(db.Model):
    """Track user progress in the Currency Game"""
    __tablename__ = 'currency_game_progress'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True, index=True)
    current_level = db.Column(db.Integer, default=1)
    score = db.Column(db.Integer, default=0)
    high_score = db.Column(db.Integer, default=0)
    streak = db.Column(db.Integer, default=0)
    total_questions = db.Column(db.Integer, default=0)
    correct_answers = db.Column(db.Integer, default=0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', backref=db.backref('currency_progress', lazy=True))


# Helper function to log activities
def log_activity(user_id, username, ip_address, action, details=None):
    """Helper function to log user activities"""
    try:
        log = ActivityLog(
            user_id=user_id,
            username=username,
            ip_address=ip_address,
            action=action,
            details=details
        )
        db.session.add(log)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Failed to log activity: {e}")


# ============================================================
# INDEXES
# ============================================================

# Indexes for better query performance
# Note: These will be created automatically by SQLAlchemy
# via the __table_args__ or index=True in column definitions

# SQLAlchemy event hooks
@event.listens_for(User, 'before_insert')
def before_user_insert(mapper, connection, target):
    """Validate user before insert"""
    if not target.username or len(target.username) < 3:
        raise ValueError("Username must be at least 3 characters")

@event.listens_for(ActivityLog, 'before_insert')
def before_log_insert(mapper, connection, target):
    """Set default timestamp if not provided"""
    if not target.timestamp:
        target.timestamp = datetime.now(timezone.utc)


# ============================================================
# NEW GAME PROGRESS MODELS
# ============================================================

class GeneralGameProgress(db.Model):
    """Track user progress across all new games"""
    __tablename__ = 'general_game_progress'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    game_type = db.Column(db.String(50), nullable=False, index=True)
    score = db.Column(db.Integer, default=0)
    high_score = db.Column(db.Integer, default=0)
    streak = db.Column(db.Integer, default=0)
    total_questions = db.Column(db.Integer, default=0)
    correct_answers = db.Column(db.Integer, default=0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', backref=db.backref('general_game_progress', lazy=True))

    __table_args__ = (
        db.Index('idx_user_game_type', 'user_id', 'game_type'),
    )


class DailyChallengeProgress(db.Model):
    """Track daily challenge completion and streaks"""
    __tablename__ = 'daily_challenge_progress'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    challenge_date = db.Column(db.String(20), nullable=False)
    completed = db.Column(db.Boolean, default=False)
    score = db.Column(db.Integer, default=0)
    streak = db.Column(db.Integer, default=0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', backref=db.backref('daily_challenges', lazy=True))


class FlashcardReview(db.Model):
    """Persist flashcard SM-2 review data"""
    __tablename__ = 'flashcard_reviews'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    word = db.Column(db.String(200), nullable=False)
    easiness = db.Column(db.Float, default=2.5)
    interval = db.Column(db.Integer, default=0)
    repetitions = db.Column(db.Integer, default=0)
    next_review = db.Column(db.DateTime, nullable=True)
    last_reviewed = db.Column(db.DateTime, nullable=True)
    total_reviews = db.Column(db.Integer, default=0)
    correct_count = db.Column(db.Integer, default=0)

    user = db.relationship('User', backref=db.backref('flashcard_reviews', lazy=True))


class GameLevelProgress(db.Model):
    """Persisted 1–5 level for every game.

    ``auto`` keeps the classic "just play" behaviour: the server promotes a
    learner after a strong round (>= 80% accuracy). Choosing a level explicitly
    turns auto off until the learner picks "Auto" again.
    """
    __tablename__ = 'game_level_progress'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    game_type = db.Column(db.String(50), nullable=False, index=True)
    level = db.Column(db.Integer, default=1, nullable=False)
    auto = db.Column(db.Boolean, default=True, nullable=False)
    best_score = db.Column(db.Integer, default=0)
    plays = db.Column(db.Integer, default=0)
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    user = db.relationship('User', backref=db.backref('game_levels', lazy=True))

    __table_args__ = (
        db.UniqueConstraint('user_id', 'game_type', name='uq_user_game_level'),
    )


class GameSession(db.Model):
    __tablename__ = 'game_sessions'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    game_type = db.Column(db.String(50), nullable=False, index=True)
    score = db.Column(db.Integer, default=0)
    high_score = db.Column(db.Integer, default=0)
    total_questions = db.Column(db.Integer, default=0)
    correct_answers = db.Column(db.Integer, default=0)
    accuracy = db.Column(db.Float, default=0.0)
    played_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    user = db.relationship('User', backref=db.backref('game_sessions', lazy='dynamic'))

    __table_args__ = (
        db.Index('idx_session_user_game', 'user_id', 'game_type'),
    )