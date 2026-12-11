import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv_if_present() -> None:
    """Populate os.environ from project .env when running locally without overriding OS env vars."""
    env_path = BASE_DIR / ".env"
    if not env_path.exists():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip()
            if val and val[0] in {"'", '"'}:
                quote = val[0]
                end_q = val.find(quote, 1)
                val = val[1:end_q] if end_q != -1 else val.strip(quote)
            else:
                if " #" in val:
                    val = val.split(" #", 1)[0]
                val = val.strip()
            # Skip template placeholders so .env copies don't break local defaults
            if (
                not key
                or "replace_with_" in val
                or val in {
                    "smtp.example.com",
                    "no-reply@yourdomain.com",
                    "your-verified-sender@yourdomain.com",
                    "your_smtp_username",
                    "your-smtp-username",
                    "your_smtp_password_or_app_password",
                    "your-app-password",
                    "re_xxxxxxxxx",
                    "your-gemini-api-key",
                    "your-openai-api-key",
                }
            ):
                continue
            if key not in os.environ:
                os.environ[key] = val
    except Exception:
        pass


_load_dotenv_if_present()

ENVIRONMENT = os.getenv("ENVIRONMENT", "development")
FRONTEND_BASE_URL = os.getenv("FRONTEND_BASE_URL", "http://localhost:5173").rstrip("/")

# Database URL: defaults to local SQLite when PostgreSQL env var is not provided
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{(BASE_DIR / 'backend' / 'churniq_local.db').as_posix()}"
)

# Security / JWT configuration
# In production, JWT_SECRET_KEY must be provided via environment variables.
def _get_jwt_secret() -> str:
    env_key = os.getenv("JWT_SECRET_KEY")
    if env_key:
        return env_key
    secret_file = BASE_DIR / "backend" / ".dev_jwt_secret"
    if secret_file.exists():
        return secret_file.read_text(encoding="utf-8").strip()
    generated = secrets.token_urlsafe(48)
    secret_file.write_text(generated, encoding="utf-8")
    return generated

JWT_SECRET_KEY = _get_jwt_secret()
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720"))  # 12 hours
REMEMBER_ME_EXPIRE_MINUTES = int(os.getenv("REMEMBER_ME_EXPIRE_MINUTES", "10080"))  # 7 days
COOKIE_NAME = "retainly_access_token"
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

# CORS origins
_raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000,http://localhost",
)
CORS_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]
if ENVIRONMENT == "development":
    for _dev_origin in ("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"):
        if _dev_origin not in CORS_ORIGINS:
            CORS_ORIGINS.append(_dev_origin)

# Storage directories (isolated from Models/ and original Data/)
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "storage" / "uploads")))
REPORTS_DIR = Path(os.getenv("REPORTS_DIR", str(BASE_DIR / "storage" / "reports")))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)

# Upload constraints
MAX_UPLOAD_SIZE_MB = int(os.getenv("MAX_UPLOAD_SIZE_MB", "25"))
MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024
ALLOWED_DATASET_EXTENSIONS = {".csv", ".xlsx", ".xls"}

# Password Recovery & Rate Limiting
PASSWORD_RESET_EXPIRE_MINUTES = int(os.getenv("PASSWORD_RESET_EXPIRE_MINUTES", "20"))
PASSWORD_RESET_RATE_LIMIT_MAX = int(os.getenv("PASSWORD_RESET_RATE_LIMIT_MAX", "5"))
PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS = int(os.getenv("PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS", "900"))

# Email Delivery Configuration (SMTP or Resend)
EMAIL_PROVIDER = os.getenv("EMAIL_PROVIDER", "smtp").strip().lower()
EMAIL_FROM_ADDRESS = os.getenv("EMAIL_FROM_ADDRESS", "").strip()
EMAIL_FROM_NAME = os.getenv("EMAIL_FROM_NAME", "Retainly Security").strip()
SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
SMTP_USE_SSL = os.getenv("SMTP_USE_SSL", "false").lower() == "true"
SMTP_TIMEOUT_SECONDS = float(os.getenv("SMTP_TIMEOUT_SECONDS", "15"))
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "").strip()

# AI Assistant / LLM Provider Configuration
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "auto").strip().lower()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash").strip()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")
LLM_TIMEOUT_SECONDS = float(os.getenv("LLM_TIMEOUT_SECONDS", "45"))
ASSISTANT_RATE_LIMIT_MAX = int(os.getenv("ASSISTANT_RATE_LIMIT_MAX", "30"))
ASSISTANT_RATE_LIMIT_WINDOW_SECONDS = int(os.getenv("ASSISTANT_RATE_LIMIT_WINDOW_SECONDS", "300"))
