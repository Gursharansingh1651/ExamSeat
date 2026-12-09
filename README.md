# ExamSeat

ExamSeat is a web app for managing exam seating plans. Teachers can add students, configure rooms, create exams, assign candidates and rooms, generate seating charts with adjacency checks, and finalize plans. Once a plan is finalized, students can sign in to look up their assigned room and seat.

Built with React, TypeScript, Vite, Express, MongoDB (Mongoose), JWT, and bcryptjs.

## Features

- **Accounts and roles:** Student and teacher sign-up and login. Teacher registration requires a shared registration code from `.env`.
- **Students:** Add, search, delete, and bulk import student records from a JSON file.
- **Rooms:** Supports both standard grid classrooms (rows x columns) and bench classrooms (2 students per bench) with automatic capacity calculation.
- **Examinations:** Create exams, assign students and rooms, and prevent room double-booking across overlapping exam times.
- **Seating plans:** Generates room-wise seating layouts while avoiding placing students from the same section and subject directly next to each other (front, back, left, or right).
- **Review and finalization:** Flags missing students, duplicates, capacity issues, and adjacency conflicts before locking a plan. Finalized plans can be printed and become visible to students.
- **Student portal:** Students search by Student ID, name, and exam to view their room, seat number, and a visual seat map of their classroom.

## How it works

The frontend is a React + TypeScript single-page app built with Vite. The seating algorithm and conflict checks run client-side, and the generated plans are saved through the Express REST API to MongoDB.

In development, `server/index.js` mounts Vite in middleware mode so both the React frontend and `/api/*` endpoints run on port `3000`. In production, Express serves the compiled `dist/` bundle directly.

## Local setup

### Requirements

- Node.js and npm
- MongoDB (local service or MongoDB Atlas)

> If `MONGODB_URI` is left blank, the server still starts using an in-memory fallback store so you can test the app right away, though data resets when the server restarts.

### 1. Install dependencies

```sh
npm install
```

On Windows PowerShell, if `npm` is blocked by execution policy, use `npm.cmd install`.

### 2. Add environment variables

Create a `.env` file in the project root (see `.env.example`):

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/examseat
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
PORT=3000
TEACHER_REGISTRATION_CODE=choose-a-private-registration-code
```

Do not commit `.env`.

### 3. Run the app

For development (Express API + Vite dev middleware on port 3000):

```sh
npm run dev
```

For a production build:

```sh
npm run build
npm start
```

Type-check the frontend:

```sh
npm run lint
```

Open `http://localhost:3000` in your browser.

## Authentication

- Passwords must be at least 6 characters and are hashed with `bcryptjs` before saving.
- Logging in returns a signed JWT (`examSeatToken` in `localStorage`) that is sent in the `Authorization` header for protected requests:

```http
Authorization: Bearer <token>
```

- Both students and teachers can read records; creating, updating, deleting, and finalizing require a teacher account.

## API endpoints

Base URL: `http://localhost:3000`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public | Register a student or teacher account |
| `POST` | `/api/auth/login` | Public | Log in and get a JWT |
| `GET` | `/api/auth/me` | Signed in | Get current account details |
| `GET` | `/api/students` | Signed in | List all students |
| `POST` | `/api/students` | Teacher | Add a student |
| `PUT` / `DELETE` | `/api/students/:id` | Teacher | Update or delete a student |
| `POST` | `/api/students/import` | Teacher | Import an array of students from JSON |
| `GET` | `/api/rooms` | Signed in | List all rooms |
| `POST` | `/api/rooms` | Teacher | Add a room |
| `PUT` / `DELETE` | `/api/rooms/:id` | Teacher | Update or delete a room |
| `GET` | `/api/examinations` | Signed in | List all examinations |
| `GET` | `/api/examinations/:id` | Signed in | Get one examination |
| `POST` | `/api/examinations` | Teacher | Create an examination |
| `PUT` / `DELETE` | `/api/examinations/:id` | Teacher | Update or delete an examination |
| `PUT` | `/api/examinations/:id/students` | Teacher | Assign students to an examination |
| `PUT` | `/api/examinations/:id/rooms` | Teacher | Assign rooms to an examination |
| `GET` | `/api/seating-plans` | Signed in | List all seating plans |
| `GET` | `/api/seating-plans/:id` | Signed in | Get one seating plan |
| `GET` | `/api/seating-plans/exam/:examId` | Signed in | Get the latest plan for an exam |
| `POST` | `/api/seating-plans` | Teacher | Save a generated seating plan |
| `PUT` | `/api/seating-plans/:id/finalize` | Teacher | Lock/finalize a seating plan |
| `DELETE` | `/api/seating-plans/:id` | Teacher | Delete a seating plan |

## Testing with Postman

1. Sign up as a teacher in the app using your `TEACHER_REGISTRATION_CODE`.
2. Send `POST http://localhost:3000/api/auth/login` with JSON body:

   ```json
   {
     "identifier": "your-teacher-email-or-id",
     "password": "your-password"
   }
   ```

3. Copy the `token` from the response and set it under **Authorization -> Bearer Token** for subsequent requests.
4. Test CRUD against `/api/students` (for example, `POST` a test student, `GET` to verify it, `PUT` to edit, and `DELETE` to clean up).
5. Requests without a token return `401`, and teacher-only routes called with a student token return `403`.

## Project structure

```text
index.html                              Vite entry HTML
styles.css                              Application styles
vite.config.mjs                         Vite configuration
tsconfig.json                           TypeScript configuration
package.json                            Dependencies and scripts
src/
├── main.tsx                            React root mount
├── App.tsx                             Role-based routing (auth, teacher, student)
├── types.ts                            Shared TypeScript interfaces
├── lib/
│   ├── api.ts                          Fetch helpers, session storage, date/time formatting
│   └── seatingAlgorithm.ts             Seating placement and conflict checks
├── pages/
│   ├── AuthPage.tsx                    Login and registration views
│   ├── TeacherWorkspace.tsx            Dashboard, exams, students, and rooms
│   └── StudentPortal.tsx               Seat finder and room visualisation
└── components/
    └── teacher/
        ├── ExaminationWorkspaces.tsx   Assign students and rooms to an exam
        └── SeatingPlansSection.tsx     Plan generation, review, room tabs, and finalization
server/
├── index.js                            Express server, Vite middleware / dist hosting, MongoDB startup
├── config.js                           Environment defaults
├── lib/
│   └── createModel.js                  Mongoose wrapper with in-memory fallback
├── middleware/
│   └── auth.js                         JWT auth and teacher-role guard
├── models/                             Account, Student, Room, Examination, SeatingPlan schemas
└── routes/                             Express API routes
```
