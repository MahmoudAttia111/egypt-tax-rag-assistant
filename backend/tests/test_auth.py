from tests.conftest import register_and_login


def test_register_login_me_and_refresh(client):
    auth = register_and_login(client, email="accountant@taxora.eg")
    access = auth["access_token"]
    refresh = auth["refresh_token"]
    assert auth["user"]["role"] == "user"

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "accountant@taxora.eg", "password": "StrongPass123!", "full_name": "Dup"},
    )
    assert dup.status_code == 409

    # Protected /me works
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access}"})
    assert me.status_code == 200
    assert me.json()["email"] == "accountant@taxora.eg"

    # Unauthenticated rejected
    unauth = client.get("/api/v1/auth/me")
    assert unauth.status_code == 401

    # Refresh token works
    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert ref.status_code == 200
    assert ref.json()["access_token"]


def test_login_invalid_and_password_reset_flow(client):
    register_and_login(client, email="reset@taxora.eg", password="OldPassword123!")

    bad = client.post("/api/v1/auth/login", json={"email": "reset@taxora.eg", "password": "WrongPassword"})
    assert bad.status_code == 401

    forgot = client.post("/api/v1/auth/forgot-password", json={"email": "reset@taxora.eg"})
    assert forgot.status_code == 200
    token = forgot.json()["reset_token_preview"]
    assert token

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "NewPassword456!"},
    )
    assert reset.status_code == 200

    old_login = client.post("/api/v1/auth/login", json={"email": "reset@taxora.eg", "password": "OldPassword123!"})
    assert old_login.status_code == 401

    new_login = client.post("/api/v1/auth/login", json={"email": "reset@taxora.eg", "password": "NewPassword456!"})
    assert new_login.status_code == 200


def test_forgot_password_emails_link_when_smtp_configured(client, monkeypatch):
    from app.core.config import settings
    from app.services import email_service

    register_and_login(client, email="reset-mail@taxora.eg")
    sent = []

    class FakeSMTP:
        def __init__(self, host, port, timeout=None):
            sent.append(("connect", host, port))

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def starttls(self):
            pass

        def login(self, user, password):
            pass

        def send_message(self, msg):
            sent.append(("message", msg["To"], msg.get_content()))

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.example.test")
    monkeypatch.setattr(settings, "SMTP_FROM", "no-reply@taxora.eg")
    monkeypatch.setattr(settings, "PASSWORD_RESET_URL", "https://app.taxora.eg/reset-password")
    monkeypatch.setattr(email_service.smtplib, "SMTP", FakeSMTP)

    r = client.post("/api/v1/auth/forgot-password", json={"email": "reset-mail@taxora.eg"})
    assert r.status_code == 200
    # With email delivery configured, the token is never returned in the response.
    assert r.json()["reset_token_preview"] is None
    messages = [s for s in sent if s[0] == "message"]
    assert messages and messages[0][1] == "reset-mail@taxora.eg"
    assert "https://app.taxora.eg/reset-password?token=" in messages[0][2]

    # Unknown emails get the same response and no email.
    sent.clear()
    r = client.post("/api/v1/auth/forgot-password", json={"email": "nobody@taxora.eg"})
    assert r.status_code == 200 and not sent
