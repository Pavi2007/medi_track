# MediTrack AI

MediTrack AI is a MERN stack application that helps patients manage prescribed medicines, track doses, and keep an eye on their medicine supply. I built it as a practical project for the Frigga Cloud Labs Software Developer Intern technical assessment.

## The problem

Patients who take several medicines may forget a scheduled dose, lose track of what they have taken, or run out before they can refill a prescription. MediTrack AI brings schedules, dose records, stock tracking, and reminders into one application.

## Features

- **Patient accounts:** Register, log in, and access personal medicine records.
- **Medicine management:** Add and manage medicines with dosage, purchase date, expiry date, quantity, and treatment dates.
- **Schedules:** Set the days, time, and food instructions for a medicine. View scheduled times in AM/PM format.
- **Dose tracking:** Record a dose as Taken, Skipped, or Missed. Time-based validation prevents patients from recording a scheduled dose before its scheduled time.
- **Stock and refills:** Track remaining stock using recorded doses and refill transactions.
- **Notifications:** View scheduled medicine reminders, low-stock alerts, and expiry alerts.
- **AI Medicine Assistant:** Ask questions about a medicine using information retrieved from RxNorm and DailyMed. The assistant identifies when information comes from an active-ingredient match rather than an exact brand match.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |
| AI explanations | Groq API |
| Medicine information | RxNorm, DailyMed |
| Scheduled notifications | node-cron |

## Application architecture

The React frontend sends requests to the Express API. The backend validates requests, checks the authenticated patient, and uses Mongoose to read and write MongoDB records.

A scheduled backend worker checks for due reminders and alert conditions. Notifications are saved in the database and displayed in the patient's inbox.

The AI Medicine Assistant retrieves medicine information from external sources before requesting an explanation from Groq. Stock calculations use recorded quantities rather than AI-generated estimates.

### Main folders

```text
medi_track/
├── client/
│   └── src/
│       ├── components/
│       └── lib/
├── server/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       └── workers/
└── README.md
```

## Installation and execution

### Prerequisites

- Node.js and npm
- A MongoDB Atlas database or compatible MongoDB instance
- A Groq API key for the AI Medicine Assistant

### 1. Clone the repository

```bash
git clone https://github.com/Pavi2007/medi_track.git
cd medi_track
```

### 2. Set up the backend

```bash
cd server
npm install
```

Create a file named `.env` inside `server/` and add your own values:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Start the backend:

```bash
npm run dev
```

### 3. Set up the frontend

Open a second terminal from the project root:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173 in your browser. Keep the backend running for API requests and scheduled notifications.

The `.env` file is excluded from Git. Do not commit API keys, passwords, or database credentials.

## Screenshots and demonstration

To demonstrate the application:

1. Register a patient account and log in.
2. Add a medicine and create a schedule.
3. Record a due dose and review its history.
4. Add a refill and check the remaining stock.
5. Open Notifications to review reminders and alerts.
6. Open the AI Medicine Assistant and ask a question about a saved medicine.

[Screenshots to be added before submission.]

## Testing

Major workflows tested during development include:

- Patient registration, login, and access to protected routes.
- Medicine and schedule creation, editing, and deletion.
- Dose recording, duplicate prevention, and scheduled-time validation.
- Stock calculations and refill history.
- Low-stock and expiry notifications.
- Scheduled reminders and notification preferences.
- AI medicine explanations and source attribution.

Automated tests are included for dose availability, schedule time handling, dose validation, and notification logic. Run the available test scripts from the relevant `client` or `server` folder.

## Known limitations

- Scheduled reminders require the backend worker to be running.
- In-app notifications are not a substitute for a reliable medical alarm.
- Medicine information depends on the available source labels. An exact brand match or a particular label section may not be available.
- Stock tracking combines recorded purchases and refills; expiry tracking across individual batches is limited.

## Code0 development experience

I used the Code0 VS Code extension during the initial development of MediTrack AI. I later continued development using other tools when Code0 encountered tool-call errors.

The following activities describe the early development work. Before submission, I will confirm which activities I performed with Code0 and add my own verification and outcomes.

### 1. Project planning and architecture

- **Problem:** Organize the MERN application into manageable development phases.
- **How Code0 helped:** It generated an architecture plan covering the frontend, backend, database, API structure, and implementation sequence.
- **What I independently verified:** [Describe which parts of the plan you reviewed and why.]
- **Outcome:** [Describe which parts of the plan you followed or changed.]

### 2. Repository setup and project foundation

- **Problem:** Set up the project structure and connect the local project to GitHub.
- **How Code0 helped:** [Describe the specific help Code0 gave during setup.]
- **What I independently verified:** [Describe the commands or files you checked.]
- **Outcome:** [Describe the result.]

### 3. Backend foundation and API setup

- **Problem:** Establish a working Express backend and connect it to the frontend and database.
- **How Code0 helped:** [Describe the specific task Code0 assisted with.]
- **What I independently verified:** [Describe how you tested the server, database connection, or health endpoint.]
- **Outcome:** [Describe the result.]

## Medical safety

MediTrack AI is a medicine management tool, not a replacement for a doctor or pharmacist. The AI assistant provides general information and does not prescribe medicines or recommend changes to a prescribed dose or treatment duration. Patients should follow their healthcare professional's instructions.

## Future improvements

- Medicine image uploads using Cloudinary.
- Browser push notifications.
- Batch-level stock and expiry tracking.