# CampusTest — Online Assessment & Coding Proctoring Platform

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%2015-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)

A full-stack campus assessment, coding evaluation, and proctoring platform built with **React**, **Vite**, **Express.js**, **Supabase (PostgreSQL)**, **Judge0**, and **Google Gemini AI**, featuring **JWT Authentication** and **Role-Based Access Control (Admin & Student)**.

---

## 📸 Screenshots

### Authentication (Sign In)
![CampusTest Sign In](docs/screenshots/login.png)

### Student Examination Dashboard
![Student Examination Dashboard](docs/screenshots/student-dashboard.jpg)

### Student Coding Arena
![Student Coding Arena](docs/screenshots/student-coding-arena.jpg)

### Student Performance Analytics
![Student Performance Analytics](docs/screenshots/student-analytics.jpg)

### Admin Console — Executive Overview & Intel
![Admin Console](docs/screenshots/admin-dashboard.jpg)

### Campus Leaderboard & Honor Roll
![Official Campus Honor Roll and Leaderboard](docs/screenshots/leaderboard.jpg)

---

## 🌟 Features

- **JWT Authentication & Role-Based Access Control**: Secure JWT + bcrypt authentication for **Admin** and **Student** portals.
- **Admin Control Center**:
  - Create & manage **Technical MCQ**, **Coding Arena**, and **Debugging Arena** assessments with question randomization, negative marking, scheduling windows, and student assignments.
  - **AI Question Generator Agent (Gemini)**: Generate structured MCQs, Coding Challenges, and Debugging Challenges directly inside the assessment builder (`POST /api/tests/generate-questions`).
  - **Real-Time Live Monitoring**: 5-second flicker-free polling showing `ONLINE`/`OFFLINE` student status, live progress, remaining time, violation alerts, and force-submit controls.
  - **Results & Telemetry**: View scores, pass/fail outcomes, tab-switch warning counts, question-level scorecards, and CSV exports.
- **Student Examination Portal**:
  - **Distraction-Free Quiz & Coding Arena**: Light-blue & white examination UI with right-side question navigation palette, Monaco code editor (`C`, `C++`, `Java 17`, `Python 3`, `JavaScript`), sample test runs (`Run Code`), and full hidden test-case grading (`Submit Code`) via Judge0.
  - **Anti-Cheating & Proctoring**:
    - Pre-test **Strict Full-Screen Mode** gate with vendor-prefixed exit detection, blocking warning modal (max 3 exits), and automatic submission when exceeded.
    - Client-side **Question Randomization** preserving real question IDs for server grading.
    - **`visibilitychange` Tab-Switch Detection** with warning banners and automatic submission on the 3rd tab switch, persisted in `results.tab_switches`.
    - **10-Second Heartbeat** syncing progress, remaining time, and violations to Supabase.
  - **Performance Trajectory & Profile**: Chronological score progression chart, academic profile with avatar upload synced across sidebar & header, and in-app notification bell with unread badge and 30s polling.
- **Automated Testing & CI**: Built-in `node --test` unit tests for scoring, pass/fail thresholds, and timer expiration, plus GitHub Actions CI (`.github/workflows/ci.yml`).

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6, Tailwind CSS, React Router, Axios, Monaco Editor, Recharts |
| Backend | Node.js, Express.js 5 |
| Database | Supabase (PostgreSQL 15 + Row Level Security) |
| Code Execution | Judge0 API (C, C++, Java, Python 3, Node.js) |
| AI Generation | Google Gemini API (`gemini-2.5-flash` structured JSON output) |
| Auth & Testing | JWT (`jsonwebtoken`), `bcryptjs`, `node --test`, GitHub Actions |

---

## ⚡ Supabase Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run the migrations in `server/src/config/migrations/` in order:
   - `001_profiles.sql` — User profiles and roles
   - `002_tests.sql` — Assessments and questions
   - `003_results.sql` — Results and submissions
   - `004_rls_policies.sql` — Row Level Security policies
   - `005_notifications.sql` — In-app notifications table
   - `006_activity_logs.sql` — Audit & activity logs
   - `007_seed.sql` *(Optional)* — Initial seed data
   - `009_add_tab_switches.sql` — Adds `tab_switches` column on `results`
   - `010_live_monitoring.sql` — Adds live heartbeat columns and RLS policies on `attempts`
   - `011_certificates.sql` — Adds scorecard and merit certificate records with verification codes
   - `012_ai_code_reviews.sql` — Adds cached AI reviews for completed coding and debugging submissions
3. Copy your **Project URL** (`SUPABASE_URL`) and **Service Role Key** (`SUPABASE_SERVICE_ROLE_KEY`) into `server/.env`.

## Docker Setup

### Prerequisites

Install and start Docker Desktop, then wait until it reports that Docker is running. Docker Compose is included with Docker Desktop.

### Configure environment

Create `server/.env` and add the Supabase credentials and backend secrets listed in the [Environment Variables](#environment-variables) section. At minimum, configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `JWT_SECRET`.

`client/.env` is optional. The checked-in `client/docker.env` sets `VITE_API_BASE_URL=http://localhost:5000/api`, which is the correct URL when opening the app from the host browser. Set `VITE_API_BASE_URL` in `client/.env` only when you need to override it.

### Start the app

Open PowerShell or a terminal at the repository root (the folder containing `docker-compose.yml`) and run:

```powershell
docker compose up --build --renew-anon-volumes
```

Wait until the client logs show Vite is ready. Open the React app at <http://localhost:5173>. The Express health endpoint is <http://localhost:5000/api/health>.

Compose layers the optional `server/.env` and `client/.env` files over `server/docker.env` and `client/docker.env`, which provide development defaults. The source folders are mounted for hot reloading, while `node_modules` stays in Docker-managed volumes. The `--renew-anon-volumes` option refreshes those dependency volumes when rebuilding.

To stop the foreground app, press `Ctrl+C`. To stop and remove the containers and network, run `docker compose down` from the repository root.

### Troubleshooting

- Check service state with `docker compose ps -a`.
- View startup logs with `docker compose logs --tail=80 client server`.
- If <http://localhost:5173> returns `ERR_EMPTY_RESPONSE`, confirm the client service is running and that Vite reports `http://localhost:5173/`. Docker Desktop's **Network** settings should generally use **Dual IPv4/IPv6** and **DNS resolution behavior: Auto** for local port forwarding. Recreate the Compose network after changing Docker Desktop network settings by running `docker compose down`, then start the app again.
- If the app loads but Supabase requests time out, check that the Supabase project is active and `SUPABASE_URL` is its Project URL. Also check whether the current network, VPN, or firewall blocks Docker Desktop's outbound HTTPS traffic.

---

## ⚙️ Environment Variables

### Backend (`server/.env`)
```env
PORT=5000
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
JWT_SECRET=your_secure_jwt_secret_key_here
ADMIN_INIT_SECRET=your_secure_admin_initialization_secret
CLIENT_URL=http://localhost:5173
NODE_ENV=development

# Judge0 Code Execution API
JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
JUDGE0_API_KEY=your_rapidapi_key_here
JUDGE0_API_HOST=judge0-ce.p.rapidapi.com

# Google Gemini API (AI Question Generator)
GEMINI_API_KEY=your_gemini_api_key_here
```

### Frontend (`client/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 🚀 Getting Started

1. **Install dependencies**:
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
2. **Configure `server/.env` and `client/.env`** using the templates above.
3. **Seed sample data** *(Optional)*:
   ```bash
   cd server
   npm run seed
   ```
4. **Run backend & frontend**:
   ```bash
   # Terminal 1 (Backend - http://localhost:5000)
   cd server && npm run dev

   # Terminal 2 (Frontend - http://localhost:5173)
   cd client && npm run dev
   ```

---

## 🧪 Testing & CI

- **Backend unit tests** (`node --test`):
  ```bash
  cd server
  npm test
  ```
- **Frontend production build**:
  ```bash
  cd client
  npm run build
  ```
- **GitHub Actions**: `.github/workflows/ci.yml` automatically installs dependencies, runs `server` unit tests, and verifies `client` builds on every push and pull request to `main`.

---

## 📡 Key API Endpoints

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register user account |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `GET` | `/api/auth/me` | Private | Retrieve authenticated user profile |

### Tests, AI Generation & Live Monitoring (`/api/tests`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/tests` | Private | List tests (Admin sees all; Student sees assigned/active) |
| `GET` | `/api/tests/:id` | Private | Fetch test details (answer keys stripped for students) |
| `POST` | `/api/tests` | Admin | Create assessment |
| `PUT` | `/api/tests/:id` | Admin | Update assessment |
| `DELETE` | `/api/tests/:id` | Admin | Archive or delete assessment |
| `POST` | `/api/tests/generate-questions` | Admin | Generate MCQ, Coding, or Debugging questions with Gemini AI |
| `POST` | `/api/tests/:id/start` | Student | Start or resume server-timed attempt |
| `POST` | `/api/tests/:id/save-answer` | Student | Auto-save answer |
| `POST` | `/api/tests/:id/heartbeat` | Student | Send 10s live progress, time left & violation count |
| `POST` | `/api/tests/:id/submit` | Student | Submit & evaluate test (with `tabSwitchCount`) |
| `GET` | `/api/tests/:id/live-monitor` | Admin | Live `ONLINE`/`OFFLINE` student status, progress & alerts |
| `GET` | `/api/tests/:id/results` | Admin | View all student submissions for a test |
| `GET` | `/api/tests/results/my` | Student | View student's own results |

### Code Execution (`/api/code`) & Notifications (`/api/notifications`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/code/run` | Private | Run code against custom stdin via Judge0 |
| `POST` | `/api/code/run-samples` | Student | Run code against sample test cases |
| `POST` | `/api/code/submit` | Student | Grade code against sample & hidden test cases |
| `GET` | `/api/notifications` | Private | Fetch user notifications & unread count |
| `PATCH` | `/api/notifications/:id/read` | Private | Mark a single notification as read |
| `PATCH` | `/api/notifications/read-all` | Private | Mark all notifications as read |

---

## 🔒 Security Notes

- **Service Role Key Isolation**: `SUPABASE_SERVICE_ROLE_KEY` is used strictly on the Express backend and never exposed to the client.
- **Sandboxed Code Execution**: Student code is never executed directly on the Express server; all submissions run in Judge0's isolated sandbox.
- **Hidden Test Cases & Answer Keys**: Hidden test cases and correct answers are stripped from student API responses and evaluated server-side.
- **Row Level Security (RLS)**: Enabled across Supabase tables for defense in depth.
