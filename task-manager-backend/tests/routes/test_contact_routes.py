from typing import Any
from unittest import mock

import pytest
from flask import Flask
from flask.testing import FlaskClient
from sqlalchemy import select

from app.database import db
from app.models import Enquiry
from app.services import enquiry_service, mail_service
from tests.builders import CONTACT


def saved_enquiry(app: Flask) -> Enquiry:
    with app.app_context():
        return db.session.scalars(select(Enquiry)).one()


def test_message_is_html_escaped() -> None:
    html = enquiry_service.enquiry_html(
        "<b>Ann</b>", "a@b.co", "Hi", "<script>alert(1)</script>"
    )
    assert "<script>" not in html
    assert "&lt;script&gt;" in html
    assert "<b>Ann</b>" not in html


def test_valid_enquiry_sends_with_reply_to(app: Flask, client: FlaskClient) -> None:
    with mock.patch.object(mail_service, "MailerSendClient") as ms:
        response = client.post("/api/contact", json=CONTACT)
    assert response.status_code == 201
    sent = ms.return_value.emails.send.call_args[0][0]
    assert sent.reply_to.email == "ann@example.com"
    assert sent.subject == "[Contact] Bug Report"
    enquiry = saved_enquiry(app)
    assert enquiry.email == "ann@example.com"
    assert enquiry.sent_at is not None


def test_mailer_failure_still_saves_the_enquiry(
    app: Flask, client: FlaskClient
) -> None:
    with mock.patch.object(mail_service, "MailerSendClient") as ms:
        ms.return_value.emails.send.side_effect = RuntimeError("provider down")
        response = client.post("/api/contact", json=CONTACT)
    assert response.status_code == 201
    assert "provider down" not in response.get_data(as_text=True)
    enquiry = saved_enquiry(app)
    assert enquiry.message == CONTACT["message"]
    assert enquiry.sent_at is None


@pytest.mark.parametrize("body", [None, [], {}, {**CONTACT, "message": "short"}])
def test_invalid_bodies_return_400(client: FlaskClient, body: Any) -> None:
    assert client.post("/api/contact", json=body).status_code == 400
