# Product Requirements Document (PRD)

**Project Name:** Gayaji CBT Engine (Computer-Based Test & Online Exam Assessment System)  
**Organization:** Mentors Eduserv Gaya  
**Document Version:** 1.0.0  
**Date:** August 2026  
**Status:** Approved & Implemented  
**Target Audience:** Engineering, Product, Academic Administrators, Educators, Operations  

---

## 1. Executive Summary & Vision

### 1.1 Problem Statement
Coaching institutes and competitive examination centers (JEE Main, JEE Advanced, NEET, Foundation) require reliable, secure, and standardized computer-based testing (CBT) environments that faithfully replicate the exact national testing interface (NTA / TCS iON CBT layout). Existing off-the-shelf platforms are either too generic, suffer from high latency, lack customized batch-level isolation, or require cumbersome question paper entry workflows.

### 1.2 Product Vision
The **Gayaji CBT Engine** delivers an institutional-grade, high-concurrency Computer-Based Test (CBT) and examination management platform. It equips educational institutions with:
1. **NTA-Standard Exam Delivery:** Exact color-coded question palette, section navigation, full-screen lockouts, anti-cheating tab-switch monitors, and auto-submission countdown timers.
2. **AI-Powered & Rapid Paper Authoring:** Instant digitization of complex multi-subject test papers with mathematical equations, chemical formulas, and diagrammatic figures.
3. **Comprehensive Administration & Live Analytics:** Real-time candidate monitoring, automated rank generation, batch-wise analytics, and seamless Cloud + Local persistent synchronization.

---

## 2. Target Personas & Stakeholders

| Persona | Role | Key Objectives & Pain Points |
| :--- | :--- | :--- |
| **Exam Administrator / Director** | Academic Management | Needs central oversight over all batches, tests, results, question accuracy, and secure cloud backups. |
| **Faculty / Subject Matter Expert** | Test Author & Teacher | Needs fast question authoring, OCR/AI ingestion of PDFs/Images, LaTeX formula preview, and granular marking schemes. |
| **Student / Candidate** | Test Taker | Expects zero lag, standard NTA UI, question status indicators (Answered, Marked for Review, Visited), and instant rank cards. |
| **Proctor / Invigilator** | Exam Center Staff | Monitors candidate attendance, active test attempts, tab-switch violations, and handles emergency submissions. |

---

## 3. Key Functional Modules & Features

### 3.1 Student Examination Experience (CBT Interface)
- **Standard TCS/NTA Color Palette:**
  - ⚪ **Silver/Grey:** Not Visited
  - 🔴 **Red:** Not Answered
  - 🟢 **Green:** Answered
  - 🟣 **Purple:** Marked for Review
  - 🟣🟢 **Purple with Green Circle:** Answered & Marked for Review (Evaluated in scoring)
- **Question Types Supported:**
  - Single Correct Multiple Choice (MCQ) with 4 options (A, B, C, D)
  - Numerical / Integer Type with precise floating-point / integer validation
  - Embedded image support for question stems and individual options
- **Exam Controls:**
  - *Save & Next*, *Save & Mark for Review*, *Clear Response*, *Mark for Review & Next*
  - Section / Subject switching tabs (Physics, Chemistry, Mathematics / Biology)
  - Question grid filter buttons for quick jump
  - Real-time synchronous countdown clock with visual threshold alerts
  - Full-screen enforcement and tab-switch penalty counters

### 3.2 Test Creation & Paper Management (Admin)
- **Full Test Paper Editing & Authoring:**
  - Modify test title, subject category, batch assignment, duration, and instructions.
  - Granular scoring rules: Positive marks (+4), Negative penalty (-1 or 0), Unattempted penalty (0 or -0.5).
  - Add, delete, reorder (Move Up/Down), re-number questions on the fly.
  - Image diagrams upload & preview for question stem and options A-D.
  - Draft vs. Published toggle for controlled student release.
- **AI-Assisted Paper Extractor:**
  - Upload scanned exam papers / text keys for automated question and option parsing.

### 3.3 Batch & Student Lifecycle Management
- Batch creation by class, course, or target examination (e.g., JEE 2027, NEET Repeater).
- Student registration with Roll Number / Student ID, Name, Contact, and Password.
- Single-click batch student listing, status activation, and credential reset.

### 3.4 Results, Analytics & Leaderboards
- Instant evaluation post submission based on the defined marking scheme.
- Overall score, percentage, subject-wise breakdown, and accuracy metrics.
- Comprehensive rank card, percentile calculation, and institute leaderboard.
- Detailed question-by-question review showing selected response vs. correct key with solution explanation.

### 3.5 Cloud Data Synchronization & Persistence
- Hybrid architecture with local database caching for offline durability.
- Firebase Realtime Database and Cloud Firestore integration (`gayaji-store`).
- One-click Admin Cloud Sync button and automatic submission sync.

---

## 4. User Journeys & Core Workflows

### 4.1 Student Test Taking Journey
```
[Student Login via ID & Password]
             ↓
[Dashboard: Available Published Tests]
             ↓
[Instructions & Hardware Check Modal]
             ↓
[Enter Fullscreen CBT Exam Environment]
             ↓
[Attempt Questions: Save & Next / Mark for Review]
             ↓
[Review Submission Summary / Time-Out Auto Submit]
             ↓
[Immediate Result Card, Rank & Question Solutions]
```

### 4.2 Admin Test Authoring & Edit Journey
```
[Admin Login: Secure Credentials]
             ↓
[Admin Console: Create / Edit Test Paper]
             ↓
[Configure Test Meta, Marking Scheme & Target Batch]
             ↓
[Add / Edit Questions, Diagrams, Keys & Solutions]
             ↓
[Preview & Validate Question Numbering]
             ↓
[Update & Publish to Firebase Cloud]
```

---

## 5. Non-Functional Requirements (NFR)

| Metric | Requirement |
| :--- | :--- |
| **Latency** | Question render time `< 50ms`; Option save response `< 100ms`. |
| **Availability** | 99.9% uptime during active examination windows. |
| **Concurrency** | Handles 1,000+ simultaneous candidates per cluster node without frame drops. |
| **Responsiveness** | Optimized for Desktop / Laptop monitors (1024x768 up to 4K) and Tablet browsers. |
| **Data Durability** | Zero candidate data loss; state preserved in `localStorage` + Memory + Cloud sync. |

---

## 6. Success Metrics & KPIs
1. **Zero Exam Disruptions:** 0% lost test submissions due to network dropouts or browser refreshes.
2. **Authoring Efficiency:** Sub-5-minute authoring/editing of a 30-question test paper.
3. **Scoring Accuracy:** 100% mathematical precision across multi-subject, negative-marking rules.
4. **Data Integrity:** Synchronized real-time records across Cloud Firestore & Realtime Database.
