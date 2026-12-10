import logging
import smtplib
from email.message import EmailMessage
from email.utils import formataddr
from html import escape
from typing import Dict, Any

import httpx

from backend import config

logger = logging.getLogger("retainly.email")


def _mask_email(email: str) -> str:
    if "@" not in email:
        return "***"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        return f"{local[0]}***@{domain}"
    return f"{local[:2]}***@{domain}"


class EmailService:
    """Transactional email delivery service supporting SMTP and Resend."""

    def active_provider(self) -> str:
        provider = (config.EMAIL_PROVIDER or "smtp").strip().lower()
        if provider == "resend" and config.RESEND_API_KEY and config.EMAIL_FROM_ADDRESS:
            return "resend"
        if provider == "smtp" and config.SMTP_HOST and config.EMAIL_FROM_ADDRESS:
            return "smtp"
        # Auto-fallback if Resend key is supplied while EMAIL_PROVIDER left default
        if config.RESEND_API_KEY and config.EMAIL_FROM_ADDRESS and not config.SMTP_HOST:
            return "resend"
        return "unconfigured"

    def is_configured(self) -> bool:
        return self.active_provider() != "unconfigured"

    def build_password_reset_bodies(
        self,
        reset_link: str,
        expire_minutes: int,
    ) -> tuple[str, str]:
        safe_link = escape(reset_link, quote=True)
        text_body = (
            "Hello,\n\n"
            "We received a request to reset the password associated with your Retainly account.\n\n"
            "Click the link below to create a new password:\n"
            f"{reset_link}\n\n"
            f"This link is valid for {expire_minutes} minutes and can only be used once.\n\n"
            "If you did not request this change, you can safely ignore this email.\n\n"
            "Regards,\n"
            "Retainly Team"
        )

        html_body = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Retainly Password</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F7FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#202938;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F5F7FA;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;">
          <tr>
            <td style="background-color:#123B68;padding:24px 32px;border-bottom:4px solid #FFC928;">
              <div style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;">Retainly</div>
              <div style="font-size:12px;color:#EAF3FF;margin-top:4px;">Customer Data Intelligence Platform</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#123B68;">Reset Your Retainly Password</h1>
              <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#202938;">Hello,</p>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#202938;">
                We received a request to reset the password associated with your Retainly account.
              </p>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#202938;">
                Click the button below to create a new password.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                <tr>
                  <td align="center" style="border-radius:8px;background-color:#3478F6;">
                    <a href="{safe_link}" target="_blank" rel="noopener noreferrer"
                       style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:8px;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>
              <div style="background-color:#EAF3FF;border-left:4px solid #3478F6;border-radius:6px;padding:12px 16px;margin:0 0 20px;font-size:13.5px;line-height:1.5;color:#123B68;">
                This link is valid for <strong>{expire_minutes} minutes</strong> and can only be used once.
              </div>
              <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#64748B;">
                If the button does not work, copy and paste this link into your browser:<br />
                <a href="{safe_link}" style="color:#3478F6;word-break:break-all;">{safe_link}</a>
              </p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                If you did not request this change, you can safely ignore this email. Your password will remain unchanged.
              </p>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#202938;">
                Regards,<br />
                <strong>Retainly Team</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F5F7FA;padding:16px 32px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
              Turn Customer Data Into Intelligence. &bull; Automated Security Notification
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
        return text_body, html_body

    def send_password_reset_email(
        self,
        to_email: str,
        reset_link: str,
        expire_minutes: int,
    ) -> Dict[str, Any]:
        provider = self.active_provider()
        if provider == "unconfigured":
            return {
                "sent": False,
                "provider": "unconfigured",
                "error": "Email provider is not configured.",
            }

        subject = "Reset Your Retainly Password"
        text_body, html_body = self.build_password_reset_bodies(reset_link, expire_minutes)
        masked = _mask_email(to_email)

        if provider == "resend":
            return self._send_via_resend(to_email, masked, subject, text_body, html_body)
        return self._send_via_smtp(to_email, masked, subject, text_body, html_body)

    def _send_via_smtp(
        self,
        to_email: str,
        masked_email: str,
        subject: str,
        text_body: str,
        html_body: str,
    ) -> Dict[str, Any]:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = formataddr((config.EMAIL_FROM_NAME or "Retainly", config.EMAIL_FROM_ADDRESS))
        msg["To"] = to_email
        msg.set_content(text_body)
        msg.add_alternative(html_body, subtype="html")

        try:
            if config.SMTP_USE_SSL:
                with smtplib.SMTP_SSL(
                    config.SMTP_HOST,
                    config.SMTP_PORT,
                    timeout=config.SMTP_TIMEOUT_SECONDS,
                ) as server:
                    if config.SMTP_USERNAME:
                        server.login(config.SMTP_USERNAME, config.SMTP_PASSWORD)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(
                    config.SMTP_HOST,
                    config.SMTP_PORT,
                    timeout=config.SMTP_TIMEOUT_SECONDS,
                ) as server:
                    server.ehlo()
                    if config.SMTP_USE_TLS:
                        server.starttls()
                        server.ehlo()
                    if config.SMTP_USERNAME:
                        server.login(config.SMTP_USERNAME, config.SMTP_PASSWORD)
                    server.send_message(msg)

            logger.info("Password reset email delivered via SMTP to %s", masked_email)
            return {"sent": True, "provider": "smtp", "error": None}
        except Exception as exc:
            logger.error(
                "SMTP password reset delivery failed for %s (%s): %s",
                masked_email,
                type(exc).__name__,
                str(exc),
            )
            return {"sent": False, "provider": "smtp", "error": type(exc).__name__}

    def _send_via_resend(
        self,
        to_email: str,
        masked_email: str,
        subject: str,
        text_body: str,
        html_body: str,
    ) -> Dict[str, Any]:
        from_header = (
            f"{config.EMAIL_FROM_NAME} <{config.EMAIL_FROM_ADDRESS}>"
            if config.EMAIL_FROM_NAME
            else config.EMAIL_FROM_ADDRESS
        )
        try:
            with httpx.Client(timeout=config.SMTP_TIMEOUT_SECONDS) as client:
                resp = client.post(
                    "https://api.resend.com/emails",
                    headers={
                        "Authorization": f"Bearer {config.RESEND_API_KEY}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "from": from_header,
                        "to": [to_email],
                        "subject": subject,
                        "text": text_body,
                        "html": html_body,
                    },
                )
            if resp.status_code >= 400:
                logger.error(
                    "Resend API rejected password reset email for %s (status=%s)",
                    masked_email,
                    resp.status_code,
                )
                return {"sent": False, "provider": "resend", "error": f"HTTP {resp.status_code}"}

            logger.info("Password reset email delivered via Resend to %s", masked_email)
            return {"sent": True, "provider": "resend", "error": None}
        except Exception as exc:
            logger.error(
                "Resend password reset delivery failed for %s (%s): %s",
                masked_email,
                type(exc).__name__,
                str(exc),
            )
            return {"sent": False, "provider": "resend", "error": type(exc).__name__}


email_service = EmailService()
