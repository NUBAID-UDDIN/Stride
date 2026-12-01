"""Permission rules. The role now comes from a signed login token, not a client-chosen header."""
from enum import Enum

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import auth


class Role(str, Enum):
    OWNER = "owner"
    MEMBER = "member"
    VIEWER = "viewer"


PERMISSIONS: dict[Role, set[str]] = {
    Role.OWNER: {"board:manage", "list:manage", "card:write", "card:delete"},
    Role.MEMBER: {"card:write"},
    Role.VIEWER: set(),
}

_bearer = HTTPBearer(auto_error=False)


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    data = auth.read_token(creds.credentials) if creds else None
    if not data:
        raise HTTPException(401, "Please sign in")
    return data


def current_role(user: dict = Depends(current_user)) -> Role:
    return Role(user["r"])


def require(action: str):
    """FastAPI dependency factory: Depends(require("card:write"))."""

    def dep(role: Role = Depends(current_role)) -> Role:
        if action not in PERMISSIONS[role]:
            raise HTTPException(403, f"Role '{role.value}' is not allowed to {action}")
        return role

    return dep