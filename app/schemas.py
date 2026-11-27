from datetime import date
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Priority = Literal["low", "medium", "high"]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class CardOut(ORM):
    id: int
    list_id: int
    title: str
    description: str
    priority: Priority
    due_date: Optional[date]
    position: int


class ListOut(ORM):
    id: int
    board_id: int
    name: str
    position: int
    cards: list[CardOut]


class BoardOut(ORM):
    id: int
    name: str
    lists: list[ListOut]


class BoardBrief(ORM):
    id: int
    name: str


class NameIn(BaseModel):
    name: Name


class CardCreate(BaseModel):
    title: Title
    description: str = ""
    priority: Priority = "medium"
    due_date: Optional[date] = None


class CardUpdate(BaseModel):
    title: Optional[Title] = None
    description: Optional[str] = None
    priority: Optional[Priority] = None
    due_date: Optional[date] = None  # send null explicitly to clear


class MoveIn(BaseModel):
    list_id: int
    position: int = Field(ge=0)


class OrderIn(BaseModel):
    ids: list[int]
