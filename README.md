# Kanban Board (FastAPI + SQLAlchemy + Tailwind + SortableJS)

```bash
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Open http://127.0.0.1:8000 · API docs at /docs · health at /health.
Set `DATABASE_URL` (Neon/Supabase) to use PostgreSQL; unset = local SQLite.
