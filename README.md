# LA Filter Dashboard

A full-stack learning analytics dashboard for `WIS2002` that combines cohort filtering, simulated educator outreach, and overview visualizations into one workflow.

## What it does

- Merges the enrolment, gradebook, applied-class, LMS access, and course metadata CSVs into one normalized dataset at `data/merged_learning_analytics.csv`
- Provides a shared filter builder with `AND` / `OR` logic across demographics, grades, weekly activity, applied class completion, and LMS access
- Includes a `Find and Email` screen with:
  - a filterable student table
  - reusable email templates
  - rich-text editing
  - placeholder insertion
  - simulated email sending
  - OpenAI-assisted draft generation, with the API key saved into a local `.env` file
- Includes an `Overview Dashboard` screen with:
  - bar charts for LMS access, weekly activity completion, and applied class completion
  - dual-series comparisons when filters are active
  - a Sankey diagram for progress flow across weekly work and major assessments

## Stack

- Frontend: React 19, TypeScript, Vite, Mantine, Mantine DataTable, Tiptap, Recharts, Nivo Sankey
- Backend: FastAPI, Python 3.12, OpenAI Python SDK

## Project structure

- `frontend/`: React application
- `backend/`: FastAPI API
- `data/`: source CSVs plus generated merged dataset
- `prompts/`: original prompt files

## Install

### Backend

```bash
cd backend
python3 -m pip install -r requirements.txt
```

### Frontend

```bash
cd frontend
npm install
```

## Run locally

Start the backend:

```bash
cd backend
python3 -m uvicorn app.main:app --reload --port 8000
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

The Vite dev server proxies `/api` requests to `http://127.0.0.1:8000`.

## OpenAI setup

The dashboard asks for an OpenAI API key in the `Find and Email` screen and saves it into the repo root `.env` file, which is ignored by git.

You can also create the file manually from the example:

```bash
cp .env.example .env
```

Then add your key:

```bash
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-5.4-mini
```

## Tests

Backend:

```bash
python3 -m pytest
```

Frontend:

```bash
cd frontend
npm test
npm run lint
npm run build
```

## Notes

- Email sending is intentionally simulated.
- The merged dataset is regenerated from the source CSVs by the backend when needed.
- The production build currently succeeds with a large bundle warning because the charting/editor stack is loaded together in one client bundle.
