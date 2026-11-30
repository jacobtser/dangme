"""Community features for the SPA: people chat, notifications, orature
comments, reviewed material uploads and translation feedback.

Everything here is additive. The existing translation, game and orature routes
are untouched; this blueprint only adds new tables and endpoints.
"""

from __future__ import annotations

import csv
import io
import os
import uuid
from datetime import datetime, timezone

from flask import Blueprint, Response, current_app, jsonify, request
from flask_login import current_user, login_required
from sqlalchemy import func, or_
from werkzeug.utils import secure_filename

from extensions import db, limiter
from models import (
    DirectMessage,
    Notification,
    StoryComment,
    StudyMaterial,
    TranslationFeedback,
    User,
)

community_bp = Blueprint("community", __name__)

MATERIAL_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "static", "uploads", "materials"
)
MATERIAL_EXTENSIONS = {
    "pdf", "doc", "docx", "ppt", "pptx", "txt", "md", "rtf", "odt",
    "jpg", "jpeg", "png", "webp", "gif",
    "mp3", "wav", "m4a", "ogg", "opus",
}
MAX_MATERIAL_BYTES = 12 * 1024 * 1024
MAX_MESSAGE_CHARS = 2000
MAX_COMMENT_CHARS = 2000


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _display_name(user: User | None) -> str:
    if not user:
        return "Deleted account"
    try:
        names = user.get_names()
    except Exception:
        names = []
    return names[0] if names else user.username


def _public_user(user: User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "name": _display_name(user),
        "avatar_url": user.avatar_url,
        "is_admin": bool(user.is_admin),
    }


def _notify(user_id: int, kind: str, title: str, body: str = "", href: str = "", actor_id: int | None = None) -> None:
    if not user_id:
        return
    try:
        db.session.add(
            Notification(
                user_id=user_id,
                actor_id=actor_id,
                kind=kind,
                title=title[:160],
                body=(body or "")[:2000],
                href=(href or "")[:255],
            )
        )
        db.session.commit()
    except Exception:
        db.session.rollback()


def _json_error(message: str, status: int = 400):
    return jsonify({"success": False, "error": message}), status


# ============================================================
# People and private messages
# ============================================================

@community_bp.route("/api/people", methods=["GET"])
@login_required
def people():
    """Everyone a learner can message, with unread counts and last activity."""
    users = (
        User.query.filter(User.id != current_user.id, User.is_active.is_(True))
        .order_by(User.username.asc())
        .all()
    )

    recent = (
        DirectMessage.query.filter(
            or_(
                DirectMessage.sender_id == current_user.id,
                DirectMessage.recipient_id == current_user.id,
            )
        )
        .order_by(DirectMessage.created_at.desc())
        .limit(1000)
        .all()
    )
    last_by_user: dict[int, DirectMessage] = {}
    for message in recent:
        other = message.recipient_id if message.sender_id == current_user.id else message.sender_id
        last_by_user.setdefault(other, message)

    unread_rows = (
        db.session.query(DirectMessage.sender_id, func.count(DirectMessage.id))
        .filter(
            DirectMessage.recipient_id == current_user.id,
            DirectMessage.read_at.is_(None),
        )
        .group_by(DirectMessage.sender_id)
        .all()
    )
    unread_by_user = {sender_id: count for sender_id, count in unread_rows}

    result = []
    for user in users:
        last = last_by_user.get(user.id)
        result.append(
            {
                **_public_user(user),
                "unread": int(unread_by_user.get(user.id, 0)),
                "last_message": (last.body[:120] if last else ""),
                "last_at": last.created_at.isoformat() if last and last.created_at else None,
                "last_mine": bool(last and last.sender_id == current_user.id),
            }
        )

    result.sort(
        key=lambda item: (
            item["last_at"] is None,
            -(datetime.fromisoformat(item["last_at"]).timestamp()) if item["last_at"] else 0,
            item["name"].lower(),
        )
    )
    return jsonify({"success": True, "people": result})


@community_bp.route("/api/messages/<username>", methods=["GET"])
@login_required
def conversation(username: str):
    other = User.query.filter_by(username=username).first()
    if not other:
        return _json_error("That learner does not exist.", 404)

    try:
        after_id = int(request.args.get("after_id", "0"))
    except (TypeError, ValueError):
        after_id = 0

    query = DirectMessage.query.filter(
        or_(
            (DirectMessage.sender_id == current_user.id) & (DirectMessage.recipient_id == other.id),
            (DirectMessage.sender_id == other.id) & (DirectMessage.recipient_id == current_user.id),
        )
    )
    if after_id:
        query = query.filter(DirectMessage.id > after_id)
    messages = query.order_by(DirectMessage.id.asc()).limit(300).all()

    if request.args.get("mark_read", "1") != "0":
        changed = (
            DirectMessage.query.filter_by(sender_id=other.id, recipient_id=current_user.id)
            .filter(DirectMessage.read_at.is_(None))
            .update({DirectMessage.read_at: _now()}, synchronize_session=False)
        )
        if changed:
            db.session.commit()

    return jsonify(
        {
            "success": True,
            "with": _public_user(other),
            "messages": [message.to_dict(current_user.id) for message in messages],
        }
    )


@community_bp.route("/api/messages/<username>", methods=["POST"])
@login_required
@limiter.limit("40/minute")
def send_message(username: str):
    other = User.query.filter_by(username=username).first()
    if not other:
        return _json_error("That learner does not exist.", 404)
    if other.id == current_user.id:
        return _json_error("You cannot message yourself.", 400)

    payload = request.get_json(silent=True) or {}
    body = str(payload.get("body") or "").strip()
    if not body:
        return _json_error("Write a message first.", 400)
    if len(body) > MAX_MESSAGE_CHARS:
        return _json_error(f"Messages are limited to {MAX_MESSAGE_CHARS} characters.", 413)

    message = DirectMessage(
        sender_id=current_user.id,
        recipient_id=other.id,
        body=body,
    )
    db.session.add(message)
    db.session.commit()

    _notify(
        other.id,
        "message",
        f"New message from {_display_name(current_user)}",
        body[:160],
        f"/app/messages?with={other.username}",
        actor_id=current_user.id,
    )

    return jsonify(
        {
            "success": True,
            "message": message.to_dict(current_user.id),
        }
    )


# ============================================================
# Notifications
# ============================================================

@community_bp.route("/api/notifications", methods=["GET"])
@login_required
def notifications():
    rows = (
        Notification.query.filter_by(user_id=current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )
    unread = Notification.query.filter_by(user_id=current_user.id).filter(
        Notification.read_at.is_(None)
    ).count()
    return jsonify(
        {
            "success": True,
            "unread": unread,
            "notifications": [row.to_dict() for row in rows],
        }
    )


@community_bp.route("/api/notifications/read", methods=["POST"])
@login_required
def read_notifications():
    payload = request.get_json(silent=True) or {}
    query = Notification.query.filter_by(user_id=current_user.id).filter(
        Notification.read_at.is_(None)
    )
    if payload.get("all"):
        changed = query.update({Notification.read_at: _now()}, synchronize_session=False)
    else:
        try:
            notification_id = int(payload.get("id"))
        except (TypeError, ValueError):
            return _json_error("A notification id is required.", 400)
        changed = query.filter(Notification.id == notification_id).update(
            {Notification.read_at: _now()}, synchronize_session=False
        )
    db.session.commit()
    return jsonify({"success": True, "updated": int(changed)})


# ============================================================
# Orature comments and replies
# ============================================================

def _comment_tree(story_id: str) -> list[dict]:
    rows = (
        StoryComment.query.filter_by(story_id=story_id)
        .order_by(StoryComment.created_at.asc())
        .limit(500)
        .all()
    )
    by_id = {row.id: row.to_dict(current_user) for row in rows if not row.parent_id}
    replies: dict[int, list[dict]] = {}
    for row in rows:
        if row.parent_id:
            replies.setdefault(row.parent_id, []).append(row.to_dict(current_user))
    for comment_id, items in replies.items():
        if comment_id in by_id:
            by_id[comment_id]["replies"] = items
    for comment in by_id.values():
        comment.setdefault("replies", [])
    # Newest first for top-level comments; replies stay chronological.
    return sorted(by_id.values(), key=lambda item: item.get("created_at") or "", reverse=True)


@community_bp.route("/api/orature/<story_id>/comments", methods=["GET"])
@login_required
def story_comments(story_id: str):
    return jsonify({"success": True, "comments": _comment_tree(story_id)})


@community_bp.route("/api/orature/<story_id>/comments", methods=["POST"])
@login_required
@limiter.limit("20/minute")
def add_story_comment(story_id: str):
    payload = request.get_json(silent=True) or {}
    body = str(payload.get("body") or "").strip()
    if not body:
        return _json_error("Write a comment first.", 400)
    if len(body) > MAX_COMMENT_CHARS:
        return _json_error(f"Comments are limited to {MAX_COMMENT_CHARS} characters.", 413)

    parent_id = payload.get("parent_id")
    parent = None
    if parent_id not in (None, "", 0, "0"):
        try:
            parent = db.session.get(StoryComment, int(parent_id))
        except (TypeError, ValueError):
            parent = None
        if not parent or parent.story_id != story_id or parent.deleted:
            return _json_error("That comment no longer exists.", 404)

    comment = StoryComment(
        story_id=story_id[:120],
        user_id=current_user.id,
        parent_id=parent.id if parent else None,
        body=body,
    )
    db.session.add(comment)
    db.session.commit()

    if parent and parent.user_id != current_user.id:
        _notify(
            parent.user_id,
            "comment_reply",
            f"{_display_name(current_user)} replied to your comment",
            body[:160],
            f"/app/orature?story={story_id}#comments",
            actor_id=current_user.id,
        )

    return jsonify({"success": True, "comment": comment.to_dict(current_user)})


@community_bp.route("/api/orature/comments/<int:comment_id>", methods=["DELETE"])
@login_required
def delete_story_comment(comment_id: int):
    comment = db.session.get(StoryComment, comment_id)
    if not comment or comment.deleted:
        return _json_error("That comment no longer exists.", 404)
    if comment.user_id != current_user.id and not current_user.is_admin:
        return _json_error("You can only delete your own comments.", 403)
    comment.deleted = True
    comment.body = ""
    db.session.commit()
    return jsonify({"success": True})


# ============================================================
# Uploads for review
# ============================================================

def _material_kind(filename: str, supplied: str | None) -> str:
    value = (supplied or "").strip().lower()
    if value in {"document", "picture", "audio", "other"}:
        return value
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext in {"jpg", "jpeg", "png", "webp", "gif"}:
        return "picture"
    if ext in {"mp3", "wav", "m4a", "ogg", "opus"}:
        return "audio"
    if ext in {"pdf", "doc", "docx", "ppt", "pptx", "txt", "md", "rtf", "odt"}:
        return "document"
    return "other"


@community_bp.route("/api/materials", methods=["GET"])
@login_required
def list_materials():
    scope = (request.args.get("scope") or "public").strip().lower()
    query = StudyMaterial.query

    if scope == "review":
        if not current_user.is_admin:
            return _json_error("Admin access required.", 403)
        status = (request.args.get("status") or "pending").strip().lower()
        if status in {"pending", "approved", "rejected", "all"}:
            if status != "all":
                query = query.filter_by(status=status)
        query = query.order_by(StudyMaterial.created_at.asc())
    elif scope == "mine":
        query = query.filter_by(user_id=current_user.id).order_by(
            StudyMaterial.created_at.desc()
        )
    else:
        query = query.filter_by(status="approved", visibility="public").order_by(
            StudyMaterial.created_at.desc()
        )

    rows = query.limit(200).all()
    return jsonify(
        {
            "success": True,
            "materials": [row.to_dict(current_user) for row in rows],
            "is_admin": bool(current_user.is_admin),
        }
    )


@community_bp.route("/api/materials", methods=["POST"])
@login_required
@limiter.limit("10/hour")
def upload_material():
    title = str(request.form.get("title") or "").strip()
    description = str(request.form.get("description") or "").strip()
    visibility = str(request.form.get("visibility") or "public").strip().lower()
    supplied_kind = request.form.get("kind")

    if not title:
        return _json_error("Give the upload a title.", 400)
    if visibility not in {"public", "developers"}:
        return _json_error("Choose who can see this upload.", 400)

    upload = request.files.get("file")
    if not upload or not upload.filename:
        return _json_error("Choose a file to upload.", 400)

    original = secure_filename(upload.filename)
    if not original or "." not in original:
        return _json_error("That file type is not supported.", 400)
    extension = original.rsplit(".", 1)[-1].lower()
    if extension not in MATERIAL_EXTENSIONS:
        return _json_error(
            "Use a PDF, Word/PowerPoint file, text file, picture or audio clip.", 400
        )

    upload.stream.seek(0, os.SEEK_END)
    size = upload.stream.tell()
    upload.stream.seek(0)
    if size <= 0:
        return _json_error("That file is empty.", 400)
    if size > MAX_MATERIAL_BYTES:
        return _json_error("Files are limited to 12 MB.", 413)

    os.makedirs(MATERIAL_DIR, exist_ok=True)
    stored = f"{uuid.uuid4().hex[:12]}-{original}"
    upload.save(os.path.join(MATERIAL_DIR, stored))

    material = StudyMaterial(
        user_id=current_user.id,
        title=title[:160],
        description=description[:2000],
        kind=_material_kind(original, supplied_kind),
        filename=stored,
        original_name=original[:255],
        mime_type=(upload.mimetype or "")[:120],
        visibility=visibility,
        status="pending",
    )
    db.session.add(material)
    db.session.commit()

    return jsonify({"success": True, "material": material.to_dict(current_user)})


@community_bp.route("/api/materials/<int:material_id>/review", methods=["POST"])
@login_required
def review_material(material_id: int):
    if not current_user.is_admin:
        return _json_error("Admin access required.", 403)
    material = db.session.get(StudyMaterial, material_id)
    if not material:
        return _json_error("That upload no longer exists.", 404)

    payload = request.get_json(silent=True) or {}
    status = str(payload.get("status") or "").strip().lower()
    if status not in {"approved", "rejected", "pending"}:
        return _json_error("Choose approved, rejected or pending.", 400)

    material.status = status
    material.review_note = str(payload.get("note") or "").strip()[:2000] or None
    material.reviewer_id = current_user.id
    material.reviewed_at = _now()
    db.session.commit()

    if material.user_id != current_user.id:
        _notify(
            material.user_id,
            "material_review",
            f"Your upload “{material.title}” was {status}",
            material.review_note or "",
            "/app/uploads",
            actor_id=current_user.id,
        )

    return jsonify({"success": True, "material": material.to_dict(current_user)})


@community_bp.route("/api/materials/<int:material_id>", methods=["DELETE"])
@login_required
def delete_material(material_id: int):
    material = db.session.get(StudyMaterial, material_id)
    if not material:
        return _json_error("That upload no longer exists.", 404)
    if material.user_id != current_user.id and not current_user.is_admin:
        return _json_error("You can only remove your own uploads.", 403)
    try:
        path = os.path.join(MATERIAL_DIR, material.filename)
        if os.path.isfile(path):
            os.remove(path)
    except OSError:
        pass
    db.session.delete(material)
    db.session.commit()
    return jsonify({"success": True})


# ============================================================
# Translation feedback and known variants
# ============================================================

@community_bp.route("/api/translate/feedback", methods=["POST"])
@login_required
@limiter.limit("60/hour")
def add_translation_feedback():
    payload = request.get_json(silent=True) or {}
    source = str(payload.get("source_text") or "").strip()
    machine = str(payload.get("machine_translation") or "").strip()
    suggestion = str(payload.get("suggested_translation") or "").strip()
    reason = str(payload.get("reason") or "").strip().lower()
    note = str(payload.get("note") or "").strip()
    dialect = str(payload.get("dialect") or "").strip()
    source_lang = str(payload.get("source_language") or "english").strip().lower()
    target_lang = str(payload.get("target_language") or "dangme").strip().lower()
    model = str(payload.get("model") or "").strip()[:40]

    if not source:
        return _json_error("The original text is missing.", 400)
    if not suggestion and reason not in {"wrong", "unnatural", "spelling", "dialect", "other"}:
        return _json_error("Add a suggested translation or choose what is wrong.", 400)
    if len(source) > 5000 or len(suggestion) > 5000 or len(note) > 2000:
        return _json_error("That feedback is too long.", 413)

    feedback = TranslationFeedback(
        user_id=current_user.id,
        username=current_user.username,
        source_text=source,
        source_language=source_lang,
        target_language=target_lang,
        model=model or None,
        machine_translation=machine or None,
        suggested_translation=suggestion or None,
        dialect=dialect[:20] or None,
        reason=reason[:40] or None,
        note=note or None,
    )
    db.session.add(feedback)
    db.session.commit()

    return jsonify({"success": True, "feedback": feedback.to_dict()})


@community_bp.route("/api/translate/feedback", methods=["GET"])
@login_required
def list_translation_feedback():
    if not current_user.is_admin:
        return _json_error("Admin access required.", 403)

    query = TranslationFeedback.query.order_by(TranslationFeedback.created_at.desc())
    dialect = (request.args.get("dialect") or "").strip()
    if dialect:
        query = query.filter_by(dialect=dialect)
    status = (request.args.get("status") or "").strip().lower()
    if status in {"pending", "approved", "rejected"}:
        query = query.filter_by(status=status)
    as_csv = (request.args.get("format") or "").lower() == "csv"
    try:
        offset = max(0, int(request.args.get("offset") or 0))
        limit = min(200, max(1, int(request.args.get("limit") or 50)))
    except ValueError:
        return _json_error("offset and limit must be numbers.", 400)
    # The CSV export is the full record for model training: no page limit.
    rows = query.all() if as_csv else query.offset(offset).limit(limit + 1).all()

    if as_csv:
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(
            [
                "id", "created_at", "username", "source_language", "target_language",
                "source_text", "machine_translation", "suggested_translation",
                "dialect", "reason", "note", "model", "status",
            ]
        )
        for row in rows:
            writer.writerow(
                [
                    row.id, row.created_at.isoformat() if row.created_at else "",
                    row.username, row.source_language, row.target_language,
                    row.source_text, row.machine_translation or "",
                    row.suggested_translation or "", row.dialect or "",
                    row.reason or "", row.note or "", row.model or "", row.status,
                ]
            )
        return Response(
            buffer.getvalue(),
            mimetype="text/csv",
            headers={
                "Content-Disposition": "attachment; filename=dangme-translation-feedback.csv"
            },
        )

    has_more = len(rows) > limit
    counts = dict(
        db.session.query(TranslationFeedback.status, func.count(TranslationFeedback.id))
        .group_by(TranslationFeedback.status)
        .all()
    )
    return jsonify({
        "success": True,
        "feedback": [row.to_dict() for row in rows[:limit]],
        "has_more": has_more,
        "counts": counts,
    })


@community_bp.route("/api/translate/feedback/<int:feedback_id>/review", methods=["POST"])
@login_required
def review_translation_feedback(feedback_id: int):
    """Approve or reject one suggestion. Approved ones show as alternatives."""
    if not current_user.is_admin:
        return _json_error("Admin access required.", 403)
    row = db.session.get(TranslationFeedback, feedback_id)
    if not row:
        return _json_error("That suggestion no longer exists.", 404)
    status = str((request.get_json(silent=True) or {}).get("status") or "").strip().lower()
    if status not in {"approved", "rejected", "pending"}:
        return _json_error("Choose approved, rejected or pending.", 400)
    row.status = status
    db.session.commit()
    if row.user_id != current_user.id and status == "approved":
        _notify(
            row.user_id,
            "translation_review",
            "Your translation suggestion was accepted",
            (row.suggested_translation or row.source_text)[:140],
            "/translate",
            actor_id=current_user.id,
        )
    return jsonify({"success": True, "feedback": row.to_dict()})


_dictionary_index: dict[str, dict[str, list[str]]] = {}


def _dictionary_forms(table: dict, table_name: str, key: str) -> list[str]:
    """Every dictionary form for ``key`` (case-insensitive, all entries).

    Dictionary values are lists: one English word can have several Dangme
    forms (and the reverse), and learners should see all of them.
    """
    index = _dictionary_index.get(table_name)
    if index is None:
        index = {}
        for raw_key, raw_value in table.items():
            values = raw_value if isinstance(raw_value, list) else [raw_value]
            bucket = index.setdefault(str(raw_key).casefold().strip(), [])
            for value in values:
                text = str(value or "").strip()
                if text and text not in bucket:
                    bucket.append(text)
        _dictionary_index[table_name] = index
    return index.get(key, [])[:8]


@community_bp.route("/api/translate/variants", methods=["GET"])
@login_required
def translation_variants():
    """Known alternatives for one word or phrase, grouped by source.

    The classic rule dictionary stores one preferred form. Community-approved
    feedback adds the alternatives learners have submitted, including a dialect
    label when they supplied one.
    """
    text = (request.args.get("text") or "").strip()
    source_lang = (request.args.get("from") or "english").strip().lower()
    target_lang = (request.args.get("to") or "dangme").strip().lower()
    if not text:
        return jsonify({"success": True, "variants": []})

    key = text.casefold().strip()
    variants: list[dict] = []
    seen: set[tuple[str, str]] = set()

    def add(value: str, source: str, dialect: str | None = None) -> None:
        value = (value or "").strip()
        if not value:
            return
        fingerprint = (value.casefold(), (dialect or "").casefold())
        if fingerprint in seen:
            return
        seen.add(fingerprint)
        variants.append({"text": value, "source": source, "dialect": dialect})

    try:
        from routes import translator  # local import avoids a circular import

        rules = translator.rules.translations
        table_name = {
            ("english", "dangme"): "english_to_dangme",
            ("dangme", "english"): "dangme_to_english",
        }.get((source_lang, target_lang))
        if table_name:
            for value in _dictionary_forms(rules.get(table_name, {}), table_name, key):
                add(value, "dictionary")
    except Exception as exc:  # the community list below still answers
        current_app.logger.warning("Dictionary variants unavailable: %s", exc)

    rows = (
        TranslationFeedback.query.filter_by(status="approved")
        .filter(func.lower(TranslationFeedback.source_text) == key)
        .order_by(TranslationFeedback.created_at.desc())
        .limit(50)
        .all()
    )
    for row in rows:
        if row.source_language == source_lang and row.target_language == target_lang:
            add(row.suggested_translation or "", "community", row.dialect)

    return jsonify({"success": True, "variants": variants})
