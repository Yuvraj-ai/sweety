# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracking web application built with **Node.js + Express**, **PostgreSQL**, and **React (Vite)**. A patient can register, log up to 4 blood glucose readings per day across mealtime slots, and review Daily, Month-to-date, and Monthly summary reports along with a trend chart.

## Features

### Core Features
- **Authentication**: Sign up with name, email, and password; log in with JWT session. Passwords are hashed with `bcrypt`. Each user only sees and manages their own readings.
- **Readings CRUD**: Add, view, edit, and delete readings (`date`, `slot`, `value` in mg/dl).
  - Slots: `Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`.
  - Validated on both frontend and backend:
    - Value is required (`"Please enter a glucose value."`)
    - Value must be a whole number between 40 and 600 (`"Value must be between 40 and 600 mg/dl."`)
    - Only one reading per slot per day (`"You already have an After lunch reading for this date."`)
    - Maximum 4 readings per day (`"You can add only 4 readings per day."`)
    - Date cannot be in the future (`"Date cannot be in the future."`)
- **Reports**:
  - **Daily**: Selected date (highest, lowest, average to 1 decimal, count, and list of readings with slots).
  - **Month-to-date**: 1st of the selected date's month through the selected date.
  - **Monthly**: Entire previous calendar month relative to the selected date.
  - Friendly empty states when no readings exist for a period.

### Bonus Features Included
- **Pagination**: `GET /api/readings?page=1&limit=20` and a paginated history table in the UI.
- **Charts**: Month-to-date daily average & highest glucose line chart using Recharts.
- **Docker**: `docker-compose.yml` running PostgreSQL, Express API, and Nginx-served React frontend.
- **Frontend Tests**: React Testing Library + Vitest suite for `ReadingForm`.

## Tech Stack

- **Backend**: Node.js, Express, `pg` (PostgreSQL), `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`
- **Database**: PostgreSQL
- **Frontend**: React 19, Vite, Recharts, Lucide React
- **Testing**: Vitest, Supertest (backend), React Testing Library + jsdom (frontend)

## Prerequisites

- Node.js 20+ and npm
- PostgreSQL 15+ (or Docker)

## Setup & Installation

### 1. Clone and configure environment

```bash
git clone https://github.com/Yuvraj-ai/sweety.git
cd sweety
cp .env.example server/.env
```

Update `server/.env` with your PostgreSQL connection string (`DATABASE_URL`) and a strong `JWT_SECRET`.

### 2. Set up PostgreSQL database

Create the database (and optional test database):

```bash
createdb sweety
createdb sweety_test
```

Install backend dependencies, run migrations, and seed demo data:

```bash
cd server
npm install
npm run db:migrate
npm run seed
```

Demo account created by `npm run seed`:
- **Email**: `demo@sweety.app`
- **Password**: `password123`

### 3. Run the server and client

In one terminal (API on `http://localhost:5000`):

```bash
cd server
npm run dev
```

In a second terminal (React app on `http://localhost:5173`):

```bash
cd client
npm install
npm run dev
```

### 4. Run with Docker Compose (optional)

```bash
docker compose up --build
```

Then open `http://localhost:5173`. Note: on first run with Docker, you can run the seed script against the container if you want sample data:

```bash
docker compose exec server npm run seed
```

## Running Tests

### Backend tests (Vitest + Supertest)

Requires `sweety_test` database to exist locally:

```bash
cd server
npm test
```

### Frontend tests (Vitest + React Testing Library)

```bash
cd client
npm test
```

## API Endpoints

- `GET /api/health` — Health check
- `POST /api/auth/register` — Register `{ name, email, password }`
- `POST /api/auth/login` — Log in `{ email, password }`
- `GET /api/auth/me` — Current user (requires `Authorization: Bearer <token>`)
- `GET /api/readings?date=YYYY-MM-DD&page=1&limit=20` — List user readings
- `POST /api/readings` — Create reading `{ date, slot, value }`
- `PUT /api/readings/:id` — Update reading
- `DELETE /api/readings/:id` — Delete reading
- `GET /api/reports?date=YYYY-MM-DD` — Daily, Month-to-date, Monthly stats & chart series

## Notes

### Assumptions
- **Dates & Timezones**: Readings store a calendar date (`DATE` column in PostgreSQL, returned as `YYYY-MM-DD`) rather than a timestamp, so "future date" checks compare against the server/client's local calendar date (`YYYY-MM-DD`) without timezone drift.
- **Validation Precedence**: When a user already has 4 readings on a given date and attempts to add a 5th, the API returns `"You can add only 4 readings per day."` before checking slot uniqueness.
- **Auth Token Storage**: JWT is stored in `localStorage` and sent via `Authorization: Bearer <token>` for simplicity.

### What I'd Improve With More Time
- Move JWT into `HttpOnly`, `SameSite=Lax` cookies with CSRF protection.
- Add user-timezone awareness on the backend (`X-Timezone` header) so "today" is always evaluated in the patient's local timezone even across midnight UTC boundaries.
- Add CSV/PDF export for monthly doctor visits.
- Add Playwright end-to-end browser tests alongside the unit/integration suites.
