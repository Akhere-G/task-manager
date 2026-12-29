from flask import Blueprint, jsonify, request
from flask.typing import ResponseReturnValue
from flask_jwt_extended import jwt_required

from app.exceptions import AIUnavailable
from app.extensions import ai_daily_limit, limiter, user_key
from app.schemas.ai_schema import DecomposeRequestSchema, ParseTaskRequestSchema
from app.services.ai_service import (
    decompose_task,
    generate_daily_brief,
    parse_task_with_ai,
    suggest_priorities,
    summarise_week,
)
from app.utils.auth import authenticated_user_id
from app.utils.http import get_json_body

ai_bp = Blueprint("ai", __name__)


@ai_bp.route("/api/ai/daily-brief", methods=["GET"])
@jwt_required()
@limiter.limit(ai_daily_limit, key_func=user_key, scope="ai-brief")
def get_daily_brief_route() -> ResponseReturnValue:
    user_id = authenticated_user_id()

    brief, actions, is_fallback = generate_daily_brief(user_id, request.args.get("tz"))

    return jsonify(
        {"success": True, "brief": brief, "actions": actions, "fallback": is_fallback}
    ), 200


@ai_bp.route("/api/ai/parse-task", methods=["POST"])
@jwt_required()
@limiter.limit("10 per hour")
@limiter.limit(ai_daily_limit, key_func=user_key, scope="ai-daily")
def parse_task_route() -> ResponseReturnValue:
    data = ParseTaskRequestSchema().load(get_json_body())
    return jsonify(parse_task_with_ai(authenticated_user_id(), data["text"]))


@ai_bp.route("/api/ai/decompose", methods=["POST"])
@jwt_required()
@limiter.limit("10 per hour")
@limiter.limit(ai_daily_limit, key_func=user_key, scope="ai-daily")
def decompose_task_route() -> ResponseReturnValue:
    data = DecomposeRequestSchema().load(get_json_body())

    tasks = decompose_task(
        data["title"],
        data.get("description") or "",
        data.get("start_at") or "",
        data.get("end_at") or "",
        data["existing_subtasks"],
    )
    if not tasks:
        raise AIUnavailable("Could not decompose the task.")

    return jsonify({"tasks": tasks})


@ai_bp.route("/api/ai/suggest-priorities", methods=["POST"])
@jwt_required()
@limiter.limit("10 per hour")
@limiter.limit(ai_daily_limit, key_func=user_key, scope="ai-daily")
def suggest_priorities_route() -> ResponseReturnValue:
    return jsonify({"suggestions": suggest_priorities(authenticated_user_id())})


@ai_bp.route("/api/ai/weekly-review", methods=["POST"])
@jwt_required()
@limiter.limit("10 per hour")
@limiter.limit(ai_daily_limit, key_func=user_key, scope="ai-daily")
def weekly_review_summary_route() -> ResponseReturnValue:
    summary, actions = summarise_week(authenticated_user_id(), request.args.get("zone"))
    return jsonify({"summary": summary, "actions": actions})
