from sqlalchemy import *
from sqlalchemy.orm import declarative_base, sessionmaker
import time, os

engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///./archlens.db"))
if engine.dialect.name == "sqlite":

    @event.listens_for(engine, "connect")
    def enable_fk(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")


DB = sessionmaker(engine, expire_on_commit=False)
Base = declarative_base()


def pk():
    return Column(Integer, primary_key=True)


def ref(t):
    return Column(
        Integer, ForeignKey(t + ".id", ondelete="CASCADE"), index=True, nullable=False
    )


class User(Base):
    __tablename__ = "users"
    id = pk()
    email = Column(String, unique=True)
    password = Column(String)
    name = Column(String)
    verified = Column(Boolean, default=False)
    preferences = Column(JSON, default=dict)


class Token(Base):
    __tablename__ = "tokens"
    id = Column(String, primary_key=True)
    owner = ref("users")
    purpose = Column(String)
    expires = Column(Float)


class Repo(Base):
    __tablename__ = "repos"
    id = pk()
    owner = ref("users")
    name = Column(String)
    url = Column(String)
    branch = Column(String)
    description = Column(String)
    options = Column(JSON)


class Run(Base):
    __tablename__ = "runs"
    id = pk()
    repo = ref("repos")
    started = Column(Float, default=time.time)
    ended = Column(Float)
    status = Column(String, default="Queued")
    stats = Column(JSON, default=dict)
    progress = Column(Integer, default=0)
    detail = Column(String, default="")


class Source(Base):
    __tablename__ = "sources"
    id = pk()
    run = ref("runs")
    path = Column(String)
    data = Column(JSON)


class Symbol(Base):
    __tablename__ = "symbols"
    id = pk()
    source = ref("sources")
    data = Column(JSON)


class Dependency(Base):
    __tablename__ = "dependencies"
    id = pk()
    source = ref("sources")
    target = Column(String)
