from flask import Blueprint, jsonify
from flask.typing import ResponseReturnValue

from app.extensions import limiter
from app.schemas.contact_schema import ContactSchema
from app.services.enquiry_service import submit_enquiry
from app.utils.http import get_json_body

mail_bp = Blueprint("contact", __name__)


@mail_bp.route("/api/contact", methods=["POST"])
@limiter.limit("3 per hour")
def handle_contact() -> ResponseReturnValue:
    data = ContactSchema().load(get_json_body())

    submit_enquiry(data)

    return jsonify({"message": "Enquiry sent successfully"}), 201
