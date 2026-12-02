
# Stride — Project Management, Made Clear

A lightweight, Kanban-style project management application for organising work, tracking tasks, and keeping projects moving. Stride brings boards, lists, task details, priorities, due dates, and drag-and-drop task organisation into one clean workspace.

<p align="left">
  <a href="https://stride-b6tj.onrender.com/"><strong>Live Demo</strong></a>
  &nbsp;·&nbsp;
  <a href="https://stride-b6tj.onrender.com/docs"><strong>API Documentation</strong></a>
</p>

> **Project status:** Stride is an MVP built to demonstrate an end-to-end project management workflow. Some capabilities, particularly authentication and production-grade access control, would need further development before use in a production environment.

---

## At a glance

- Create and organise project boards.
- Arrange work into custom lists and task cards.
- Add descriptions, priorities, and due dates to tasks.
- Move cards between lists using drag and drop.
- Keep task organisation persistent across page refreshes.
- Use task filters and board-level summary information to review progress.
- Explore Owner, Member, and Viewer interface roles through the demo role switcher.

## Product preview

Try the live application: **[stride-b6tj.onrender.com](https://stride-b6tj.onrender.com/)**

The demo is intended to let reviewers explore the core workflow: create or open a board, add lists and tasks, update task details, move cards, and review progress.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Backend | Python, FastAPI |
| Database layer | SQLAlchemy |
| Database | SQLite for local development; PostgreSQL through `DATABASE_URL` for hosted deployments |
| Frontend | HTML, CSS, JavaScript, Tailwind CSS |
| Drag and drop | SortableJS |
| API documentation | FastAPI / OpenAPI (`/docs`) |
| Deployment | Render |

## Core workflow

1. **Create a board** for a project or area of work.
2. **Set up lists** to represent the stages of your workflow.
3. **Add task cards** with the information needed to complete the work.
4. **Set priorities and due dates** to make important work easier to identify.
5. **Move cards between lists** as work progresses. Changes are saved so the board remains organised after a refresh.
6. **Review progress** using the available filters and summary information.

## Run locally

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd <repository-folder>
```

### 2. Create and activate a virtual environment

**Windows — PowerShell**

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**macOS / Linux**

```bash
python3 -m venv venv
source venv/bin/activate
```

### 3. Install dependencies

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Configure the database

By default, Stride uses a local SQLite database, so no external database is required to get started.

To use a hosted PostgreSQL database, set the `DATABASE_URL` environment variable to your database connection string. For example, you can use a PostgreSQL database from Neon or Supabase.

**PowerShell**

```powershell
$env:DATABASE_URL = "postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
```

**macOS / Linux**

```bash
export DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
```

Replace the placeholders with your own connection details. Do not commit database credentials, API keys, or other secrets to Git. Keep them in environment variables or a local environment file that is excluded from version control.

### 5. Start the application

```bash
uvicorn app.main:app --reload
```

Open **http://127.0.0.1:8000** in your browser.

| Endpoint | Purpose |
| --- | --- |
| `/` | Stride application |
| `/docs` | Interactive API documentation |
| `/health` | Health-check endpoint |

## Deployment

Stride is deployed on Render and uses a PostgreSQL database when `DATABASE_URL` is configured in the service environment.

- **Live application:** [https://stride-b6tj.onrender.com/](https://stride-b6tj.onrender.com/)
- **API documentation:** [https://stride-b6tj.onrender.com/docs](https://stride-b6tj.onrender.com/docs)

For another Render deployment, connect the GitHub repository, configure the required environment variables, and use the following start command if it matches your deployment setup:

```bash
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Add the PostgreSQL connection string as `DATABASE_URL` in Render's environment settings. Never put production credentials directly in the source code or README.

## Notes on roles and security

The Owner, Member, and Viewer role switcher is included to demonstrate different application experiences. It should be treated as a **demo feature**, not as production-grade authentication or a security boundary. A production release would require real user authentication, server-side authorisation checks, secure session or token handling, and persistent user-to-board permissions.

## Current scope and possible next steps

Stride focuses on the essential Kanban workflow in its current MVP. Potential areas for a future iteration include:

- Secure user registration, login, and board-level permissions.
- Team invitations and real-time collaboration.
- Comments, checklists, attachments, and activity history.
- Automated tests, database migrations, and stronger input validation.
- More detailed reporting and project-level progress insights.

## Contributing

This project is currently maintained as a personal development project. Suggestions and feedback are welcome through repository issues or discussions, where available.

## License

No open-source license has been specified yet. Unless a license is added to the repository, all rights remain with the project author.

---

<p align="center">
  Built with care as an end-to-end full-stack project.
</p>
