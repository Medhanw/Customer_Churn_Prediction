from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base
from backend.config import DATABASE_URL

connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    # Import models so metadata registers all tables
    from backend.models import db_models  # noqa: F401
    Base.metadata.create_all(bind=engine)

    # Lightweight column migration for existing databases
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    migrations = []

    if "users" in table_names:
        user_cols = {col["name"] for col in inspector.get_columns("users")}
        if "token_version" not in user_cols:
            migrations.append("ALTER TABLE users ADD COLUMN token_version INTEGER DEFAULT 0 NOT NULL")

    if "password_reset_tokens" in table_names:
        prt_cols = {col["name"] for col in inspector.get_columns("password_reset_tokens")}
        if "used_at" not in prt_cols:
            migrations.append("ALTER TABLE password_reset_tokens ADD COLUMN used_at TIMESTAMP")

    if "datasets" in table_names:
        existing_cols = {col["name"] for col in inspector.get_columns("datasets")}
        if "evaluation_json" not in existing_cols:
            migrations.append("ALTER TABLE datasets ADD COLUMN evaluation_json TEXT DEFAULT '{}'")
        if "processing_status" not in existing_cols:
            migrations.append("ALTER TABLE datasets ADD COLUMN processing_status VARCHAR(40) DEFAULT 'processed'")
        if "processing_error" not in existing_cols:
            migrations.append("ALTER TABLE datasets ADD COLUMN processing_error TEXT DEFAULT ''")

    if migrations:
        with engine.begin() as conn:
            for stmt in migrations:
                conn.execute(text(stmt))
