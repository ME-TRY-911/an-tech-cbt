# Technical Requirements Document (TRD)

**Project Name:** Gayaji CBT Engine  
**System Architecture & Technical Specifications**  
**Document Version:** 1.0.0  
**Date:** August 2026  
**Status:** Implemented & Verified  

---

## 1. System Architecture Overview

The system is built as a **Full-Stack TypeScript application** using a React 18 single-page application (SPA) client coupled with an Express.js Node.js server, layered with a hybrid Local In-Memory/Disk Store and Firebase Cloud Backend (`gayaji-store`).

```
┌────────────────────────────────────────────────────────┐
│                   Client Tier (Browser)                │
│  React 18 + Vite + Tailwind CSS + Lucide Icons + Motion │
│  - CBT Exam Canvas (NTA Palette, Timer, Fullscreen)    │
│  - Admin Dashboard (Paper Authoring, Batches, Reports) │
│  - Local Cache & Auto-Save Recovery in LocalStorage    │
└──────────────────────────┬─────────────────────────────┘
                           │ HTTP / REST API + JSON
                           ▼
┌────────────────────────────────────────────────────────┐
│                   Server Tier (Node.js)                │
│  Express.js API Router (Port 3000)                     │
│  - Auth Engine (Token Verification, Session State)     │
│  - Test Engine (Scoring Rules, Answer Evaluation)      │
│  - Data Store Engine (`/server/firebaseStore.ts`)      │
└──────────────────────────┬─────────────────────────────┘
                           │ Long-Polling / REST API
                           ▼
┌────────────────────────────────────────────────────────┐
│                   Cloud Tier (Firebase)                │
│  Firebase Realtime Database + Cloud Firestore          │
│  - Endpoint: gayaji-store-default-rtdb.firebaseio.com  │
│  - Collections: cbt_batches, cbt_students, cbt_tests,  │
│                 cbt_results, cbt_attempts              │
└────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

| Component | Technology | Version / Specification | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | `^18.3.1` | Component-driven UI rendering |
| **Build & Tooling** | Vite | `^5.4.0` | Fast bundle compilation & dev server |
| **Styling** | Tailwind CSS | `@import "tailwindcss"` | NTA Exam fidelity & responsive layout |
| **Icons & Visuals** | Lucide React | `^0.344.0` | Standard UI icons |
| **Animation** | Motion (`motion/react`) | Latest | Smooth transitions and state changes |
| **Backend Runtime** | Node.js | `>= 20.x / 22.x` | High-efficiency asynchronous execution |
| **Backend Framework** | Express.js | `^4.19.2` | REST API routes & static file serving |
| **Cloud Database** | Firebase RTDB & Firestore | SDK `^11.x` / REST | Persistent multi-device data sync |
| **Language** | TypeScript | `^5.5.0` | Strict type safety across client & server |

---

## 3. Data Models & Entity Schemas

### 3.1 Test Entity (`Test`)
```typescript
interface Test {
  id: string;
  title: string;
  subject: string;
  batchId: string;
  durationMinutes: number;
  positiveMarks: number;
  negativeMarks: number;
  unattemptedMarks: number;
  status: "published" | "draft";
  enableLeaderboard: boolean;
  createdAt: string;
  updatedAt?: string;
  questions: Question[];
}

interface Question {
  id: string;
  questionNumber: number;
  questionText: string;
  questionType: "mcq" | "integer";
  options?: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  optionImages?: {
    A?: string;
    B?: string;
    C?: string;
    D?: string;
  };
  correctAnswer: string; // "A" | "B" | "C" | "D" or numeric string "25"
  solution?: string;
  imageUrl?: string;
  subjectSection?: string;
}
```

### 3.2 Student Entity (`Student`)
```typescript
interface Student {
  id: string;
  rollNumber: string;
  name: string;
  email?: string;
  phone?: string;
  batchId: string;
  status: "active" | "inactive";
  createdAt: string;
}
```

### 3.3 Test Attempt & Result Entity (`TestResult`)
```typescript
interface TestResult {
  id: string;
  testId: string;
  testTitle: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  batchId: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  rank?: number;
  totalAttempts: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unattempted: number;
  timeSpentSeconds: number;
  submittedAt: string;
  questionResponses: Record<string, {
    selectedAnswer: string;
    isCorrect: boolean;
    marksObtained: number;
    timeSpentSeconds: number;
  }>;
}
```

---

## 4. API Endpoints & Contract Specifications

### 4.1 Authentication Endpoints
- `POST /api/auth/student-login`: Body `{ studentId: string, password: string }` -> `{ token, student }`
- `POST /api/auth/admin-login`: Body `{ username: string, password: string }` -> `{ token, user }`
- `GET /api/health`: Health probe returning `{ status: "ok", timestamp }`

### 4.2 Test Management Endpoints (Admin)
- `GET /api/tests`: Retrieve all tests (Supports optional `?batchId=xyz`)
- `GET /api/tests/:id`: Fetch specific test with questions
- `POST /api/tests`: Create a new test paper with questions
- `PUT /api/tests/:id`: Update existing test paper, questions, and marking scheme
- `DELETE /api/tests/:id`: Delete a test paper and clean up cloud records

### 4.3 Student Exam & Submission Endpoints
- `GET /api/student/tests`: List tests available for logged-in student's batch
- `GET /api/student/tests/:id/start`: Start/resume an exam attempt
- `POST /api/student/tests/:id/submit`: Submit answers, calculate score, record result
- `GET /api/student/results`: Fetch historical results for the candidate

### 4.4 Batch & Student Endpoints
- `GET /api/batches` | `POST /api/batches` | `DELETE /api/batches/:id`
- `GET /api/students` | `POST /api/students` | `DELETE /api/students/:id`

### 4.5 Cloud Synchronization Endpoints
- `POST /api/admin/firebase-sync`: Force manual push of all records to Firebase RTDB & Firestore
- `GET /api/admin/firebase-status`: Check current cloud connection & sync status

---

## 5. Client-Side State Management & Resiliency

1. **Auto-Recovery in LocalStorage:**
   - Candidate responses and timer state are debounced to `localStorage` under `cbt_exam_state_${testId}_${studentId}`.
   - If an unexpected tab crash or power failure occurs, the test resumes seamlessly with the exact remaining time.
2. **Tab Visibility & Anti-Cheat Monitor:**
   - Listens to `document.addEventListener("visibilitychange")` and `window.addEventListener("blur")`.
   - Increments anti-cheat warning count and logs violations in submission metadata.
3. **Synchronous Fullscreen Lock:**
   - Uses the HTML5 Fullscreen API (`element.requestFullscreen()`).
   - Triggers warning overlays if fullscreen mode is exited during active testing.

---

## 6. Build, Deployment & Runtime

- **Production Build:** `npm run build` runs Vite build for static assets and creates the production distribution.
- **Server Entry:** `server.ts` handles API routes and serves the compiled SPA.
- **Port:** Configured for standard port `3000` (host `0.0.0.0`).
- **Dev Mode:** Uses `tsx server.ts` with Vite development middleware for instant HMR-free stable updates.
