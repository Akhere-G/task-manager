from flask import Blueprint, jsonify, request
from flask.typing import ResponseReturnValue
from flask_jwt_extended import jwt_required

from app.schemas.task_schema import (
    ReviewDaySchema,
    ReviewSectionQuerySchema,
    TaskPageSchema,
)
from app.services.review_service import review_section, upcoming_days
from app.utils.auth import authenticated_user_id

review_bp = Blueprint("review", __name__)


@review_bp.route(
    "/api/review/weekly/<any(completed, slipped, upcoming, stale):section>",
    methods=["GET"],
)
@jwt_required()
def get_review_section_route(section: str) -> ResponseReturnValue:
    query = ReviewSectionQuerySchema().load(request.args)
    page = review_section(
        authenticated_user_id(),
        section,
        query.get("zone"),
        query["page"],
        query["limit"],
    )
    return jsonify(TaskPageSchema().dump(page))


@review_bp.route("/api/review/weekly/upcoming-days", methods=["GET"])
@jwt_required()
def get_upcoming_days_route() -> ResponseReturnValue:
    days = upcoming_days(authenticated_user_id(), request.args.get("zone"))
    return jsonify(ReviewDaySchema(many=True).dump(days))
