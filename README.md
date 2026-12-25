# JobTracker Pro — Full Stack Job Application Tracker

A full-stack Job Application Tracker built with **React (Vite)**, **Django REST Framework**, and **PostgreSQL / SQLite**, featuring real-time job search via the **Adzuna API** and **Google Calendar OAuth 2.0** integration for scheduling interviews with reminders.

## Live Demo

- **Website:** https://job-tracker-frontend-i42t.onrender.com
- **API:** https://job-tracker-backend-ewbc.onrender.com

*(Note: Hosted on Render free tier, so the first request may take 30–60 seconds to wake up.)*

## Features

- **User Authentication:** Register, login, logout, and automatic session persistence (`/me/`).
- **Dashboard Overview:** Clean welcome banner, 4 KPI stat cards with mini sparklines, a 6-month **Application Statistics** chart, and a Recent Applications preview.
- **Job Application Management (CRUD):** Add jobs, search by company/role/location, filter by status (`Wishlist`, `Saved`, `Applied`, `Interview`, `Selected`, `Rejected`), update status inline, view details in a modal (including salary & next-step tips), and delete applications.
- **Explore Jobs (Adzuna API):** Search real job openings by **job title, skills, and location** with formatted salary info, pagination, **Apply Now** links to the original posting, and one-click **Save Job** (defaults to **`Wishlist`**).
- **Google Calendar Integration:** Connect your Google account via **Google OAuth 2.0**, schedule interviews linked to tracked jobs, automatically sync events with **popup + email reminders** to Google Calendar, view upcoming interview countdown reminders, and delete synced events cleanly.

## Screenshots

### Sign In
![Sign In](screenshots/Screenshot%202026-12-25%20230745.png)

### Create Account
![Create Account](screenshots/Screenshot%202026-12-25%20230811.png)

### Dashboard
![Dashboard](screenshots/Screenshot%202026-12-25%20230850.png)

### Explore Jobs (Adzuna API)
![Explore Jobs](screenshots/Screenshot%202026-12-25%20230926.png)

### Interview Calendar (Google Calendar OAuth)
![Interview Calendar](screenshots/Screenshot%202026-12-25%20230955.png)

## Tech Stack

- **Frontend:** React 19, Vite, JavaScript, CSS, Lucide Icons
- **Backend:** Python, Django, Django REST Framework, `django-cors-headers`, `python-dotenv`, `requests`
- **Database:** SQLite
- **APIs & Auth:** Adzuna Jobs API, Google OAuth 2.0 & Google Calendar API v3

## Project Structure

```text
job-tracker-full-stack/
├── job-tracker/                # Django REST backend
│   ├── accounts/               # Register, Login, Logout, Me APIs
│   ├── jobs/                   # Jobs CRUD, Adzuna search, Google Calendar & Interviews
│   ├── config/                 # Settings & URL routing
│   ├── .env.example            # Safe environment variable template
│   ├── api-test.http           # REST Client API test requests
│   ├── manage.py
│   └── requirements.txt
├── job-tracker-frontend/       # React + Vite frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   ├── index.html
│   └── package.json
├── screenshots/                # Application screenshots
├── .gitignore
└── README.md
```

## Challenges Faced & Solutions

1. **Google OAuth `403: access_denied` & mismatched Client IDs:** Fixed by verifying the exact Google Cloud project number, adding the Gmail account under **Test users**, and fully restarting the Django server so updated `.env` values were loaded.
2. **Keeping users logged in after the Google OAuth redirect:** Added a `/me/` session endpoint so the React app restores the authenticated user session and navigates directly back to the **Calendar** section on return.
3. **Local cross-origin session cookies:** Configured `CORS_ALLOW_CREDENTIALS = True`, consistent `localhost` origins (`http://localhost:5173` and `http://localhost:8000`), and `SESSION_COOKIE_SAMESITE = "Lax"` for local HTTP development.
4. **Securing API keys & OAuth secrets:** Moved Adzuna credentials, Django secret key, and Google OAuth secrets into `.env`, excluded `.env` and `db.sqlite3` via `.gitignore`, and added `.env.example` for safe setup.
5. **Non-destructive database migrations:** Preserved existing optional `Job` fields (`salary`, `notes`, `interview_date`) while introducing `GoogleCalendarConnection` and `Interview` models.

## Local Setup

### 1. Backend (Django)

```powershell
cd job-tracker
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Fill in ADZUNA_APP_ID, ADZUNA_APP_KEY, GOOGLE_CLIENT_ID, and GOOGLE_CLIENT_SECRET in .env
python manage.py migrate
python manage.py runserver localhost:8000
```

### 2. Frontend (React + Vite)

```powershell
cd job-tracker-frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### 3. Configuring Google Calendar OAuth

1. Create a project in [Google Cloud Console](https://console.cloud.google.com/) and enable **Google Calendar API**.
2. Configure **OAuth consent screen** (`External`), add scopes `.../auth/calendar.events` and `.../auth/userinfo.email`, and add your Gmail under **Test users**.
3. Create an **OAuth client ID** (`Web application`) with:
   - Authorised JavaScript origin: `http://localhost:5173`
   - Authorised redirect URI: `http://localhost:8000/calendar/google/callback/`
4. Paste the **Client ID** and **Client Secret** into `job-tracker/.env` and restart the Django server.

## Author

**Suraj Kokare** — [GitHub](https://github.com/kokaresuraj95-creator)
