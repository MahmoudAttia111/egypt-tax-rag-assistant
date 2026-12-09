"""Transactional email (password reset). Uses SMTP when configured; otherwise does nothing."""
from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from urllib.parse import quote

from app.core.config import settings

logger = logging.getLogger("taxora.email")


def is_email_configured() -> bool:
    return bool(settings.SMTP_HOST and settings.SMTP_FROM)


def build_reset_link(token: str) -> str:
    return f"{settings.PASSWORD_RESET_URL.rstrip('/')}?token={quote(token)}"


def send_password_reset_email(to_email: str, token: str, language: str = "ar") -> None:
    """Runs as a background task so the response time doesn't reveal whether the account exists."""
    if not is_email_configured():
        return
    link = build_reset_link(token)
    minutes = settings.PASSWORD_RESET_EXPIRE_MINUTES
    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email
    if language == "ar":
        msg["Subject"] = "Taxora AI — إعادة تعيين كلمة المرور"
        body = (
            "تلقينا طلباً لإعادة تعيين كلمة المرور لحسابك في Taxora AI.\n\n"
            f"افتح الرابط التالي لاختيار كلمة مرور جديدة (صالح لمدة {minutes} دقيقة):\n{link}\n\n"
            "إذا لم تطلب ذلك، تجاهل هذه الرسالة."
        )
    else:
        msg["Subject"] = "Taxora AI — Reset your password"
        body = (
            "We received a request to reset the password for your Taxora AI account.\n\n"
            f"Open this link to choose a new password (valid for {minutes} minutes):\n{link}\n\n"
            "If you didn't request this, you can ignore this email."
        )
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            if settings.SMTP_USE_TLS:
                smtp.starttls()
            if settings.SMTP_USERNAME:
                smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
    except Exception as exc:  # never leak details or crash the request
        logger.error("Password reset email could not be sent: %s", type(exc).__name__)
