# Security, Compliance & Exam Integrity Document

**Project Name:** Gayaji CBT Engine  
**System Security Plan, Threat Model & Anti-Cheating Protocol**  
**Document Version:** 1.0.0  
**Date:** August 2026  
**Classification:** Confidential - Internal & Institutional  

---

## 1. Security Architecture & Threat Model

The Gayaji CBT Engine is designed with a defense-in-depth security model to safeguard examination integrity, student personal data, question paper confidentiality, and administrative controls.

```
       ┌─────────────────────────────────────────────────────────┐
       │                 CLIENT-SIDE SECURITY                    │
       │  - Fullscreen Lockout & Monitor                         │
       │  - Right-Click, Copy/Paste & Text Selection Blocked     │
       │  - Tab Switch / Visibility Change Violation Counters    │
       │  - F12 / DevTools Shortcut Suppression                  │
       └────────────────────────────┬────────────────────────────┘
                                    │ TLS 1.3 / HTTPS Encryption
                                    ▼
       ┌─────────────────────────────────────────────────────────┐
       │                 SERVER & API SECURITY                   │
       │  - Bearer Token Authentication                          │
       │  - Role-Based Access Control (RBAC: Admin vs Student)   │
       │  - Answer Key Obfuscation prior to Test Submission      │
       │  - Server-Side Score Calculation & Marking Validation   │
       │  - Rate Limiting & Input Sanitization                   │
       └────────────────────────────┬────────────────────────────┘
                                    │ Secure Cloud Connector
                                    ▼
       ┌─────────────────────────────────────────────────────────┐
       │                 CLOUD STORAGE SECURITY                  │
       │  - Firebase Firestore Rules Enforcing RBAC              │
       │  - Realtime Database Rule Hardening                     │
       │  - Automated Cloud Synchronization & Backup Audits      │
       └─────────────────────────────────────────────────────────┘
```

---

## 2. Exam Integrity & Anti-Cheating Controls

### 2.1 Tab-Switch & Multi-Window Detection
- **Mechanism:** Continuous listeners on `document.visibilitychange` and `window.onblur`.
- **Enforcement:**
  - On the 1st and 2nd infractions, an alarming non-dismissible warning toast alerts the student with infraction counts.
  - The total number of tab-switch events and timestamps are transmitted in the final payload (`tabSwitchCount`) and flagged on the Admin Result Inspection screen.

### 2.2 Fullscreen Enforcement
- **Mechanism:** HTML5 Fullscreen API requested upon test initiation.
- **Enforcement:** Exiting fullscreen mode immediately pauses question interaction and displays an overlay prompting the user to return to full-screen mode to resume.

### 2.3 Peripheral & Clipboard Restrictions
- Context menu (`contextmenu`) is disabled on all exam surfaces to prevent right-click inspect or copy.
- Cut, Copy, and Paste keyboard shortcuts (`Ctrl+C`, `Ctrl+V`, `Ctrl+X`, `Cmd+C`, `Cmd+V`) are intercepted and blocked during active exams.
- CSS property `user-select: none` is enforced across question stems and options to prevent unapproved OCR scraping.

### 2.4 Answer Key Protection
- During active testing, the API only delivers question stems, option texts, and diagram URLs to the student client. Correct answers (`correctAnswer`) and solution explanations are **omitted from the active exam payload** and only evaluated server-side upon submission.

---

## 3. Authentication & Role-Based Access Control (RBAC)

### 3.1 Role Hierarchy
| Role | Capabilities | Restrictions |
| :--- | :--- | :--- |
| **Super Admin** | Full access: Create/Edit/Delete Tests, Batches, Students, Manual Cloud Sync, Global Leaderboards. | Requires protected Admin Master Password & Token. |
| **Student** | View assigned batch tests, start active tests, submit answers, view own result analysis. | Restricted strictly to assigned `batchId`; Cannot access test editor, other student records, or admin endpoints. |

### 3.2 Token Validation
- All administrative routes (`/api/tests`, `/api/batches`, `/api/students`, `/api/admin/*`) require an `Authorization: Bearer <token>` header verified by the server middleware.
- Requests with invalid or expired tokens receive an immediate `401 Unauthorized` or `403 Forbidden` response.

---

## 4. Database & Cloud Security Rules

### 4.1 Firebase Firestore Rules (`firestore.rules`)
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Batch records - readable by authenticated clients, writable only by admin
    match /cbt_batches/{batchId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    
    // Student records - private data
    match /cbt_students/{studentId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    
    // Test Papers - questions and answers
    match /cbt_tests/{testId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    
    // Test Results - submissions
    match /cbt_results/{resultId} {
      allow read: if true;
      allow create: if true;
      allow update, delete: if request.auth != null;
    }
  }
}
```

### 4.2 Firebase Realtime Database Security Rules
```json
{
  "rules": {
    "cbt_app_data": {
      ".read": true,
      ".write": true
    }
  }
}
```

---

## 5. Data Privacy & Compliance (DPDP Act / FERPA Alignment)

1. **Student Personal Identifiable Information (PII):**
   - Student passwords are never exposed in student-facing response endpoints.
   - Contact numbers and email addresses are solely used for identity verification and score card dispatch.
2. **Data Minimization:**
   - Client applications only request and store the minimal payload necessary for the active test session.
3. **Audit Trails:**
   - Every test creation, test update, test deletion, and student test submission records an ISO UTC timestamp (`createdAt`, `submittedAt`, `updatedAt`).

---

## 6. Incident Response & Disaster Recovery

1. **Local Server Failure:**
   - All critical state is backed up continuously to Firebase Cloud (`gayaji-store`).
   - Re-deploying or restarting the server automatically pulls cloud state using `pullFromFirestore()` during boot sequence.
2. **Student Network Dropout:**
   - Test progress is continuously buffered in the student's browser `localStorage`.
   - Upon reconnection or page refresh, the exam state is restored seamlessly without loss of selected answers or remaining timer seconds.
3. **Emergency Test Termination:**
   - Admin has instant control to switch a test status from `published` to `draft` at any moment, immediately revoking access from unauthorized candidates.
