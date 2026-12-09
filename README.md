# SkillPath AI

> An AI-powered learning platform that turns a learning goal into a personalised roadmap, then teaches, quizzes and mentors you through every step.
>
> [Open SkillPath AI](https://skillpathai-gold.vercel.app)

![Status](https://img.shields.io/badge/status-in%20development-yellow)
![Node](https://img.shields.io/badge/node-20.19%2B%20%7C%2022.12%2B-brightgreen)


## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [API Overview](#api-overview)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Security](#security)
- [Contributing](#contributing)

## Features

**Learning**
- **Personalised roadmaps** – pick a goal, your level and weekly study hours; the AI builds an ordered step-by-step plan.
    A rule-based generator takes over if the AI is unavailable.
- **Multiple goals** – keep several roadmaps, switch between them, regenerate or delete them.
- **Progress tracking** – complete steps, see overall progress and keep a study streak.
- **Learn Now** – AI-written mini-lessons for any roadmap step.
- **Test Knowledge** – 5-question AI quizzes; pass with 60% to complete the step.
- **AI Doubt Assistant** – chat with an AI mentor for explanations, debugging help and guidance.
- **Project ideas** – AI-suggested projects matched to your goal and level, with the option to save them.
- **Resource library** – curated learning resources, searchable and filterable.

**Accounts and administration**
- Registration with **email verification**, login/logout, **password reset by email** and password change.
- Secure sessions using JWT in an `httpOnly` cookie.
- **Admin panel** – platform statistics, user management (activate/deactivate) and resource management.

**Experience**
- Responsive layout for phones, tablets and desktops.
- Light and dark themes.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Axios, Framer Motion, Recharts, react-markdown, react-hot-toast |
| Backend | Node.js, Express 4, Mongoose 9, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit, CORS, Morgan, Nodemailer |
| Database | MongoDB |
| AI | [Groq](https://console.groq.com) API (model set with `GROQ_MODEL`, default `openai/gpt-oss-120b`) |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas (database) |

## Project Structure

```
Skillpath/
├── backend/
│   ├── config/         # Database connection
│   ├── controllers/    # Request handlers
│   ├── data/           # Fallback roadmap data
│   ├── middleware/     # Auth, rate limiting, error handling
│   ├── models/         # Mongoose schemas
│   ├── routes/         # Express routers
│   ├── services/       # AI and fallback services
│   ├── utils/          # Token, email and validation helpers
│   └── server.js       # Entry point
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/ # layout, learning, landing and UI components
│   │   ├── context/    # Auth, Goal and Theme providers
│   │   ├── hooks/      # Data hooks
│   │   ├── pages/      # Route pages (including admin/)
│   │   ├── routes/     # Route guards
│   │   └── utils/      # Axios instance and helpers
│   ├── vercel.json     # Vercel rewrites
│   └── vite.config.js
└── README.md
```

## Getting Started

### Prerequisites

- **Node.js 20.19+ or 22.12+** (required by Vite 8) and npm
- A **MongoDB** database (local, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)
- A **Groq API key** from [console.groq.com](https://console.groq.com) (optional for development: without it the app uses the fallback roadmap generator, but lessons, quizzes and chat are unavailable)

### 1. Clone and install

```bash
git clone https://github.com/ayush0631/Skillpath.git
cd Skillpath

cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure environment variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Open `backend/.env` and fill in at least `MONGO_URI`, `JWT_SECRET` and `GROQ_API_KEY`. See [Environment Variables](#environment-variables).

### 3. Run the app

In two terminals:

```bash
# Terminal 1 – API on http://localhost:5001
cd backend
npm run dev

# Terminal 2 – frontend on http://localhost:5173
cd frontend
npm run dev
```

Open <http://localhost:5173>.

> **Email in development:** if `SMTP_HOST` is empty and `NODE_ENV=development`, verification and password-reset emails are not sent. Their links are printed in the backend console instead.

### 4. Create an admin user

1. Register an account in the app and verify the email.
2. In `mongosh` (or MongoDB Compass), connect to your database and run:

```js
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
```

3. Log in again. The admin panel is available at `/admin`.

The resource library starts empty. Add resources from **Admin → Resources**.

### Testing on a phone over Wi-Fi

```bash
cd frontend
npm run dev -- --host
```

Open `http://<your-computer-ip>:5173` on the phone (same network). Leave `VITE_API_URL` empty so the app talks to the backend on your computer instead of the phone's own `localhost`. You may need to allow ports 5173 and 5001 through your firewall.

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development` or `production` |
| `PORT` | No | API port (default `5001`) |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Long random string used to sign session tokens |
| `CLIENT_URL` | Yes | Exact frontend URL, no trailing slash (e.g. `http://localhost:5173`). Used for CORS and for links in emails |
| `GROQ_API_KEY` | For AI features | Groq API key |
| `GROQ_MODEL` | No | Groq model name (default `openai/gpt-oss-120b`) |
| `SMTP_HOST` | For email | SMTP server host |
| `SMTP_PORT` | For email | SkillPath uses Brevo SMTP on port `2525` for verification and password-reset emails. |
| `SMTP_USER` | For email | SMTP username |
| `SMTP_PASS` | For email | SMTP password or key |
| `EMAIL_FROM` | For email | Sender, e.g. `"SkillPath AI <no-reply@yourdomain.com>"`. Must be a sender verified with your email provider |

Generate a strong secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | Production only | API base URL. Leave empty locally. Use `/api` on Vercel (see [Deployment](#deployment)) |

> Everything prefixed with `VITE_` is embedded in the public JavaScript bundle. Never put secrets in the frontend `.env`.

## Available Scripts

**Backend** (`cd backend`)

| Command | Description |
|---|---|
| `npm run dev` | Start the API with auto-reload (nodemon) |
| `npm start` | Start the API (production) |

**Frontend** (`cd frontend`)

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

## API Overview

All routes are prefixed with `/api`. Routes marked 🔒 require a logged-in user and 🛡️ require an admin.

| Area | Endpoints |
|---|---|
| Health | `GET /health` |
| Auth | `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` 🔒 · `POST /auth/verify-email/:token` · `POST /auth/resend-verification` · `POST /auth/forgot-password` · `POST /auth/reset-password/:token` |
| Users | `PUT /users/profile` 🔒 · `PUT /users/password` 🔒 |
| Profiles | `POST /profiles` 🔒 (creates the profile and generates a roadmap) · `GET /profiles` 🔒 · `GET /profiles/me` 🔒 |
| Roadmaps | `GET /roadmaps` 🔒 · `GET /roadmaps/me` 🔒 · `GET /roadmaps/:id` 🔒 · `POST /roadmaps/regenerate` 🔒 · `DELETE /roadmaps/:id` 🔒 |
| Progress | `GET /progress/me` 🔒 · `GET /progress/:roadmapId` 🔒 · `PUT /progress/step` 🔒 |
| Learning | `POST /learning/lesson` 🔒 · `POST /learning/quiz` 🔒 |
| Chat | `POST /chat` 🔒 · `GET /chat/history` 🔒 · `GET /chat/history/:id` 🔒 |
| Projects | `GET /projects/recommendations` 🔒 · `POST /projects/save` 🔒 · `GET /projects/saved` 🔒 |
| Resources | `GET /resources` 🔒 |
| Admin | `GET /admin/stats` 🛡️ · `GET /admin/users` 🛡️ · `PUT /admin/users/:id` 🛡️ · `POST /admin/resources` 🛡️ · `PUT /admin/resources/:id` 🛡️ · `DELETE /admin/resources/:id` 🛡️ |

## Deployment

The recommended setup is **MongoDB Atlas** + **Render** (API) + **Vercel** (frontend).

### 1. Database – MongoDB Atlas
Create a cluster, add a database user, and allow your API host's IP address under *Network Access*. Copy the connection string into `MONGO_URI`.

### 2. Backend – Render
- New **Web Service**, **Root Directory** `backend`
- **Build command** `npm install`, **Start command** `npm start`
- Environment variables: everything in the backend table above, with `NODE_ENV=production` and `CLIENT_URL` set to your exact Vercel URL

> On Render's free plan the service sleeps when idle, so the first request after a pause can be slow.

### 3. Frontend – Vercel
- New project, **Root Directory** `frontend`
- Environment variable: `VITE_API_URL=/api`
- In `frontend/vercel.json`, point the API rewrite at your Render service:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://YOUR-SERVICE.onrender.com/api/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    { "source": "/api/:path*", "headers": [{ "key": "x-vercel-enable-rewrite-caching", "value": "0" }] }
  ]
}
```

Proxying `/api` through Vercel keeps the login cookie first-party. Browsers such as Safari on iOS block third-party cookies, so a direct cross-domain API would fail to keep users signed in. Redeploy the frontend after changing `VITE_API_URL`, because Vite reads it at build time.

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| "Login failed" or "Cannot reach the server" | The frontend cannot reach the API. Check that the backend is running, `VITE_API_URL` is correct (empty locally, `/api` on Vercel) and `CLIENT_URL` matches the frontend URL exactly |
| Works on desktop, fails on a phone | The phone cannot use your computer's `localhost`. Open the app through your computer's IP and leave `VITE_API_URL` empty (see *Testing on a phone*) |
| Lessons, quizzes or chat fail, Groq logs show `model_not_found` | The configured model was retired. Set `GROQ_MODEL` to a current model from Groq's [model list](https://console.groq.com/docs/models) |
| Email links point to `localhost` | `CLIENT_URL` on the backend is missing or wrong. Fix it, restart, and request a new email |
| Signed in on login but kicked out immediately | Cookie problem. In production make sure `NODE_ENV=production` and the Vercel `/api` rewrite are in place |
| Vite fails to start with a Node error | Upgrade to Node.js 20.19+ or 22.12+ |

## Security

- Never commit `.env` files. Commit only the `.env.example` templates.
- Rotate `JWT_SECRET`, API keys and database passwords immediately if they are ever exposed.
- Sessions use `httpOnly` cookies. Authentication routes are rate-limited and the API sets security headers with Helmet.
- To report a vulnerability, contact the maintainer privately instead of opening a public issue.

## Contributing

Contributions are welcome.

1. Fork the repository and create a branch: `git checkout -b feature/short-description`
2. Make your change and run `npm run lint` in `frontend/`
3. Commit with a clear message (for example `feat: add quiz caching`)
4. Push the branch and open a pull request describing what changed and why


## Authors

**Ayush Singh** · [GitHub](https://github.com/ayush0631)  
**Pravesh Kumar Patel** . [GitHub](https://github.com/praveshpeter)  
**Vinit Kumar Singh** . [GitHub](https://github.com/vinitksingh-it)  
**Sanjana Kumari** . [GitHub](https://github.com/sanjanakrrai)
