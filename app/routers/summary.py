import os
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Board
from ..services.boards import get_or_404
from ..services.summary import ai_summary, build_stats, rule_based

router = APIRouter(prefix="/api/boards", tags=["summary"])

PER_IP_HOURLY = int(os.getenv("AI_PER_IP_HOURLY", "5"))
_hits: dict[str, deque] = defaultdict(deque)


def _ip_allowed(ip: str) -> bool:
    now = time.time()
    q = _hits[ip]
    while q and q[0] < now - 3600:
        q.popleft()
    if len(q) >= PER_IP_HOURLY:
        return False
    q.append(now)
    return True


def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()  # Render sits behind a proxy
    return fwd or (request.client.host if request.client else "unknown")


@router.get("/{board_id}/summary")
def board_summary(board_id: int, request: Request, db: Session = Depends(get_db)):
    stats = build_stats(get_or_404(db, Board, board_id))
    result, why = ai_summary(stats, allow=_ip_allowed(_client_ip(request)))
    if result:
        return result
    out = rule_based(stats)
    out["reason"] = why
    return out