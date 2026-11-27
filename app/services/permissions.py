"""Permission rules, decoupled from routes and from how the role is identified.

Today the role arrives in an `X-Role` header (demo role-switcher). To add real auth,
only `current_role` needs to change (e.g. decode a JWT and look up UserRole).
"""
from enum import Enum

from fastapi import Depends, Header, HTTPException


class Role(str, Enum):
    OWNER = "owner"
    MEMBER = "member"
    VIEWER = "viewer"


PERMISSIONS: dict[Role, set[str]] = {
    Role.OWNER: {"board:manage", "list:manage", "card:write", "card:delete"},
    Role.MEMBER: {"card:write"},
    Role.VIEWER: set(),
}


def current_role(x_role: str = Header(default="viewer")) -> Role:
    try:
        return Role(x_role.lower())
    except ValueError:
        raise HTTPException(400, f"Unknown role '{x_role}'")


def require(action: str):
    """FastAPI dependency factory: Depends(require("card:write"))."""

    def dep(role: Role = Depends(current_role)) -> Role:
        if action not in PERMISSIONS[role]:
            raise HTTPException(403, f"Role '{role.value}' is not allowed to {action}")
        return role

    return dep
