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
    if "datasets" in inspector.get_table_names():
        existing_cols = {col["name"] for col in inspector.get_columns("datasets")}
        migrations = []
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
