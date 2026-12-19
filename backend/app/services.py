"""The backing services this application is configured to reach.

Each entry maps a service to the environment variable that addresses it. The value
comes from docker-compose.yml through .env.example, so the health check reports
what the running deployment can actually reach.
"""

import os

from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail

SERVICES = {
    "redis-queue": "REDIS_URL",
}


def configured_services() -> dict[str, bool]:
    """Each service mapped to whether its connection variable is set."""
    return {name: bool(os.getenv(var)) for name, var in SERVICES.items()}


def build_password_reset_link(token: str) -> str:
    """The URL the emailed reset link points at: the frontend's reset-password screen,
    with the single-use token it submits to POST /auth/password-reset/confirm."""
    base = os.getenv("PASSWORD_RESET_URL_BASE", "http://localhost:5173/reset-password")
    return f"{base.rstrip('/')}?token={token}"


def send_password_reset_email(to_email: str, token: str) -> None:
    """Send the single-use, time-limited reset link to `to_email` via SendGrid, the
    configured transactional email provider (AC-009).

    A no-op when SENDGRID_API_KEY is not set, so local development and the test suite
    work without a real SendGrid account: the reset token is still issued and usable,
    only the email is skipped.
    """
    api_key = os.getenv("SENDGRID_API_KEY")
    if not api_key:
        return
    message = Mail(
        from_email=os.getenv("SENDGRID_FROM_EMAIL", "no-reply@example.com"),
        to_emails=to_email,
        subject="Reset your password",
        plain_text_content=(
            "Use this link to reset your password. It can be used once and expires "
            f"soon: {build_password_reset_link(token)}"
        ),
    )
    SendGridAPIClient(api_key).send(message)
