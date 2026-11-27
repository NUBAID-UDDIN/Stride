"""Business logic for ordering. Routers stay thin; this stays framework-agnostic."""
from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Board, BoardList, Card


def get_or_404(db: Session, model, obj_id: int):
    obj = db.get(model, obj_id)
    if not obj:
        raise HTTPException(404, f"{model.__name__} {obj_id} not found")
    return obj


def resequence(items) -> None:
    for i, item in enumerate(items):
        item.position = i


def move_card(db: Session, card: Card, target_list_id: int, index: int) -> Card:
    get_or_404(db, BoardList, target_list_id)
    source_list_id = card.list_id
    target = (
        db.query(Card)
        .filter(Card.list_id == target_list_id, Card.id != card.id)
        .order_by(Card.position)
        .all()
    )
    index = max(0, min(index, len(target)))
    card.list_id = target_list_id
    target.insert(index, card)
    resequence(target)
    db.flush()  # autoflush is off: persist the move before re-querying the source list
    if source_list_id != target_list_id:
        source = db.query(Card).filter(Card.list_id == source_list_id).order_by(Card.position).all()
        resequence(source)
    db.commit()
    return card


def reorder_lists(db: Session, board: Board, ids: list[int]) -> None:
    by_id = {l.id: l for l in board.lists}
    if set(ids) != set(by_id) or len(ids) != len(by_id):
        raise HTTPException(400, "ids must contain every list of the board exactly once")
    resequence([by_id[i] for i in ids])
    db.commit()
