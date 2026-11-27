from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Board
from ..schemas import BoardBrief, BoardOut, NameIn
from ..services.boards import get_or_404
from ..services.permissions import require

router = APIRouter(prefix="/api/boards", tags=["boards"])


@router.get("", response_model=list[BoardBrief])
def list_boards(db: Session = Depends(get_db)):
    return db.query(Board).order_by(Board.id).all()


@router.post("", response_model=BoardBrief, status_code=201, dependencies=[Depends(require("board:manage"))])
def create_board(body: NameIn, db: Session = Depends(get_db)):
    board = Board(name=body.name)
    db.add(board)
    db.commit()
    return board


@router.get("/{board_id}", response_model=BoardOut)
def get_board(board_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Board, board_id)


@router.patch("/{board_id}", response_model=BoardBrief, dependencies=[Depends(require("board:manage"))])
def rename_board(board_id: int, body: NameIn, db: Session = Depends(get_db)):
    board = get_or_404(db, Board, board_id)
    board.name = body.name
    db.commit()
    return board


@router.delete("/{board_id}", status_code=204, dependencies=[Depends(require("board:manage"))])
def delete_board(board_id: int, db: Session = Depends(get_db)):
    db.delete(get_or_404(db, Board, board_id))
    db.commit()
