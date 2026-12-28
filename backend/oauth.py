"""Optional GitHub OAuth. The app requests email access only and drops provider tokens."""

from urllib.parse import urlencode
import os, secrets, httpx
from fastapi import APIRouter, Depends, Request, HTTPException
from fastapi.responses import RedirectResponse
from auth import db, issue, password
from models import User

router = APIRouter(prefix="/api/oauth")


def callback():
    return (
        os.getenv("APP_URL", "http://localhost:8000").rstrip("/")
        + "/api/oauth/callback"
    )


@router.get("/config")
def config():
    return {
        "enabled": bool(
            os.getenv("GITHUB_CLIENT_ID") and os.getenv("GITHUB_CLIENT_SECRET")
        )
    }


@router.get("/start")
def start():
    if not config()["enabled"]:
        raise HTTPException(503, "GitHub sign-in is disabled")
    state = secrets.token_urlsafe()
    query = urlencode(
        dict(
            client_id=os.environ["GITHUB_CLIENT_ID"],
            state=state,
            scope="user:email",
            redirect_uri=callback(),
        )
    )
    response = RedirectResponse("https://github.com/login/oauth/authorize?" + query)
    response.set_cookie(
        "oauth_state",
        state,
        httponly=True,
        samesite="lax",
        secure=os.getenv("SECURE_COOKIE") == "1",
        max_age=600,
    )
    return response


@router.get("/callback")
def finish(request: Request, state: str = "", code: str = "", s=Depends(db)):
    if (
        not config()["enabled"]
        or not code
        or not state
        or not secrets.compare_digest(state, request.cookies.get("oauth_state", ""))
    ):
        return RedirectResponse("/#login/denied")
    try:
        with httpx.Client(timeout=10) as client:
            token = (
                client.post(
                    "https://github.com/login/oauth/access_token",
                    headers={"Accept": "application/json"},
                    data=dict(
                        client_id=os.environ["GITHUB_CLIENT_ID"],
                        client_secret=os.environ["GITHUB_CLIENT_SECRET"],
                        code=code,
                        redirect_uri=callback(),
                    ),
                )
                .raise_for_status()
                .json()["access_token"]
            )
            headers = {"Authorization": "Bearer " + token}
            profile = (
                client.get("https://api.github.com/user", headers=headers)
                .raise_for_status()
                .json()
            )
            emails = (
                client.get("https://api.github.com/user/emails", headers=headers)
                .raise_for_status()
                .json()
            )
            email = next(
                entry["email"].lower()
                for entry in emails
                if entry["primary"] and entry["verified"]
            )
    except (httpx.HTTPError, KeyError, ValueError, StopIteration):
        return RedirectResponse("/#login/denied")
    user = s.query(User).filter_by(email=email).first()
    if not user:
        user = User(
            name=profile.get("name") or profile["login"],
            email=email,
            verified=True,
            password=password(secrets.token_urlsafe()),
        )
        s.add(user)
        s.flush()
    elif not user.verified:
        return RedirectResponse("/#login/unverified")
    response = RedirectResponse(
        "/#dashboard" if user.preferences.get("role") else "/#onboarding"
    )
    response.delete_cookie("oauth_state")
    response.set_cookie(
        "sid",
        issue(s, user, "login", 43200),
        httponly=True,
        secure=os.getenv("SECURE_COOKIE") == "1",
        samesite="lax",
    )
    return response
