from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import BoardList, Card
from ..schemas import CardCreate, CardOut, CardUpdate, MoveIn
from ..services.boards import get_or_404, move_card, resequence
from ..services.permissions import require

router = APIRouter(prefix="/api", tags=["cards"])


@router.post("/lists/{list_id}/cards", response_model=CardOut, status_code=201,
             dependencies=[Depends(require("card:write"))])
def create_card(list_id: int, body: CardCreate, db: Session = Depends(get_db)):
    lst = get_or_404(db, BoardList, list_id)
    card = Card(list_id=lst.id, position=len(lst.cards), **body.model_dump())
    db.add(card)
    db.commit()
    return card


@router.patch("/cards/{card_id}", response_model=CardOut, dependencies=[Depends(require("card:write"))])
def update_card(card_id: int, body: CardUpdate, db: Session = Depends(get_db)):
    card = get_or_404(db, Card, card_id)
    for key, value in body.model_dump(exclude_unset=True).items():
        if value is None and key != "due_date":
            continue
        setattr(card, key, value)
    db.commit()
    return card


@router.patch("/cards/{card_id}/move", response_model=CardOut, dependencies=[Depends(require("card:write"))])
def move(card_id: int, body: MoveIn, db: Session = Depends(get_db)):
    return move_card(db, get_or_404(db, Card, card_id), body.list_id, body.position)


@router.delete("/cards/{card_id}", status_code=204, dependencies=[Depends(require("card:delete"))])
def delete_card(card_id: int, db: Session = Depends(get_db)):
    card = get_or_404(db, Card, card_id)
    lst = card.list
    db.delete(card)
    db.flush()
    db.refresh(lst)
    resequence(lst.cards)
    db.commit()
