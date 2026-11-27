from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Board, BoardList
from ..schemas import ListOut, NameIn, OrderIn
from ..services.boards import get_or_404, reorder_lists, resequence
from ..services.permissions import require

router = APIRouter(prefix="/api", tags=["lists"])


@router.post("/boards/{board_id}/lists", response_model=ListOut, status_code=201,
             dependencies=[Depends(require("list:manage"))])
def create_list(board_id: int, body: NameIn, db: Session = Depends(get_db)):
    board = get_or_404(db, Board, board_id)
    lst = BoardList(board_id=board.id, name=body.name, position=len(board.lists))
    db.add(lst)
    db.commit()
    return lst


@router.put("/boards/{board_id}/lists/order", status_code=204,
            dependencies=[Depends(require("list:manage"))])
def order_lists(board_id: int, body: OrderIn, db: Session = Depends(get_db)):
    reorder_lists(db, get_or_404(db, Board, board_id), body.ids)


@router.patch("/lists/{list_id}", response_model=ListOut, dependencies=[Depends(require("list:manage"))])
def rename_list(list_id: int, body: NameIn, db: Session = Depends(get_db)):
    lst = get_or_404(db, BoardList, list_id)
    lst.name = body.name
    db.commit()
    return lst


@router.delete("/lists/{list_id}", status_code=204, dependencies=[Depends(require("list:manage"))])
def delete_list(list_id: int, db: Session = Depends(get_db)):
    lst = get_or_404(db, BoardList, list_id)
    board = lst.board
    db.delete(lst)
    db.flush()
    db.refresh(board)
    resequence(board.lists)
    db.commit()
