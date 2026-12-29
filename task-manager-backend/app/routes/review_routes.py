from flask import Blueprint, jsonify, request
from flask.typing import ResponseReturnValue
from flask_jwt_extended import jwt_required

from app.schemas.task_schema import WeeklyReviewSchema
from app.services.review_service import weekly_review
from app.utils.auth import authenticated_user_id

review_bp = Blueprint("review", __name__)


@review_bp.route("/api/review/weekly", methods=["GET"])
@jwt_required()
def get_weekly_review_route() -> ResponseReturnValue:
    review = weekly_review(authenticated_user_id(), request.args.get("zone"))
    return jsonify(WeeklyReviewSchema().dump(review))
