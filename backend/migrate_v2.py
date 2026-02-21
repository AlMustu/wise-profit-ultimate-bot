from app.models.database import engine
from sqlalchemy import text

def migrate():
    with engine.begin() as conn:
        try:
            conn.execute(text('ALTER TABLE trades ADD COLUMN trailing_stop FLOAT'))
        except Exception: pass
        try:
            conn.execute(text('ALTER TABLE trades ADD COLUMN breakeven_level FLOAT'))
        except Exception: pass
        try:
            conn.execute(text('ALTER TABLE trades ADD COLUMN trailing_active BOOLEAN DEFAULT 0'))
        except Exception: pass
    print("Migration complete or columns already exist.")

if __name__ == "__main__":
    migrate()
