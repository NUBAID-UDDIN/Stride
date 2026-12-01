from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..services import auth
from ..services.permissions import current_user

router = APIRouter(prefix="/api", tags=["auth"])


class LoginIn(BaseModel):
    username: str
    password: str


@router.post("/login")
def login(body: LoginIn):
    user = auth.authenticate(body.username, body.password)
    if not user:
        raise HTTPException(401, "Wrong username or password")
    return {"token": auth.make_token(user["username"], user["role"]), "username": user["name"], "role": user["role"]}


@router.get("/me")
def me(user: dict = Depends(current_user)):
    return {"username": user["u"].title(), "role": user["r"]}