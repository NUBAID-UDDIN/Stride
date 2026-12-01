import os
from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from .database import Base, SessionLocal, engine
from .models import Board, BoardList, Card, UserRole
from .routers import auth, boards, cards, lists, roles, summary
from .services.permissions import current_user

BASE_DIR = Path(__file__).resolve().parent.parent
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Stride Board")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory=BASE_DIR / "templates")

app.include_router(auth.router)  # public: login
for r in (boards.router, lists.router, cards.router, roles.router, summary.router):
    app.include_router(r, dependencies=[Depends(current_user)])  # everything else needs a token


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def index(request: Request):
    return templates.TemplateResponse(request, "index.html")


def seed():
    db = SessionLocal()
    try:
        if os.getenv("SEED_DEMO", "true").lower() != "true" or db.query(Board).count():
            return
        board = Board(name="Product Launch")
        data = {
            "To Do": [("Write launch announcement", "high"), ("Design pricing page", "medium")],
            "In Progress": [("Build onboarding flow", "high")],
            "Done": [("Set up CI pipeline", "low")],
        }
        for pos, (name, cs) in enumerate(data.items()):
            lst = BoardList(name=name, position=pos)
            lst.cards = [Card(title=t, priority=p, position=i) for i, (t, p) in enumerate(cs)]
            board.lists.append(lst)
        db.add(board)
        db.add_all([UserRole(user_name="Alice", role="owner"),
                    UserRole(user_name="Bob", role="member"),
                    UserRole(user_name="Carol", role="viewer")])
        db.commit()
    finally:
        db.close()


seed()
