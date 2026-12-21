import os

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# La base de datos se puede cambiar de sitio con la variable CIM_BD (ruta del
# fichero). Docker la usa para guardarla en un volumen que sobrevive a las
# actualizaciones; los tests, para trabajar con una base de datos temporal.
RUTA_BD = os.environ.get("CIM_BD", "./almacen.db")
DATABASE_URL = f"sqlite:///{RUTA_BD}"

engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
