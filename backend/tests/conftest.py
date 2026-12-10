import os
from pathlib import Path

# Ensure pytest uses an isolated or local SQLite database unless TEST_DATABASE_URL is explicitly set
if "TEST_DATABASE_URL" in os.environ:
    os.environ["DATABASE_URL"] = os.environ["TEST_DATABASE_URL"]
else:
    base_dir = Path(__file__).resolve().parent.parent.parent
    os.environ["DATABASE_URL"] = f"sqlite:///{(base_dir / 'backend' / 'churniq_local.db').as_posix()}"
