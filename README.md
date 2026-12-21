# MediTrack AI

MediTrack AI is a MERN stack application that helps patients manage prescribed medicines, track doses, monitor stock and receive reminders.

I developed this project for the **Frigga Cloud Labs – Software Developer Intern Technical Assessment**.

## Features

- Patient registration and login with JWT authentication.
- Medicine management with dosage, purchase date and expiry date.
- Medicine schedules with AM/PM time and food instructions.
- Dose tracking as Taken, Skipped or Missed, with validation to prevent early or duplicate records.
- Stock tracking, refill history and low-stock alerts.
- Scheduled medicine reminders and expiry notifications.
- AI Medicine Assistant using Groq, RxNorm and DailyMed for general medicine information.
- Responsive patient dashboard and navigation.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |
| Notifications | node-cron |
| AI integration | Groq API |
| Development assistance | Code0 VS Code extension |

## Architecture

The React frontend communicates with the Express REST API. The backend validates requests, authenticates patients and uses Mongoose to store and retrieve data from MongoDB. A scheduled worker checks for medicine reminders and alerts. The AI assistant retrieves medicine information from external sources before generating an explanation.

## Installation and Execution

**Prerequisites:** Node.js, npm, Git, a MongoDB database and a Groq API key for the AI assistant.

```bash
git clone https://github.com/Pavi2007/medi_track.git
cd medi_track
```

Start the backend:

```bash
cd server
npm install
```

Create a `server/.env` file with your own values:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

```bash
npm run dev
```

In a second terminal, start the frontend from the project root:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. Keep the backend running for scheduled reminders. The `.env` file is excluded from Git.

## Code0 Development Experience

I used Code0 during the initial development to organize the project and reduce repetitive setup work. I reviewed its suggestions and tested the implementation rather than relying on generated code alone.

| Activity | How Code0 helped | My verification and outcome |
|---|---|---|
| Repository connection | Assisted with connecting the project to GitHub. | I corrected the repository URL and verified that the project was pushed to the correct repository. |
| Project setup | Helped organize the client and server folders and identify dependencies. | I installed the packages and started both development servers. |
| Development phases | Generated a phased plan for the architecture, APIs and database models. | I reviewed the plan against the medicine management requirements. |
| Database connection | Helped plan the backend and MongoDB integration. | I configured the connection and verified that the backend connected to MongoDB. |
| UI planning | Helped outline the frontend pages and their relationship to backend features. | I reviewed the proposed pages and tested the working interface. |

Code0 was especially useful for planning and setup. When I encountered tool-call errors later, I continued development with other tools and independently tested the changes.

## Testing

I tested the main workflows: login, medicine and schedule management, dose validation, stock updates, refills and notifications. The project also includes automated tests for dose availability, schedule time handling, dose validation and notification logic.

## Known Limitations

- Scheduled reminders require the backend to remain running.
- Medicine information depends on the available RxNorm and DailyMed records.
- Stock tracking does not fully manage expiry dates for individual refill batches.
- Cloud-based image uploads and browser push notifications are future improvements.

## Medical Safety

MediTrack AI is an educational medicine management tool. It does not diagnose conditions, prescribe medication or replace professional medical advice.

## Project Screenshots

### Dashboard
![Dashboard](screenshots/dashboard.png)

### Medicine Management
![Medicines](screenshots/medicines.png)

### Medicine Schedules
![Schedules](screenshots/schedules.png)

### Dose History
![Dose History](screenshots/dose-history.png)

## Author

Pavithra K