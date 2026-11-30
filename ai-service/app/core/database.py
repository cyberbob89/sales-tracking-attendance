import psycopg2
from psycopg2 import pool
from contextlib import contextmanager
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

db_pool = None

def init_db():
    global db_pool
    try:
        db_pool = psycopg2.pool.ThreadedConnectionPool(
            minconn=2,
            maxconn=30,
            dsn=settings.DATABASE_URL
        )
        logger.info("PostgreSQL connection pool initialized successfully.")
    except Exception as e:
        logger.warning(f"Could not connect to PostgreSQL ({e}). Operating in memory/fallback mode.")

@contextmanager
def get_db_cursor():
    global db_pool
    if db_pool is None:
        init_db()
    
    conn = None
    if db_pool:
        try:
            conn = db_pool.getconn()
            cursor = conn.cursor()
            yield cursor
            conn.commit()
        except Exception as e:
            if conn:
                try:
                    conn.rollback()
                except Exception:
                    pass
            logger.warning(f"Database cursor exception: {e}")
            yield None
        finally:
            if conn and db_pool:
                try:
                    cursor.close()
                except Exception:
                    pass
                try:
                    db_pool.putconn(conn)
                except Exception:
                    pass
    else:
        yield None
