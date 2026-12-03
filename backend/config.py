import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

ENVIRONMENT = os.getenv("ENVIRONMENT", "development")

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
_raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost")
CORS_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]

# Storage directories (isolated from Models/ and original Data/)
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "storage" / "uploads")))
REPORTS_DIR = Path(os.getenv("REPORTS_DIR", str(BASE_DIR / "storage" / "reports")))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)

# Upload constraints
MAX_UPLOAD_SIZE_MB = int(os.getenv("MAX_UPLOAD_SIZE_MB", "25"))
MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024
ALLOWED_DATASET_EXTENSIONS = {".csv", ".xlsx", ".xls"}
