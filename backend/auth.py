import hashlib, secrets, smtplib, os, ssl, re, time
from email.message import EmailMessage
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, Request, Response, HTTPException
from sqlalchemy.exc import IntegrityError
from models import DB, User, Token

router = APIRouter(prefix="/api")
ph = PasswordHasher()


def db():
    with DB() as session:
        yield session


def digest(t):
    return hashlib.sha256(t.encode()).hexdigest()


def issue(s, u, purpose, age):
    t = secrets.token_urlsafe()
    s.add(Token(id=digest(t), owner=u.id, purpose=purpose, expires=time.time() + age))
    s.commit()
    return t


def lookup(s, t, p):
    row = s.get(Token, digest(t))
    if not row or row.purpose != p or row.expires < time.time():
        raise HTTPException(401, "Session or link expired. Please try again.")
    return s.get(User, row.owner)


def current(request: Request, s=Depends(db)):
    return lookup(s, request.cookies.get("sid", ""), "login")


def info(u):
    return dict(
        id=u.id,
        email=u.email,
        name=u.name,
        preferences=u.preferences,
        verified=u.verified,
    )


def password(value):
    if not isinstance(value, str) or not 8 <= len(value) <= 256:
        raise HTTPException(400, "Use 8–256 characters")
    return ph.hash(value)


def check(u, p):
    try:
        if u and ph.verify(u.password, p):
            return
    except VerifyMismatchError:
        pass
    raise HTTPException(401, "Invalid email or password")


@router.get("/me")
def me(u=Depends(current)):
    return info(u)


@router.post("/register")
@router.post("/login")
def login(request: Request, response: Response, data: dict, s=Depends(db)):
    email = data.get("email", "").strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(400, "Invalid email")
    if request.url.path.endswith("register"):
        name = data.get("name", "").strip()[:80]
        if not name:
            raise HTTPException(400, "Name required")
        u = User(email=email, name=name, password=password(data.get("password")))
        s.add(u)
        try:
            s.flush()
        except IntegrityError:
            raise HTTPException(409, "Email in use")
    else:
        u = s.query(User).filter_by(email=email).first()
        check(u, data.get("password", ""))
    age = 2592000 if data.get("remember") else 43200
    response.set_cookie(
        "sid",
        issue(s, u, "login", age),
        httponly=True,
        secure=os.getenv("SECURE_COOKIE") == "1",
        samesite="strict",
        max_age=age if data.get("remember") else None,
    )
    return info(u)


@router.post("/logout")
def logout(request: Request, response: Response, s=Depends(db)):
    s.query(Token).filter_by(id=digest(request.cookies.get("sid", ""))).delete()
    s.commit()
    response.delete_cookie("sid")


@router.patch("/me")
def update(data: dict, u=Depends(current), s=Depends(db)):
    if data.get("name", "").strip():
        u.name = data["name"].strip()[:80]
    if "preferences" in data:
        u.preferences = {**u.preferences, **data["preferences"]}
    if data.get("password"):
        check(u, data.get("current", ""))
        u.password = password(data["password"])
        s.query(Token).filter_by(owner=u.id).delete()
    s.commit()
    return info(u)


@router.delete("/me")
def delete(data: dict, u=Depends(current), s=Depends(db)):
    check(u, data.get("current", ""))
    s.delete(u)
    s.commit()


@router.post("/mail/{purpose}")
def mail(purpose: str, data: dict, s=Depends(db)):
    if purpose not in ["reset", "verify"]:
        raise HTTPException(400)
    if not os.getenv("SMTP_HOST") and os.getenv("DEV_MAIL") != "1":
        raise HTTPException(503, "Email delivery is not configured")
    u = s.query(User).filter_by(email=data.get("email", "").strip().lower()).first()
    if u:
        token = issue(s, u, purpose, 1800)
        link = (
            os.getenv("APP_URL", "http://localhost:8000") + "/#" + purpose + "/" + token
        )
        if os.getenv("SMTP_HOST"):
            m = EmailMessage()
            m["Subject"] = "ArchLens • " + purpose
            m["From"] = os.environ["SMTP_FROM"]
            m["To"] = u.email
            m.set_content("Open this link within 30 minutes to continue\n" + link)
            with smtplib.SMTP_SSL(
                os.environ["SMTP_HOST"], 465, context=ssl.create_default_context()
            ) as smtp:
                smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
                smtp.send_message(m)
        else:
            print("Development email preview", u.email, link, flush=True)
    return {"preview": not os.getenv("SMTP_HOST")}


@router.post("/confirm/{purpose}")
def confirm(purpose: str, data: dict, s=Depends(db)):
    if purpose not in ["reset", "verify"]:
        raise HTTPException(400)
    u = lookup(s, data.get("token", ""), purpose)
    if purpose == "reset":
        u.password = password(data.get("password"))
        s.query(Token).filter_by(owner=u.id).delete()
    else:
        u.verified = True
        s.query(Token).filter_by(owner=u.id, purpose=purpose).delete()
    s.commit()
