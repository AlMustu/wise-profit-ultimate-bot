import sqlite3
import os

db_path = "wise_profit.db"

def migrate():
    if not os.path.exists(db_path):
        print("Database not found. Skipping migration.")
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        print("Adding Telegram columns to account_settings...")
        cursor.execute("ALTER TABLE account_settings ADD COLUMN telegram_bot_token TEXT")
        cursor.execute("ALTER TABLE account_settings ADD COLUMN telegram_chat_id TEXT")
        cursor.execute("ALTER TABLE account_settings ADD COLUMN notifications_enabled BOOLEAN DEFAULT 1")
        conn.commit()
        print("Migration successful.")
    except sqlite3.OperationalError as e:
        print(f"Migration error (already exists?): {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    migrate()
