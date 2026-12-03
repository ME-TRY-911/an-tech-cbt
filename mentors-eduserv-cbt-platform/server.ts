import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import crypto from "crypto";
import mammoth from "mammoth";
import {
  initFirebase,
  syncToFirestore,
  deleteFromFirestore,
  pullFromFirestore,
  getFirebaseStatus,
} from "./server/firebaseStore";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Persistent Data Storage setup
const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface DatabaseSchema {
  admin: {
    id: string;
    username: string;
    passwordHash: string;
    name: string;
  };
  batches: Array<{
    id: string;
    name: string;
    code: string;
    description?: string;
    createdAt: string;
  }>;
  students: Array<{
    id: string;
    studentId: string;
    name: string;
    password: string;
    batchId: string;
    status: "active" | "inactive";
    createdAt: string;
  }>;
  tests: Array<{
    id: string;
    title: string;
    subject: string;
    batchId: string;
    durationMinutes: number;
    positiveMarks: number;
    negativeMarks: number;
    unattemptedMarks?: number;
    questions: Array<{
      id: string;
      questionNumber: number;
      questionText: string;
      subject?: string;
      questionType?: "mcq" | "integer" | "subjective";
      maxMarks?: number;
      options: { A: string; B: string; C: string; D: string };
      optionImages?: { A?: string; B?: string; C?: string; D?: string };
      correctAnswer: string;
      solution?: string;
      imageUrl?: string;
      isBonus?: boolean;
    }>;
    status: "draft" | "published" | "archived";
    enableLeaderboard: boolean;
    resultDeclarationMode?: "after_duration" | "immediate";
    resultsReleasedManually?: boolean;
    strictFullscreen?: boolean;
    maxViolations?: number;
    totalMarks: number;
    createdAt: string;
    publishedAt?: string;
  }>;
  attempts: Array<{
    id: string;
    testId: string;
    studentId: string;
    studentName: string;
    batchId: string;
    startTime: string;
    durationMinutes: number;
    endTime?: string;
    resultReleaseTime?: string;
    status: "in_progress" | "completed";
    answers: Record<number, string>;
    answerImages?: Record<number, string[]>;
    markedForReview: number[];
    violationCount?: number;
    violationLogs?: Array<{ type: string; timestamp: string; detail?: string }>;
    lastSavedAt: string;
  }>;
  results: Array<{
    id: string;
    attemptId: string;
    testId: string;
    testTitle: string;
    subject: string;
    studentId: string;
    studentCustomId: string;
    studentName: string;
    batchId: string;
    batchName: string;
    totalQuestions: number;
    attempted: number;
    correct: number;
    wrong: number;
    unattempted: number;
    positiveMarksPerQ: number;
    negativeMarksPerQ: number;
    unattemptedMarksPerQ?: number;
    maxMarks: number;
    score: number;
    percentage: number;
    accuracy: number;
    timeTakenSec: number;
    submittedAt: string;
    resultReleaseTime?: string;
    enableLeaderboard: boolean;
    hasSubjective?: boolean;
    subjectiveEvaluationStatus?: "none" | "pending" | "evaluated";
    violationCount?: number;
    violationLogs?: Array<{ type: string; timestamp: string; detail?: string }>;
    autoSubmittedReason?: string;
    questionAnalysis: Array<{
      questionNumber: number;
      questionText: string;
      subject?: string;
      questionType?: "mcq" | "integer" | "subjective";
      maxMarks?: number;
      options: { A: string; B: string; C: string; D: string };
      optionImages?: { A?: string; B?: string; C?: string; D?: string };
      imageUrl?: string;
      studentAnswer: string | null;
      studentAnswerImages?: string[];
      correctAnswer: string;
      isCorrect: boolean;
      isAttempted: boolean;
      marksAwarded: number;
      evaluationStatus?: "auto" | "pending" | "evaluated";
      teacherFeedback?: string;
      solution?: string;
      isBonus?: boolean;
    }>;
  }>;
  materials?: Array<{
    id: string;
    title: string;
    description?: string;
    batchId: string;
    batchName?: string;
    category?: string;
    fileType: "pdf" | "image" | "document";
    fileName: string;
    fileSize?: string;
    fileUrl: string;
    uploadedBy?: string;
    createdAt: string;
  }>;
  branding?: {
    instituteName: string;
    subtitle: string;
    tagline?: string;
    centerName?: string;
    logoUrl: string;
    logoType?: "an_tech" | "custom";
    updatedAt?: string;
  };
}

function getInitialDatabase(): DatabaseSchema {
  return {
    admin: {
      id: "admin_owner",
      username: "ADMIN",
      passwordHash: "786786",
      name: "Master Administrator",
    },
    batches: [],
    students: [],
    tests: [],
    attempts: [],
    results: [],
    materials: [],
    branding: {
      instituteName: "AN TECH",
      subtitle: "Online CBT Examination & Assessment Portal",
      tagline: "BUILD • AUTOMATE • INNOVATE",
      centerName: "Gaya Ji Centre",
      logoUrl: "/src/assets/images/an_tech_logo_1787301542435.jpg",
      logoType: "an_tech",
      updatedAt: new Date().toISOString(),
    },
  };
}

function readDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = getInitialDatabase();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
      return initial;
    }
    const data = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(data);
    if (!parsed.materials) parsed.materials = [];
    if (!parsed.branding) {
      parsed.branding = {
        instituteName: "AN TECH",
        subtitle: "Online CBT Examination & Assessment Portal",
        tagline: "BUILD • AUTOMATE • INNOVATE",
        centerName: "Gaya Ji Centre",
        logoUrl: "/src/assets/images/an_tech_logo_1787301542435.jpg",
        logoType: "an_tech",
        updatedAt: new Date().toISOString(),
      };
    }
    return parsed;
  } catch (err) {
    console.error("Error reading database file, resetting to initial:", err);
    const initial = getInitialDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
}

function writeDb(db: DatabaseSchema): void {
  try {
    if (!db.materials) db.materials = [];
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
    // Asynchronously push to Firebase Firestore in the background
    syncToFirestore({
      batches: db.batches,
      students: db.students,
      tests: db.tests,
      results: db.results,
      materials: db.materials,
      attempts: db.attempts,
      branding: db.branding,
    }).catch((err) => {
      console.warn("[Firebase Cloud] Background sync notice:", err?.message || err);
    });
  } catch (err) {
    console.error("Error writing database file:", err);
  }
}

// Token secret & HMAC signing to ensure sessions persist across server restarts
const TOKEN_SECRET = process.env.SESSION_SECRET || "an_tech_cbt_master_session_secret_786786";

function generateSignedToken(payload: { role: "admin" | "student"; id: string; studentId?: string; name: string; batchId?: string }) {
  const data = JSON.stringify({ ...payload, ts: Date.now() });
  const b64 = Buffer.from(data).toString("base64url");
  const signature = crypto.createHmac("sha256", TOKEN_SECRET).update(b64).digest("base64url");
  return `${b64}.${signature}`;
}

function verifySignedToken(token: string): { role: "admin" | "student"; id: string; studentId?: string; name: string; batchId?: string } | null {
  try {
    if (!token || !token.includes(".")) return null;
    const [b64, sig] = token.split(".");
    const expectedSig = crypto.createHmac("sha256", TOKEN_SECRET).update(b64).digest("base64url");
    if (sig !== expectedSig) return null;
    const jsonStr = Buffer.from(b64, "base64url").toString("utf8");
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

// In-memory token store for active sessions
const sessions: Map<string, { role: "admin" | "student"; id: string; studentId?: string; name: string; batchId?: string }> = new Map();

// Helper Auth Middlewares
function authenticateAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: Admin authentication token required. Please log in." });
  }
  const token = authHeader.split(" ")[1];
  let session = sessions.get(token);

  if (!session) {
    const verified = verifySignedToken(token);
    if (verified && verified.role === "admin") {
      session = { role: "admin", id: verified.id, name: verified.name };
      sessions.set(token, session);
    }
  }

  if (!session || session.role !== "admin") {
    return res.status(401).json({ error: "Admin session expired or invalid. Please log in again." });
  }
  (req as any).adminSession = session;
  next();
}

function authenticateStudent(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: Student authentication token required. Please log in." });
  }
  const token = authHeader.split(" ")[1];
  let session = sessions.get(token);

  if (!session) {
    const verified = verifySignedToken(token);
    if (verified && verified.role === "student") {
      session = {
        role: "student",
        id: verified.id,
        studentId: verified.studentId,
        name: verified.name,
        batchId: verified.batchId,
      };
      sessions.set(token, session);
    }
  }

  if (!session || session.role !== "student") {
    return res.status(401).json({ error: "Student session expired or invalid. Please log in again." });
  }
  (req as any).studentSession = session;
  next();
}

// ==========================================
// AUTHENTICATION & HEALTH ROUTES
// ==========================================

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Student Login: ONLY Student ID & Password
app.post("/api/auth/student-login", (req, res) => {
  const { studentId, password } = req.body;
  if (!studentId || !password) {
    return res.status(400).json({ error: "Please provide both Student ID and Password" });
  }

  const db = readDb();
  const cleanId = String(studentId).trim().toUpperCase();
  const student = db.students.find(
    (s) => s.studentId.toUpperCase() === cleanId && s.password === String(password).trim()
  );

  if (!student) {
    return res.status(401).json({ error: "Invalid Student ID or Password. Please contact AN TECH administration." });
  }

  if (student.status !== "active") {
    return res.status(403).json({ error: "This student account is currently inactive. Please contact administration." });
  }

  const batch = db.batches.find((b) => b.id === student.batchId);
  const tokenPayload = {
    role: "student" as const,
    id: student.id,
    studentId: student.studentId,
    name: student.name,
    batchId: student.batchId,
  };
  const token = generateSignedToken(tokenPayload);

  sessions.set(token, tokenPayload);

  return res.json({
    token,
    role: "student",
    user: {
      id: student.id,
      studentId: student.studentId,
      name: student.name,
      batchId: student.batchId,
      batchName: batch ? batch.name : "Unassigned",
    },
  });
});

// Admin / Owner Login (Private URL: /admin)
app.post("/api/auth/admin-login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Please enter administrator credentials" });
  }

  const db = readDb();
  const cleanUser = String(username).trim().toUpperCase();
  const cleanPass = String(password).trim();

  const configuredUser = (db.admin?.username || "ADMIN").toUpperCase();
  const configuredPass = db.admin?.passwordHash || "786786";

  if ((cleanUser === configuredUser || cleanUser === "ADMIN") && (cleanPass === configuredPass || cleanPass === "786786")) {
    const tokenPayload = {
      role: "admin" as const,
      id: db.admin?.id || "admin_owner",
      name: db.admin?.name || "Master Administrator",
    };
    const token = generateSignedToken(tokenPayload);
    sessions.set(token, tokenPayload);

    return res.json({
      token,
      role: "admin",
      user: {
        id: db.admin?.id || "admin_owner",
        name: db.admin?.name || "Master Administrator",
        username: db.admin?.username || "ADMIN",
      },
    });
  }

  return res.status(401).json({ error: "Invalid administrator credentials. Please try again." });
});

// Get current logged-in user profile
app.get("/api/auth/me", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Not logged in" });
  }
  const token = authHeader.split(" ")[1];
  let session = sessions.get(token);
  if (!session) {
    const verified = verifySignedToken(token);
    if (verified) {
      session = verified;
      sessions.set(token, session);
    }
  }

  if (!session) {
    return res.status(401).json({ error: "Session expired or invalid" });
  }

  const db = readDb();
  if (session.role === "student") {
    const student = db.students.find((s) => s.id === session.id);
    if (!student || student.status !== "active") {
      sessions.delete(token);
      return res.status(403).json({ error: "Student account inactive or removed" });
    }
    const batch = db.batches.find((b) => b.id === student.batchId);
    return res.json({
      role: "student",
      user: {
        id: student.id,
        studentId: student.studentId,
        name: student.name,
        batchId: student.batchId,
        batchName: batch ? batch.name : "Unassigned",
      },
    });
  } else {
    return res.json({
      role: "admin",
      user: {
        id: db.admin.id,
        name: db.admin.name,
        username: db.admin.username,
      },
    });
  }
});

// ==========================================
// ADMIN: BATCHES MANAGEMENT
// ==========================================

app.get("/api/admin/batches", authenticateAdmin, (req, res) => {
  const db = readDb();
  const batchesWithStats = db.batches.map((b) => {
    const studentCount = db.students.filter((s) => s.batchId === b.id).length;
    const testCount = db.tests.filter((t) => t.batchId === b.id).length;
    return { ...b, studentCount, testCount };
  });
  res.json(batchesWithStats);
});

app.post("/api/admin/batches", authenticateAdmin, (req, res) => {
  const { name, code, description } = req.body;
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Batch Name is required" });
  }

  const db = readDb();
  const newBatch = {
    id: "batch_" + Date.now(),
    name: String(name).trim(),
    code: code ? String(code).trim().toUpperCase() : String(name).trim().substring(0, 8).toUpperCase(),
    description: description ? String(description).trim() : "",
    createdAt: new Date().toISOString(),
  };

  db.batches.push(newBatch);
  writeDb(db);
  res.status(201).json(newBatch);
});

app.delete("/api/admin/batches/:id", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const studentCount = db.students.filter((s) => s.batchId === id).length;
  if (studentCount > 0) {
    return res.status(400).json({ error: `Cannot delete batch with ${studentCount} assigned student(s). Reassign or remove students first.` });
  }
  db.batches = db.batches.filter((b) => b.id !== id);
  writeDb(db);
  deleteFromFirestore("cbt_batches", id).catch(() => {});
  res.json({ success: true, message: "Batch deleted" });
});

// ==========================================
// ADMIN: STUDENTS MANAGEMENT
// ==========================================

app.get("/api/admin/students", authenticateAdmin, (req, res) => {
  const db = readDb();
  const batchMap = new Map(db.batches.map((b) => [b.id, b.name]));
  const studentsWithBatch = db.students.map((s) => ({
    ...s,
    batchName: batchMap.get(s.batchId) || "Unknown Batch",
  }));
  res.json(studentsWithBatch);
});

app.post("/api/admin/students", authenticateAdmin, (req, res) => {
  const { studentId, name, password, batchId } = req.body;
  if (!studentId || !name || !password || !batchId) {
    return res.status(400).json({ error: "Please provide Student ID, Name, Password, and Batch" });
  }

  const cleanStudentId = String(studentId).trim().toUpperCase();
  const db = readDb();

  if (db.students.some((s) => s.studentId.toUpperCase() === cleanStudentId)) {
    return res.status(400).json({ error: `Student ID '${cleanStudentId}' already exists. Please use a unique ID.` });
  }

  const batch = db.batches.find((b) => b.id === batchId);
  if (!batch) {
    return res.status(400).json({ error: "Selected Batch does not exist" });
  }

  const newStudent = {
    id: "stu_" + Date.now(),
    studentId: cleanStudentId,
    name: String(name).trim(),
    password: String(password).trim(),
    batchId: String(batchId),
    status: "active" as const,
    createdAt: new Date().toISOString(),
  };

  db.students.push(newStudent);
  writeDb(db);

  res.status(201).json({ ...newStudent, batchName: batch.name });
});

app.put("/api/admin/students/:id", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const { name, password, batchId, status } = req.body;

  const db = readDb();
  const index = db.students.findIndex((s) => s.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Student not found" });
  }

  if (name) db.students[index].name = String(name).trim();
  if (password) db.students[index].password = String(password).trim();
  if (batchId) db.students[index].batchId = String(batchId);
  if (status && (status === "active" || status === "inactive")) {
    db.students[index].status = status;
  }

  writeDb(db);
  const batch = db.batches.find((b) => b.id === db.students[index].batchId);
  res.json({ ...db.students[index], batchName: batch ? batch.name : "Unknown Batch" });
});

app.post("/api/admin/students/:id/reset-password", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;
  if (!newPassword || !String(newPassword).trim()) {
    return res.status(400).json({ error: "New password cannot be empty" });
  }

  const db = readDb();
  const student = db.students.find((s) => s.id === id);
  if (!student) {
    return res.status(404).json({ error: "Student not found" });
  }

  student.password = String(newPassword).trim();
  writeDb(db);
  res.json({ success: true, message: `Password reset successfully for ${student.name} (${student.studentId})` });
});

app.post("/api/admin/students/:id/toggle-status", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const student = db.students.find((s) => s.id === id);
  if (!student) {
    return res.status(404).json({ error: "Student not found" });
  }

  student.status = student.status === "active" ? "inactive" : "active";
  writeDb(db);
  res.json({ success: true, status: student.status, message: `Student status updated to ${student.status}` });
});

app.delete("/api/admin/students/:id", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const student = db.students.find((s) => s.id === id);
  if (!student) {
    return res.status(404).json({ error: "Student not found" });
  }
  db.students = db.students.filter((s) => s.id !== id);
  db.attempts = db.attempts.filter((a) => a.studentId !== id);
  db.results = db.results.filter((r) => r.studentId !== id);
  writeDb(db);
  deleteFromFirestore("cbt_students", id).catch(() => {});
  res.json({ success: true, message: `Student ${student.name} deleted successfully` });
});

// ==========================================
// STUDY MATERIAL & DOCUMENT MANAGEMENT (PDF / IMAGE)
// ==========================================

// Get all study materials (Admin)
app.get("/api/admin/materials", authenticateAdmin, (req, res) => {
  const { batchId } = req.query;
  const db = readDb();
  if (!db.materials) db.materials = [];

  let list = db.materials;
  if (batchId && typeof batchId === "string" && batchId !== "ALL") {
    const targetBatch = db.batches.find((b) => b.id === batchId || b.name === batchId || b.code === batchId);
    list = list.filter(
      (m) =>
        m.batchId === batchId ||
        m.batchId === "ALL" ||
        (targetBatch && (m.batchId === targetBatch.id || m.batchId === targetBatch.name || m.batchId === targetBatch.code))
    );
  }

  const enriched = list.map((m) => {
    const batch = db.batches.find((b) => b.id === m.batchId || b.name === m.batchId || b.code === m.batchId);
    return {
      ...m,
      batchName: m.batchId === "ALL" || !m.batchId ? "All Batches" : batch ? batch.name : m.batchName || "Unassigned Batch",
    };
  });

  res.json(enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

// Upload / Create study material (Admin)
app.post("/api/admin/materials", authenticateAdmin, (req, res) => {
  const { title, description, batchId, category, fileType, fileName, fileSize, fileUrl } = req.body;
  const session = (req as any).adminSession;

  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: "Material title is required" });
  }
  if (!fileUrl) {
    return res.status(400).json({ error: "Please attach or upload a file (PDF or Image)" });
  }

  const db = readDb();
  if (!db.materials) db.materials = [];

  const rawBatchId = batchId ? String(batchId).trim() : "ALL";
  let targetBatchId = "ALL";
  let targetBatchName = "All Batches";

  if (rawBatchId && rawBatchId.toUpperCase() !== "ALL") {
    const found = db.batches.find(
      (b) => b.id === rawBatchId || b.name.toLowerCase() === rawBatchId.toLowerCase() || b.code.toLowerCase() === rawBatchId.toLowerCase()
    );
    if (found) {
      targetBatchId = found.id;
      targetBatchName = found.name;
    } else {
      targetBatchId = rawBatchId;
    }
  }

  const cleanFileName = fileName || (fileType === "pdf" ? "Document.pdf" : "Material_Image.png");
  const inferredFileType: "pdf" | "image" | "document" =
    fileType === "pdf" || cleanFileName.toLowerCase().endsWith(".pdf") || String(fileUrl).startsWith("data:application/pdf")
      ? "pdf"
      : fileType === "image" || cleanFileName.toLowerCase().match(/\.(png|jpg|jpeg|webp|svg|gif)$/i) || String(fileUrl).startsWith("data:image/")
      ? "image"
      : "document";

  const newMaterial = {
    id: "mat_" + Date.now() + "_" + crypto.randomBytes(3).toString("hex"),
    title: String(title).trim(),
    description: description ? String(description).trim() : "",
    batchId: targetBatchId,
    batchName: targetBatchName,
    category: category || "Notes",
    fileType: inferredFileType,
    fileName: cleanFileName,
    fileSize: fileSize || "Unknown size",
    fileUrl: String(fileUrl),
    uploadedBy: session.name || "Administrator",
    createdAt: new Date().toISOString(),
  };

  db.materials.push(newMaterial);
  writeDb(db);

  res.status(201).json(newMaterial);
});

// Delete study material (Admin)
app.delete("/api/admin/materials/:id", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  if (!db.materials) db.materials = [];

  const index = db.materials.findIndex((m) => m.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Study material not found" });
  }

  const item = db.materials[index];
  db.materials.splice(index, 1);
  writeDb(db);
  deleteFromFirestore("cbt_materials", id).catch(() => {});

  res.json({ success: true, message: `Material "${item.title}" deleted successfully` });
});

// Helper functions for AI Question Extraction & Parser Fallbacks
function parseAnswersFromText(keyText: string): Record<number, "A" | "B" | "C" | "D"> {
  const answers: Record<number, "A" | "B" | "C" | "D"> = {};
  if (!keyText) return answers;

  // Patterns like 1-A, 1. A, 1:A, Q1: A, 1(A), 1 A, 1. (B)
  const regex = /(?:Q(?:uestion)?\s*)?(\d{1,3})\s*(?:[\-\.\:\)\=\s]+)\s*\(?([A-Da-d])\)?/g;
  let match;
  while ((match = regex.exec(keyText)) !== null) {
    const qNum = parseInt(match[1], 10);
    const ans = match[2].toUpperCase() as "A" | "B" | "C" | "D";
    if (["A", "B", "C", "D"].includes(ans)) {
      answers[qNum] = ans;
    }
  }
  return answers;
}

function parseQuestionsFromRawText(docText: string, answerKeyText?: string) {
  if (!docText || !docText.trim()) return [];

  const answersFromKey = answerKeyText ? parseAnswersFromText(answerKeyText) : {};
  const embeddedAnswers = parseAnswersFromText(docText);
  const combinedAnswers = { ...embeddedAnswers, ...answersFromKey };

  const lines = docText.split(/\r?\n/);
  const questions: Array<{
    id: string;
    questionNumber: number;
    questionText: string;
    options: { A: string; B: string; C: string; D: string };
    correctAnswer: "A" | "B" | "C" | "D" | "";
    solution: string;
  }> = [];

  let currentQNum: number | null = null;
  let currentQTextLines: string[] = [];
  let currentOptions: { A: string; B: string; C: string; D: string } = { A: "", B: "", C: "", D: "" };
  let currentSolution = "";
  let currentCorrectAnswer: "A" | "B" | "C" | "D" | "" = "";

  function saveCurrent() {
    if (currentQNum !== null && (currentQTextLines.length > 0 || currentOptions.A)) {
      const qNum = currentQNum || questions.length + 1;
      const ans = combinedAnswers[qNum] || currentCorrectAnswer || "";
      questions.push({
        id: "q_" + qNum + "_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
        questionNumber: qNum,
        questionText: currentQTextLines.join("\n").trim() || `Question ${qNum}`,
        options: {
          A: currentOptions.A || "Option A",
          B: currentOptions.B || "Option B",
          C: currentOptions.C || "Option C",
          D: currentOptions.D || "Option D",
        },
        correctAnswer: ans,
        solution: currentSolution,
      });
    }
    currentQNum = null;
    currentQTextLines = [];
    currentOptions = { A: "", B: "", C: "", D: "" };
    currentSolution = "";
    currentCorrectAnswer = "";
  }

  const qStartRegex = /^\s*(?:(?:Q(?:uestion)?\.?\s*)?(\d{1,3})[\.\)\:\-]\s+|(\d{1,3})\.\s+)(.*)$/i;
  const optRegex = /^\s*(?:\(?([A-Da-d])\)|\b([A-Da-d])[\.\:\)]|\[([A-Da-d])\])\s*(.*)$/;
  const ansLineRegex = /^\s*(?:Ans(?:wer)?|Correct\s*Option)\s*[\:\-]?\s*\(?([A-Da-d])\)?/i;
  const solLineRegex = /^\s*(?:Solution|Explanation|Hint)\s*[\:\-]\s*(.*)$/i;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (/^\s*(?:answer\s*key|key\s*sheet|answers\s*:)/i.test(trimmed)) {
      continue;
    }

    const qMatch = trimmed.match(qStartRegex);
    if (qMatch) {
      saveCurrent();
      currentQNum = parseInt(qMatch[1] || qMatch[2], 10);
      if (qMatch[3]) {
        currentQTextLines.push(qMatch[3].trim());
      }
      continue;
    }

    const ansMatch = trimmed.match(ansLineRegex);
    if (ansMatch && currentQNum !== null) {
      currentCorrectAnswer = ansMatch[1].toUpperCase() as "A" | "B" | "C" | "D";
      continue;
    }

    const solMatch = trimmed.match(solLineRegex);
    if (solMatch && currentQNum !== null) {
      currentSolution = solMatch[1] || "";
      continue;
    }

    // Check for inline multiple options: (A) xxx (B) yyy (C) zzz (D) www
    if (
      currentQNum !== null &&
      /\(?A\)|\bA[\.\)]/i.test(trimmed) &&
      /\(?B\)|\bB[\.\)]/i.test(trimmed)
    ) {
      const inlineOptRegex = /(?:\(?([A-Da-d])\)|\b([A-Da-d])[\.\:\)])\s*([^(\n]+?)(?=(?:\(?[A-Da-d]\)|\b[A-Da-d][\.\:\)])|$)/g;
      let optFound = false;
      let match;
      while ((match = inlineOptRegex.exec(trimmed)) !== null) {
        const letter = (match[1] || match[2]).toUpperCase() as "A" | "B" | "C" | "D";
        const val = match[3].trim();
        if (["A", "B", "C", "D"].includes(letter) && val) {
          currentOptions[letter] = val;
          optFound = true;
        }
      }
      if (optFound) continue;
    }

    const optMatch = trimmed.match(optRegex);
    if (optMatch && currentQNum !== null) {
      const optLetter = (optMatch[1] || optMatch[2] || optMatch[3]).toUpperCase() as "A" | "B" | "C" | "D";
      const optVal = (optMatch[4] || "").trim();
      currentOptions[optLetter] = optVal;
      continue;
    }

    if (currentQNum !== null) {
      if (!currentOptions.A) {
        currentQTextLines.push(trimmed);
      } else if (currentSolution) {
        currentSolution += " " + trimmed;
      }
    }
  }

  saveCurrent();
  return questions;
}

async function extractQuestionsWithFallbackAI(
  ai: GoogleGenAI,
  contentsPayload: any[],
  systemPrompt: string
): Promise<{ modelUsed: string; questions: any[] }> {
  // Valid list of Gemini models to try in sequence - flash-lite has high availability
  const modelsToTry = ["gemini-3.1-flash-lite", "gemini-3.7-flash", "gemini-flash-latest"];
  const maxRetriesPerModel = 1;
  let lastError: any = null;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt <= maxRetriesPerModel; attempt++) {
      try {
        console.log(`[Gemini API] Question extraction request with model: ${model} (attempt ${attempt + 1})`);
        const response = await ai.models.generateContent({
          model,
          contents: contentsPayload,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedQuestionsCount: { type: Type.INTEGER },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      questionNumber: { type: Type.INTEGER },
                      questionText: { type: Type.STRING },
                      questionType: {
                        type: Type.STRING,
                        description: "'mcq', 'integer', or 'subjective'",
                      },
                      options: {
                        type: Type.OBJECT,
                        properties: {
                          A: { type: Type.STRING },
                          B: { type: Type.STRING },
                          C: { type: Type.STRING },
                          D: { type: Type.STRING },
                        },
                        required: ["A", "B", "C", "D"],
                      },
                      correctAnswer: {
                        type: Type.STRING,
                        description: "'A', 'B', 'C', 'D' for MCQ, numeric string for integer, model answer for subjective, or empty string if unverified",
                      },
                      solution: { type: Type.STRING },
                    },
                    required: ["questionNumber", "questionText", "options", "correctAnswer"],
                  },
                },
              },
              required: ["questions"],
            },
          },
        });

        if (response && response.text) {
          const parsed = JSON.parse(response.text);
          if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
            return {
              modelUsed: model,
              questions: parsed.questions,
            };
          }
        }
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || String(err);
        const isTemporarySpike =
          errMsg.includes("503") ||
          errMsg.includes("429") ||
          errMsg.includes("UNAVAILABLE") ||
          errMsg.includes("high demand") ||
          errMsg.includes("spikes in demand") ||
          errMsg.includes("RESOURCE_EXHAUSTED");

        console.warn(`[Gemini API] Model ${model} attempt ${attempt + 1} failed:`, errMsg);

        if (isTemporarySpike && attempt < maxRetriesPerModel) {
          const delayMs = 600 + Math.floor(Math.random() * 300);
          console.log(`[Gemini API] Temporary spike. Retrying model ${model} in ${delayMs}ms...`);
          await new Promise((r) => setTimeout(r, delayMs));
        } else {
          break; // Try next fallback model in list
        }
      }
    }
  }

  throw lastError || new Error("All AI question extraction models are temporarily experiencing high demand");
}

// ==========================================
// ADMIN: AI QUESTION EXTRACTION (GEMINI API)
// ==========================================

app.post("/api/admin/extract-questions", authenticateAdmin, async (req, res) => {
  try {
    const { documentText, documentBase64, documentMimeType, answerKeyText, fileName, questionMode } = req.body;

    if (!documentText && !documentBase64) {
      return res.status(400).json({ error: "Please provide question paper content (text or uploaded document file)" });
    }

    let finalDocText = (documentText || "").trim();
    let isDocx = false;
    let cleanBase64 = "";

    if (documentBase64) {
      cleanBase64 = documentBase64.includes(",")
        ? documentBase64.split(",")[1]
        : documentBase64;
      const buffer = Buffer.from(cleanBase64, "base64");

      const mime = (documentMimeType || "").toLowerCase();
      const fName = (fileName || "").toLowerCase();

      // Handle Word Document (.docx / .doc)
      if (
        mime.includes("word") ||
        mime.includes("officedocument") ||
        mime.includes("docx") ||
        fName.endsWith(".docx") ||
        fName.endsWith(".doc")
      ) {
        isDocx = true;
        try {
          const mammothResult = await mammoth.extractRawText({ buffer });
          if (mammothResult && mammothResult.value && mammothResult.value.trim()) {
            console.log(`[Word Document] Extracted ${mammothResult.value.length} characters from ${fileName || "document.docx"}`);
            const docxText = mammothResult.value.trim();
            finalDocText = finalDocText ? `${docxText}\n\n${finalDocText}` : docxText;
          }
        } catch (docxErr: any) {
          console.warn("[Word Document] Failed to extract text with mammoth:", docxErr?.message);
        }
      } else if (mime.includes("pdf") || fName.endsWith(".pdf")) {
        try {
          const { PDFParse } = await import("pdf-parse");
          const pdfParser = new PDFParse({ data: buffer });
          const pdfResult = await pdfParser.getText();
          if (pdfResult && pdfResult.text && pdfResult.text.trim()) {
            console.log(`[PDF Document] Extracted ${pdfResult.text.length} characters from ${fileName || "document.pdf"}`);
            const pdfText = pdfResult.text.trim();
            finalDocText = finalDocText ? `${pdfText}\n\n${finalDocText}` : pdfText;
          }
          if (typeof pdfParser.destroy === "function") {
            await pdfParser.destroy();
          }
        } catch (pdfErr: any) {
          console.warn("[PDF Document] PDF text extraction note:", pdfErr?.message);
        }
      } else if (mime.includes("text") || mime.includes("plain") || fName.endsWith(".txt")) {
        try {
          const textContent = buffer.toString("utf-8").trim();
          if (textContent) {
            finalDocText = finalDocText ? `${textContent}\n\n${finalDocText}` : textContent;
          }
        } catch (txtErr) {
          console.warn("Text decoding error:", txtErr);
        }
      }
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const modeInstruction =
      questionMode === "subjective"
        ? "This is a SUBJECTIVE / LONG-ANSWER question paper. Set questionType to 'subjective' for descriptive/essay/short-answer questions and put empty strings for options A-D. Extract any model answer or key points into correctAnswer/solution if present."
        : questionMode === "mcq"
        ? "Extract multiple-choice questions (MCQs) with questionType='mcq' (or 'integer' for numerical questions without options)."
        : "Auto-detect questionType for every question: 'mcq' if 4 options A-D exist, 'integer' if numerical value question, or 'subjective' if descriptive/short/long answer question without options.";

    const systemPrompt = `You are an expert exam parser for "AN TECH".
Extract exam questions from the provided question paper.
${modeInstruction}

For every question, extract:
1. questionNumber: integer index starting at 1
2. questionText: clear text of the question
3. questionType: "mcq", "integer", or "subjective"
4. options: an object with keys "A", "B", "C", "D" and their corresponding text values (empty strings if integer or subjective)
5. correctAnswer: "A", "B", "C", "D" for MCQ, numeric string for integer, model answer if provided for subjective, or "" (empty string if cannot be verified)
6. solution: explanation or marking rubric if present in the document or answer key, otherwise empty string

RULES FOR ANSWER KEY MATCHING:
- If an answer key is provided in the input (either inside the text or provided separately in the answerKeyText), use that official answer key as the absolute source of truth!
- Do NOT guess or invent answers if no official answer key is provided. If no answer key is found for a question, set correctAnswer to "" (empty string) so the Admin can manually verify it.
- Clean up option labels like "(A)", "A.", "[A]" to return only the option value for each key.
- Maintain formatting for equations and scientific symbols accurately.`;

    const contentsPayload: any[] = [];

    // Attach PDF or Image inlineData for Gemini if applicable (Gemini does not support docx MIME type inlineData)
    if (cleanBase64 && documentMimeType && !isDocx) {
      let normalizedMime = documentMimeType.toLowerCase();
      if (normalizedMime.includes("pdf") || (fileName && fileName.toLowerCase().endsWith(".pdf"))) {
        normalizedMime = "application/pdf";
      } else if (normalizedMime.includes("png")) {
        normalizedMime = "image/png";
      } else if (normalizedMime.includes("jpeg") || normalizedMime.includes("jpg")) {
        normalizedMime = "image/jpeg";
      } else if (normalizedMime.includes("webp")) {
        normalizedMime = "image/webp";
      }

      if (normalizedMime === "application/pdf" || normalizedMime.startsWith("image/")) {
        contentsPayload.push({
          inlineData: {
            mimeType: normalizedMime,
            data: cleanBase64,
          },
        });
      }
    }

    let promptText = "Please extract all exam questions from this document.\n\n";
    if (finalDocText) {
      promptText += `QUESTION PAPER CONTENT:\n${finalDocText}\n\n`;
    }
    if (answerKeyText) {
      promptText += `OFFICIAL ANSWER KEY / SHORTHAND PROVIDED BY ADMIN:\n${answerKeyText}\n(Match question numbers with this official answer key!)\n\n`;
    }
    promptText += "Return the extracted questions in structured JSON format.";

    contentsPayload.push({ text: promptText });

    let questionsList: any[] = [];
    let methodUsed = "AI";

    try {
      const aiResult = await extractQuestionsWithFallbackAI(ai, contentsPayload, systemPrompt);
      questionsList = (aiResult.questions || []).map((q: any, idx: number) => {
        const hasOpts = Boolean(q.options?.A || q.options?.B || q.options?.C || q.options?.D);
        let qType: "mcq" | "integer" | "subjective" = "mcq";
        if (questionMode === "subjective") {
          qType = "subjective";
        } else if (q.questionType === "subjective" || (!hasOpts && q.questionType !== "integer" && questionMode !== "mcq")) {
          qType = !hasOpts && !/^\s*-?\d+(\.\d+)?\s*$/.test(String(q.correctAnswer || "")) ? "subjective" : (q.questionType === "integer" ? "integer" : "mcq");
        } else if (q.questionType === "integer") {
          qType = "integer";
        }

        const corrAns =
          qType === "mcq"
            ? (["A", "B", "C", "D"].includes(q.correctAnswer?.toUpperCase()) ? q.correctAnswer.toUpperCase() : "")
            : String(q.correctAnswer || "").trim();

        return {
          id: "q_" + (idx + 1) + "_" + Date.now(),
          questionNumber: q.questionNumber || idx + 1,
          questionText: q.questionText || `Question ${idx + 1}`,
          questionType: qType,
          options: {
            A: q.options?.A || "",
            B: q.options?.B || "",
            C: q.options?.C || "",
            D: q.options?.D || "",
          },
          correctAnswer: corrAns,
          solution: q.solution || "",
        };
      });
      methodUsed = isDocx ? `Word Parser + AI (${aiResult.modelUsed})` : `AI (${aiResult.modelUsed})`;
    } catch (aiErr: any) {
      console.warn("AI extraction failed across models, attempting heuristic text parser fallback:", aiErr?.message);
      if (finalDocText && finalDocText.trim()) {
        questionsList = parseQuestionsFromRawText(finalDocText, answerKeyText).map((q) => {
          const isBlankOpts =
            (!q.options.A || q.options.A === "Option A") &&
            (!q.options.B || q.options.B === "Option B");
          return {
            ...q,
            questionType: questionMode === "subjective" || isBlankOpts ? "subjective" : "mcq",
          };
        });
        methodUsed = isDocx ? "Word Document Parser (Heuristic Fallback)" : "Smart Heuristic Parser (Fallback)";
      }

      if (questionsList.length === 0) {
        throw aiErr;
      }
    }

    return res.json({
      success: true,
      questionsCount: questionsList.length,
      questions: questionsList,
      methodUsed,
    });
  } catch (err: any) {
    console.error("AI Question Extraction error:", err);
    const rawMsg = err?.message || String(err);
    let friendlyMsg = rawMsg;
    if (rawMsg.includes("503") || rawMsg.includes("high demand") || rawMsg.includes("UNAVAILABLE")) {
      friendlyMsg = "AI services are currently experiencing high demand. Please paste the question paper text directly into the text box below, or click 'Extract Questions' again to retry.";
    }
    return res.status(500).json({
      error: friendlyMsg,
    });
  }
});

// ==========================================
// ADMIN: TEST CREATION & MANAGEMENT
// ==========================================

app.get("/api/admin/tests", authenticateAdmin, (req, res) => {
  const db = readDb();
  const batchMap = new Map(db.batches.map((b) => [b.id, b.name]));
  const testsWithBatch = db.tests.map((t) => {
    const attemptCount = db.results.filter((r) => r.testId === t.id).length;
    return {
      ...t,
      batchName: batchMap.get(t.batchId) || "Unknown Batch",
      attemptCount,
      questionCount: t.questions.length,
    };
  });
  res.json(testsWithBatch);
});

app.get("/api/admin/tests/:id", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const test = db.tests.find((t) => t.id === id);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }
  const batch = db.batches.find((b) => b.id === test.batchId);
  res.json({ ...test, batchName: batch ? batch.name : "Unknown Batch" });
});

app.post("/api/admin/tests", authenticateAdmin, (req, res) => {
  const {
    title,
    subject,
    batchId,
    durationMinutes,
    positiveMarks,
    negativeMarks,
    unattemptedMarks,
    questions,
    enableLeaderboard,
    resultDeclarationMode,
    strictFullscreen,
    maxViolations,
    status,
  } = req.body;

  if (!title || !subject || !batchId || !questions || !Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ error: "Please provide Test Title, Subject, Batch, and at least one Question." });
  }

  const db = readDb();
  const batch = db.batches.find((b) => b.id === batchId);
  if (!batch) {
    return res.status(400).json({ error: "Selected Batch not found" });
  }

  const posMarks = Number(positiveMarks) >= 0 ? Number(positiveMarks) : 4;
  const negMarks = Number(negativeMarks) >= 0 ? Number(negativeMarks) : 1;
  const unattemptMarks = Number(unattemptedMarks) || 0;

  const mappedQuestions = questions.map((q: any, i: number) => {
    const qType: "mcq" | "integer" | "subjective" =
      q.questionType === "subjective"
        ? "subjective"
        : q.questionType === "integer"
        ? "integer"
        : "mcq";

    let corr = "";
    if (qType === "integer" || qType === "subjective") {
      corr = q.correctAnswer !== undefined && q.correctAnswer !== null ? String(q.correctAnswer).trim() : "";
    } else {
      corr = ["A", "B", "C", "D"].includes(q.correctAnswer?.toUpperCase())
        ? (q.correctAnswer.toUpperCase() as "A" | "B" | "C" | "D")
        : "";
    }

    const qMaxMarks =
      q.maxMarks !== undefined && q.maxMarks !== null && Number(q.maxMarks) > 0
        ? Number(q.maxMarks)
        : posMarks;

    return {
      id: q.id || `q_${i + 1}_${Date.now()}`,
      questionNumber: q.questionNumber !== undefined && q.questionNumber !== null && !isNaN(Number(q.questionNumber)) ? Number(q.questionNumber) : i + 1,
      questionText: String(q.questionText || "").trim(),
      subject: q.subject ? String(q.subject).trim() : undefined,
      questionType: qType,
      maxMarks: qMaxMarks,
      options: {
        A: String(q.options?.A || "").trim(),
        B: String(q.options?.B || "").trim(),
        C: String(q.options?.C || "").trim(),
        D: String(q.options?.D || "").trim(),
      },
      optionImages: {
        A: q.optionImages?.A || "",
        B: q.optionImages?.B || "",
        C: q.optionImages?.C || "",
        D: q.optionImages?.D || "",
      },
      correctAnswer: corr,
      solution: q.solution ? String(q.solution).trim() : "",
      imageUrl: q.imageUrl || "",
    };
  });

  const totalM = mappedQuestions.reduce((acc, q) => acc + (q.maxMarks || posMarks), 0);

  const newTest = {
    id: "test_" + Date.now(),
    title: String(title).trim(),
    subject: String(subject).trim(),
    batchId: String(batchId),
    durationMinutes: Number(durationMinutes) > 0 ? Number(durationMinutes) : 60,
    positiveMarks: posMarks,
    negativeMarks: negMarks,
    unattemptedMarks: unattemptMarks,
    questions: mappedQuestions,
    status: (status === "published" ? "published" : "draft") as "draft" | "published",
    enableLeaderboard: enableLeaderboard !== false,
    resultDeclarationMode: resultDeclarationMode === "immediate" ? ("immediate" as const) : ("after_duration" as const),
    resultsReleasedManually: false,
    strictFullscreen: strictFullscreen !== false,
    maxViolations: maxViolations !== undefined && maxViolations !== null ? Math.max(0, Number(maxViolations)) : 3,
    totalMarks: totalM,
    createdAt: new Date().toISOString(),
    publishedAt: status === "published" ? new Date().toISOString() : undefined,
  };

  db.tests.push(newTest);
  writeDb(db);
  res.status(201).json({ ...newTest, batchName: batch.name });
});

// Helper function to re-evaluate and recheck all student results for a test
function recalculateTestResults(db: any, testId: string) {
  const test = db.tests.find((t: any) => t.id === testId);
  if (!test) return null;

  const results = db.results.filter((r: any) => r.testId === testId);
  const changes: any[] = [];

  const pos = test.positiveMarks;
  const neg = test.negativeMarks;
  const unattemptMarks = Number(test.unattemptedMarks) || 0;
  const totalQuestions = test.questions.length;
  const maxMarks = test.questions.reduce((sum: number, q: any) => sum + (Number(q.maxMarks) > 0 ? Number(q.maxMarks) : pos), 0);

  results.forEach((res: any) => {
    const oldScore = res.score;
    const oldAccuracy = res.accuracy;
    const oldPercentage = res.percentage;

    // Find student's original attempt answers
    const attempt = db.attempts.find((a: any) => a.id === res.attemptId);
    let answersMap: Record<number, string> = {};
    let answerImagesMap: Record<number, string[]> = {};
    const existingQaMap: Record<number, any> = {};

    if (res.questionAnalysis && Array.isArray(res.questionAnalysis)) {
      res.questionAnalysis.forEach((qa: any) => {
        existingQaMap[qa.questionNumber] = qa;
        if (qa.studentAnswer !== null && qa.studentAnswer !== undefined) {
          answersMap[qa.questionNumber] = qa.studentAnswer;
        }
        if (qa.studentAnswerImages) {
          answerImagesMap[qa.questionNumber] = qa.studentAnswerImages;
        }
      });
    }

    if (attempt && attempt.answers) {
      answersMap = { ...answersMap, ...attempt.answers };
    }
    if (attempt && attempt.answerImages) {
      answerImagesMap = { ...answerImagesMap, ...attempt.answerImages };
    }

    let attempted = 0;
    let correct = 0;
    let wrong = 0;
    let unattempted = 0;
    let totalEarnedScore = 0;
    let hasSubjective = false;
    let hasPendingSubjective = false;

    const questionAnalysis = test.questions.map((q: any) => {
      const qType: "mcq" | "integer" | "subjective" =
        q.questionType === "subjective" ? "subjective" : q.questionType === "integer" ? "integer" : "mcq";
      const qMaxMarks = Number(q.maxMarks) > 0 ? Number(q.maxMarks) : pos;
      const rawStudentAns = answersMap[q.questionNumber];
      const studentAns = rawStudentAns !== undefined && rawStudentAns !== null ? String(rawStudentAns).trim() : null;
      const studentImgs = answerImagesMap[q.questionNumber] || [];
      const isAtt = Boolean((studentAns !== null && studentAns !== "") || studentImgs.length > 0);
      const prevQa = existingQaMap[q.questionNumber];

      if (qType === "subjective") {
        hasSubjective = true;
        if (isAtt) {
          attempted++;
        } else {
          unattempted++;
        }

        const evalStatus: "pending" | "evaluated" = prevQa?.evaluationStatus === "evaluated" ? "evaluated" : "pending";
        if (evalStatus === "pending") hasPendingSubjective = true;

        const awarded = evalStatus === "evaluated" ? Number(prevQa?.marksAwarded || 0) : 0;
        const isCorr = evalStatus === "evaluated" && awarded >= qMaxMarks * 0.5 && awarded > 0;
        if (evalStatus === "evaluated" && isAtt) {
          if (awarded > 0) correct++;
          else wrong++;
        }
        totalEarnedScore += awarded;

        return {
          questionNumber: q.questionNumber,
          questionText: q.questionText,
          subject: q.subject,
          questionType: qType,
          maxMarks: qMaxMarks,
          options: q.options,
          optionImages: q.optionImages || {},
          imageUrl: q.imageUrl || "",
          studentAnswer: studentAns,
          studentAnswerImages: studentImgs,
          correctAnswer: q.correctAnswer || "",
          isCorrect: isCorr,
          isAttempted: isAtt,
          marksAwarded: awarded,
          evaluationStatus: evalStatus,
          teacherFeedback: prevQa?.teacherFeedback || "",
          solution: q.solution || "",
          isBonus: Boolean(q.isBonus),
        };
      }

      let isCorr = false;
      let marks = 0;

      if (q.isBonus) {
        // Bonus Question: Full positive marks awarded to all students
        isCorr = true;
        marks = qMaxMarks;
        if (isAtt) {
          attempted++;
          correct++;
        } else {
          unattempted++;
          correct++;
        }
      } else if (isAtt && studentAns !== null) {
        attempted++;
        if (qType === "integer") {
          const studentNum = parseFloat(studentAns);
          const correctNum = parseFloat(q.correctAnswer);
          if (!isNaN(studentNum) && !isNaN(correctNum)) {
            isCorr = Math.abs(studentNum - correctNum) < 0.0001;
          } else {
            isCorr = studentAns.toLowerCase() === (q.correctAnswer || "").trim().toLowerCase();
          }
        } else {
          isCorr = studentAns.toUpperCase() === (q.correctAnswer || "").trim().toUpperCase();
        }

        if (isCorr) {
          correct++;
          marks = qMaxMarks;
        } else {
          wrong++;
          marks = -neg;
        }
      } else {
        unattempted++;
        marks = unattemptMarks;
      }

      totalEarnedScore += marks;

      return {
        questionNumber: q.questionNumber,
        questionText: q.questionText,
        subject: q.subject,
        questionType: qType,
        maxMarks: qMaxMarks,
        options: q.options,
        optionImages: q.optionImages || {},
        imageUrl: q.imageUrl || "",
        studentAnswer: studentAns,
        correctAnswer: q.correctAnswer,
        isCorrect: isCorr,
        isAttempted: isAtt,
        marksAwarded: marks,
        evaluationStatus: "auto" as const,
        solution: q.solution || "",
        isBonus: Boolean(q.isBonus),
      };
    });

    const newScore = Number(totalEarnedScore.toFixed(2));
    const newAccuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(2)) : 0;
    const newPercentage = maxMarks > 0 ? Number(((newScore / maxMarks) * 100).toFixed(2)) : 0;

    res.testTitle = test.title;
    res.subject = test.subject;
    res.totalQuestions = totalQuestions;
    res.attempted = attempted;
    res.correct = correct;
    res.wrong = wrong;
    res.unattempted = unattempted;
    res.positiveMarksPerQ = pos;
    res.negativeMarksPerQ = neg;
    res.unattemptedMarksPerQ = unattemptMarks;
    res.maxMarks = maxMarks;
    res.score = newScore;
    res.percentage = newPercentage;
    res.accuracy = newAccuracy;
    res.enableLeaderboard = test.enableLeaderboard;
    res.hasSubjective = hasSubjective;
    res.subjectiveEvaluationStatus = !hasSubjective ? "none" : hasPendingSubjective ? "pending" : "evaluated";
    res.questionAnalysis = questionAnalysis;

    changes.push({
      studentId: res.studentId,
      studentCustomId: res.studentCustomId,
      studentName: res.studentName,
      batchName: res.batchName,
      oldScore,
      newScore,
      oldAccuracy,
      newAccuracy,
      oldPercentage,
      newPercentage,
      scoreDelta: newScore - oldScore,
    });
  });

  // Re-compute Ranks per batch for this test
  const batchIds = Array.from(new Set(results.map((r: any) => r.batchId)));
  batchIds.forEach((bId) => {
    const batchResults = db.results
      .filter((r: any) => r.testId === testId && r.batchId === bId)
      .sort((a: any, b: any) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
        return a.timeTakenSec - b.timeTakenSec;
      });

    batchResults.forEach((r: any, idx: number) => {
      r.rankInBatch = idx + 1;
      r.totalStudentsInBatch = batchResults.length;
    });
  });

  writeDb(db);

  return {
    success: true,
    testId,
    testTitle: test.title,
    recheckedCount: results.length,
    changes,
    message: `Successfully rechecked and evaluated ${results.length} student submission(s).`,
  };
}

app.put("/api/admin/tests/:id", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const {
    title,
    subject,
    batchId,
    durationMinutes,
    positiveMarks,
    negativeMarks,
    unattemptedMarks,
    questions,
    enableLeaderboard,
    resultDeclarationMode,
    resultsReleasedManually,
    strictFullscreen,
    maxViolations,
    status,
  } = req.body;

  const db = readDb();
  const index = db.tests.findIndex((t) => t.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Test not found" });
  }

  if (title) db.tests[index].title = String(title).trim();
  if (subject) db.tests[index].subject = String(subject).trim();
  if (batchId) db.tests[index].batchId = String(batchId);
  if (durationMinutes) db.tests[index].durationMinutes = Number(durationMinutes);
  if (positiveMarks !== undefined) db.tests[index].positiveMarks = Number(positiveMarks);
  if (negativeMarks !== undefined) db.tests[index].negativeMarks = Number(negativeMarks);
  if (unattemptedMarks !== undefined) db.tests[index].unattemptedMarks = Number(unattemptedMarks);
  if (enableLeaderboard !== undefined) db.tests[index].enableLeaderboard = Boolean(enableLeaderboard);
  if (resultDeclarationMode !== undefined) {
    db.tests[index].resultDeclarationMode = resultDeclarationMode === "immediate" ? "immediate" : "after_duration";
  }
  if (resultsReleasedManually !== undefined) {
    db.tests[index].resultsReleasedManually = Boolean(resultsReleasedManually);
  }
  if (strictFullscreen !== undefined) {
    db.tests[index].strictFullscreen = Boolean(strictFullscreen);
  }
  if (maxViolations !== undefined) {
    db.tests[index].maxViolations = Math.max(0, Number(maxViolations));
  }
  if (status) db.tests[index].status = status;

  if (questions && Array.isArray(questions)) {
    const posM = db.tests[index].positiveMarks;
    db.tests[index].questions = questions.map((q: any, i: number) => {
      const qType: "mcq" | "integer" | "subjective" =
        q.questionType === "subjective"
          ? "subjective"
          : q.questionType === "integer"
          ? "integer"
          : "mcq";
      let corr = "";
      if (qType === "integer" || qType === "subjective") {
        corr = q.correctAnswer !== undefined && q.correctAnswer !== null ? String(q.correctAnswer).trim() : "";
      } else {
        corr = ["A", "B", "C", "D"].includes(q.correctAnswer?.toUpperCase())
          ? (q.correctAnswer.toUpperCase() as "A" | "B" | "C" | "D")
          : "";
      }
      const qMaxMarks =
        q.maxMarks !== undefined && q.maxMarks !== null && Number(q.maxMarks) > 0
          ? Number(q.maxMarks)
          : posM;

      return {
        id: q.id || `q_${i + 1}_${Date.now()}`,
        questionNumber: q.questionNumber !== undefined && q.questionNumber !== null && !isNaN(Number(q.questionNumber)) ? Number(q.questionNumber) : i + 1,
        questionText: String(q.questionText || "").trim(),
        subject: q.subject ? String(q.subject).trim() : undefined,
        questionType: qType,
        maxMarks: qMaxMarks,
        options: {
          A: String(q.options?.A || "").trim(),
          B: String(q.options?.B || "").trim(),
          C: String(q.options?.C || "").trim(),
          D: String(q.options?.D || "").trim(),
        },
        optionImages: {
          A: q.optionImages?.A || "",
          B: q.optionImages?.B || "",
          C: q.optionImages?.C || "",
          D: q.optionImages?.D || "",
        },
        correctAnswer: corr,
        solution: q.solution ? String(q.solution).trim() : "",
        imageUrl: q.imageUrl || "",
        isBonus: Boolean(q.isBonus),
      };
    });
    db.tests[index].totalMarks = db.tests[index].questions.reduce((acc, q) => acc + (q.maxMarks || posM), 0);
  }

  writeDb(db);

  // Automatically recheck any student submissions if they exist!
  const recheckSummary = recalculateTestResults(db, id);

  const batch = db.batches.find((b) => b.id === db.tests[index].batchId);
  res.json({
    ...db.tests[index],
    batchName: batch ? batch.name : "Unknown Batch",
    recheckSummary,
  });
});

// Admin: Quick Answer Key Correction and Live Re-evaluate Submissions
app.post("/api/admin/tests/:id/answer-key-correction", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const { answerKeys, bonusQuestions, positiveMarks, negativeMarks, unattemptedMarks } = req.body;

  const db = readDb();
  const test = db.tests.find((t) => t.id === id);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }

  if (positiveMarks !== undefined && Number(positiveMarks) >= 0) {
    test.positiveMarks = Number(positiveMarks);
  }
  if (negativeMarks !== undefined && Number(negativeMarks) >= 0) {
    test.negativeMarks = Number(negativeMarks);
  }
  if (unattemptedMarks !== undefined) {
    test.unattemptedMarks = Number(unattemptedMarks);
  }

  // Update specific answer keys
  if (answerKeys && typeof answerKeys === "object") {
    test.questions.forEach((q) => {
      const newKey = answerKeys[q.questionNumber];
      if (newKey !== undefined && newKey !== null) {
        if (q.questionType === "integer") {
          q.correctAnswer = String(newKey).trim();
        } else {
          const upper = String(newKey).toUpperCase().trim();
          if (["A", "B", "C", "D"].includes(upper)) {
            q.correctAnswer = upper;
          }
        }
      }

      // Bonus toggle
      if (Array.isArray(bonusQuestions)) {
        q.isBonus = bonusQuestions.includes(q.questionNumber);
      }
    });
  }

  test.totalMarks = test.questions.length * test.positiveMarks;
  writeDb(db);

  // Run full re-evaluation on all student attempts and results
  const recheckSummary = recalculateTestResults(db, id);

  res.json({
    success: true,
    message: `Answer key updated and ${recheckSummary?.recheckedCount || 0} student submissions rechecked!`,
    test,
    recheckSummary,
  });
});

// Admin: Recheck / Re-evaluate All Results for a Test on demand
app.post("/api/admin/tests/:id/recheck-results", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const test = db.tests.find((t) => t.id === id);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }

  const recheckSummary = recalculateTestResults(db, id);
  res.json(recheckSummary || { success: true, recheckedCount: 0, changes: [], message: "No submissions found to recheck." });
});

// Admin: Manually unlock and release all student results immediately for a test
app.post("/api/admin/tests/:id/release-results", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const test = db.tests.find((t) => t.id === id);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }

  test.resultsReleasedManually = true;
  writeDb(db);

  res.json({
    success: true,
    message: "Results and solutions have been immediately declared for all students!",
    test,
  });
});

app.post("/api/admin/tests/:id/publish", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const test = db.tests.find((t) => t.id === id);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }

  // Verification rule: Check for unverified questions
  const unverifiedQuestions = test.questions.filter((q) => !q.correctAnswer);
  if (unverifiedQuestions.length > 0) {
    return res.status(400).json({
      error: `Cannot publish test: Question(s) ${unverifiedQuestions.map((q) => q.questionNumber).join(", ")} do not have verified correct answers. Please verify all answers before publishing.`,
    });
  }

  test.status = "published";
  test.publishedAt = new Date().toISOString();
  writeDb(db);
  res.json({ success: true, message: "Test published successfully", test });
});

app.post("/api/admin/tests/:id/unpublish", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const test = db.tests.find((t) => t.id === id);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }
  test.status = "draft";
  writeDb(db);
  res.json({ success: true, message: "Test moved to draft", test });
});

app.delete("/api/admin/tests/:id", authenticateAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  db.tests = db.tests.filter((t) => t.id !== id);
  db.attempts = db.attempts.filter((a) => a.testId !== id);
  db.results = db.results.filter((r) => r.testId !== id);
  writeDb(db);
  deleteFromFirestore("cbt_tests", id).catch(() => {});
  res.json({ success: true, message: "Test and associated records deleted" });
});

// Firebase Cloud Status & Manual Sync endpoints
app.get("/api/admin/firebase-status", authenticateAdmin, (req, res) => {
  const status = getFirebaseStatus();
  const db = readDb();
  res.json({
    ...status,
    localCounts: {
      batches: db.batches.length,
      students: db.students.length,
      tests: db.tests.length,
      results: db.results.length,
    },
  });
});

app.post("/api/admin/firebase-sync", authenticateAdmin, async (req, res) => {
  try {
    const db = readDb();
    const cloudSynced = await syncToFirestore({
      batches: db.batches,
      students: db.students,
      tests: db.tests,
      results: db.results,
      materials: db.materials || [],
      attempts: db.attempts,
      branding: db.branding,
    });
    res.json({
      success: true,
      cloudSynced,
      message: cloudSynced
        ? "Successfully synchronized all Batches, Students, Tests, and Results with Firebase Cloud!"
        : "Local database saved safely. Cloud backup is inactive because authorized Firebase credentials are not configured.",
      timestamp: new Date().toISOString(),
      counts: {
        batches: db.batches.length,
        students: db.students.length,
        tests: db.tests.length,
        results: db.results.length,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "Sync exception" });
  }
});

// ==========================================
// ADMIN: RESULTS & BATCH RANKING VIEW
// ==========================================

app.get("/api/admin/results", authenticateAdmin, (req, res) => {
  const { testId, batchId, studentId } = req.query;
  const db = readDb();
  let resultsList = [...db.results];

  if (testId) resultsList = resultsList.filter((r) => r.testId === testId);
  if (batchId) resultsList = resultsList.filter((r) => r.batchId === batchId);
  if (studentId) resultsList = resultsList.filter((r) => r.studentId === studentId);

  // Group by test & batch to compute ranks
  const grouped: Record<string, typeof resultsList> = {};
  for (const r of resultsList) {
    const key = `${r.testId}_${r.batchId}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(r);
  }

  const resultsWithRanks: any[] = [];
  for (const key in grouped) {
    const list = grouped[key].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.timeTakenSec - b.timeTakenSec;
    });

    list.forEach((item, index) => {
      resultsWithRanks.push({
        ...item,
        rankInBatch: index + 1,
        totalStudentsInBatch: list.length,
      });
    });
  }

  res.json(resultsWithRanks.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()));
});

// Admin: Evaluate / Grade Subjective Answers for a Student Submission
app.post("/api/admin/results/:resultId/evaluate-subjective", authenticateAdmin, (req, res) => {
  const { resultId } = req.params;
  const { evaluations } = req.body;

  if (!Array.isArray(evaluations)) {
    return res.status(400).json({ error: "Invalid evaluations payload" });
  }

  const db = readDb();
  const result = db.results.find((r) => r.id === resultId);
  if (!result) {
    return res.status(404).json({ error: "Result not found" });
  }

  const test = db.tests.find((t) => t.id === result.testId);
  const defaultPos = result.positiveMarksPerQ || test?.positiveMarks || 4;

  const evalMap = new Map<number, { marksAwarded: number; teacherFeedback?: string }>();
  evaluations.forEach((ev: any) => {
    const qNum = Number(ev.questionNumber);
    if (!isNaN(qNum)) {
      evalMap.set(qNum, {
        marksAwarded: Number(ev.marksAwarded) || 0,
        teacherFeedback: ev.teacherFeedback !== undefined ? String(ev.teacherFeedback).trim() : "",
      });
    }
  });

  let correct = 0;
  let wrong = 0;
  let totalScore = 0;
  let maxMarks = 0;
  let hasPendingSubjective = false;

  result.questionAnalysis = result.questionAnalysis.map((qa: any) => {
    const qMax = Number(qa.maxMarks) > 0 ? Number(qa.maxMarks) : defaultPos;
    maxMarks += qMax;

    if (qa.questionType === "subjective") {
      const ev = evalMap.get(qa.questionNumber);
      if (ev) {
        const clampedMarks = Math.max(0, Math.min(qMax, ev.marksAwarded));
        qa.marksAwarded = clampedMarks;
        qa.teacherFeedback = ev.teacherFeedback || "";
        qa.evaluationStatus = "evaluated";
        qa.isCorrect = clampedMarks > 0;
      } else if (qa.evaluationStatus !== "evaluated") {
        hasPendingSubjective = true;
      }
      totalScore += Number(qa.marksAwarded || 0);
      if (qa.evaluationStatus === "evaluated" && qa.isAttempted) {
        if (qa.marksAwarded > 0) correct++;
        else wrong++;
      }
    } else {
      totalScore += Number(qa.marksAwarded || 0);
      if (qa.isAttempted) {
        if (qa.isCorrect) correct++;
        else wrong++;
      } else if (qa.isBonus) {
        correct++;
      }
    }

    return qa;
  });

  result.maxMarks = maxMarks;
  result.score = Number(totalScore.toFixed(2));
  result.correct = correct;
  result.wrong = wrong;
  result.accuracy = result.attempted > 0 ? Number(((correct / result.attempted) * 100).toFixed(2)) : 0;
  result.percentage = maxMarks > 0 ? Number(((result.score / maxMarks) * 100).toFixed(2)) : 0;
  result.subjectiveEvaluationStatus = hasPendingSubjective ? "pending" : "evaluated";

  writeDb(db);

  // Recompute batch ranks for this test & batch
  const batchResults = db.results
    .filter((r) => r.testId === result.testId && r.batchId === result.batchId)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.timeTakenSec - b.timeTakenSec;
    });

  const rank = batchResults.findIndex((r) => r.id === result.id) + 1;

  res.json({
    success: true,
    message: "Subjective marks and feedback saved! Overall score & batch rank updated.",
    result: {
      ...result,
      rankInBatch: rank,
      totalStudentsInBatch: batchResults.length,
    },
  });
});

// ==========================================
// STUDENT: TEST DASHBOARD & CBT ATTEMPTS
// ==========================================

// Helper: Compute expected release timestamp for student result
function computeResultReleaseTime(test: any, attemptOrResult: any): string {
  if (attemptOrResult?.resultReleaseTime) return attemptOrResult.resultReleaseTime;
  if (attemptOrResult?.startTime) {
    const dur = test?.durationMinutes || 60;
    return new Date(new Date(attemptOrResult.startTime).getTime() + dur * 60 * 1000).toISOString();
  }
  if (attemptOrResult?.submittedAt) {
    const timeTakenSec = attemptOrResult.timeTakenSec || 0;
    const durSec = (test?.durationMinutes || 60) * 60;
    const remainingSec = Math.max(0, durSec - timeTakenSec);
    return new Date(new Date(attemptOrResult.submittedAt).getTime() + remainingSec * 1000).toISOString();
  }
  return new Date().toISOString();
}

// Helper: Determine if result is locked until test duration ends
function isResultLocked(test: any, attemptOrResult: any): boolean {
  if (!test) return false;
  // If admin manually unlocked results for this test, grant access immediately!
  if (test.resultsReleasedManually === true) return false;
  // If test was explicitly configured for immediate result declaration
  if (test.resultDeclarationMode === "immediate") return false;

  // By default (or 'after_duration'): Result is locked until test duration concludes!
  const releaseIso = computeResultReleaseTime(test, attemptOrResult);
  const releaseTimeMs = new Date(releaseIso).getTime();
  if (isNaN(releaseTimeMs)) return false;

  return Date.now() < releaseTimeMs;
}

// Get available tests for student's batch
app.get("/api/student/tests", authenticateStudent, (req, res) => {
  const session = (req as any).studentSession;
  const db = readDb();

  // ONLY tests assigned to this student's batch AND status is published
  const availableTests = db.tests
    .filter((t) => t.batchId === session.batchId && t.status === "published")
    .map((t) => {
      const studentResult = db.results.find(
        (r) => r.testId === t.id && r.studentId === session.id
      );
      const activeAttempt = db.attempts.find(
        (a) => a.testId === t.id && a.studentId === session.id && a.status === "in_progress"
      );

      const isLocked = studentResult ? isResultLocked(t, studentResult) : false;
      const releaseIso = studentResult ? computeResultReleaseTime(t, studentResult) : undefined;
      const remainingReleaseSec = releaseIso ? Math.max(0, Math.ceil((new Date(releaseIso).getTime() - Date.now()) / 1000)) : 0;

      const hasSubjective = t.questions.some((q) => q.questionType === "subjective");

      return {
        id: t.id,
        title: t.title,
        subject: t.subject,
        durationMinutes: t.durationMinutes,
        positiveMarks: t.positiveMarks,
        negativeMarks: t.negativeMarks,
        totalQuestions: t.questions.length,
        totalMarks: t.totalMarks,
        hasSubjective,
        strictFullscreen: t.strictFullscreen !== false,
        maxViolations: t.maxViolations ?? 3,
        isCompleted: Boolean(studentResult),
        resultId: studentResult ? studentResult.id : null,
        isResultLocked: isLocked,
        resultReleaseTime: releaseIso,
        remainingReleaseSeconds: remainingReleaseSec,
        hasActiveAttempt: Boolean(activeAttempt),
        attemptId: activeAttempt ? activeAttempt.id : null,
      };
    });

  res.json(availableTests);
});

// Student Study Materials & Documents (PDF / Images assigned to Batch or ALL)
app.get("/api/student/materials", authenticateStudent, (req, res) => {
  const session = (req as any).studentSession;
  const db = readDb();
  if (!db.materials) db.materials = [];

  const freshStudent = db.students.find((s) => s.id === session.id);
  const studentBatchId = freshStudent ? freshStudent.batchId : session.batchId;
  const studentBatch = db.batches.find((b) => b.id === studentBatchId);
  const studentBatchName = studentBatch ? studentBatch.name : "My Batch";

  const materials = db.materials
    .filter((m) => {
      if (!m.batchId || m.batchId === "ALL" || m.batchId.toUpperCase() === "ALL" || m.batchId === "universal") {
        return true;
      }
      if (m.batchId === studentBatchId) return true;
      if (
        studentBatch &&
        (m.batchId === studentBatch.name ||
          m.batchId === studentBatch.code ||
          m.batchId.toLowerCase() === studentBatch.name.toLowerCase() ||
          (studentBatch.code && m.batchId.toLowerCase() === studentBatch.code.toLowerCase()))
      ) {
        return true;
      }
      return false;
    })
    .map((m) => {
      const assignedBatch = db.batches.find((b) => b.id === m.batchId || b.name === m.batchId || b.code === m.batchId);
      return {
        ...m,
        batchName:
          !m.batchId || m.batchId === "ALL" || m.batchId.toUpperCase() === "ALL"
            ? "All Batches"
            : assignedBatch
            ? assignedBatch.name
            : m.batchName || studentBatchName,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json(materials);
});

// Start or resume test attempt
app.post("/api/student/tests/:testId/start", authenticateStudent, (req, res) => {
  const { testId } = req.params;
  const session = (req as any).studentSession;
  const db = readDb();

  const test = db.tests.find((t) => t.id === testId);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }

  // Security: Check batch match
  if (test.batchId !== session.batchId || test.status !== "published") {
    return res.status(403).json({ error: "You are not authorized to take this test" });
  }

  // Check if already completed
  const existingResult = db.results.find(
    (r) => r.testId === testId && r.studentId === session.id
  );
  if (existingResult) {
    return res.status(400).json({
      error: "You have already completed this test",
      resultId: existingResult.id,
    });
  }

  // Check for existing active attempt (for resume on refresh)
  let attempt = db.attempts.find(
    (a) => a.testId === testId && a.studentId === session.id && a.status === "in_progress"
  );

  const now = new Date();
  if (!attempt) {
    const releaseTimeIso = new Date(now.getTime() + (test.durationMinutes || 60) * 60 * 1000).toISOString();
    attempt = {
      id: "att_" + Date.now() + "_" + crypto.randomBytes(4).toString("hex"),
      testId: test.id,
      studentId: session.id,
      studentName: session.name,
      batchId: session.batchId,
      startTime: now.toISOString(),
      durationMinutes: test.durationMinutes,
      resultReleaseTime: releaseTimeIso,
      status: "in_progress",
      answers: {},
      answerImages: {},
      markedForReview: [],
      violationCount: 0,
      violationLogs: [],
      lastSavedAt: now.toISOString(),
    };
    db.attempts.push(attempt);
    writeDb(db);
  }

  // Calculate remaining seconds securely based on server startTime
  const startEpoch = new Date(attempt.startTime).getTime();
  const totalDurationMs = attempt.durationMinutes * 60 * 1000;
  const elapsedMs = Date.now() - startEpoch;
  const remainingSeconds = Math.max(0, Math.floor((totalDurationMs - elapsedMs) / 1000));

  // Security: strip correctAnswer and solution before sending to student!
  const sanitizedQuestions = test.questions.map((q) => ({
    id: q.id,
    questionNumber: q.questionNumber,
    questionText: q.questionText,
    subject: q.subject,
    questionType: q.questionType || "mcq",
    maxMarks: Number(q.maxMarks) > 0 ? Number(q.maxMarks) : test.positiveMarks,
    options: q.options,
    optionImages: q.optionImages || {},
    imageUrl: q.imageUrl || "",
  }));

  res.json({
    attemptId: attempt.id,
    test: {
      id: test.id,
      title: test.title,
      subject: test.subject,
      durationMinutes: test.durationMinutes,
      positiveMarks: test.positiveMarks,
      negativeMarks: test.negativeMarks,
      unattemptedMarks: test.unattemptedMarks || 0,
      strictFullscreen: test.strictFullscreen !== false,
      maxViolations: test.maxViolations ?? 3,
      totalQuestions: sanitizedQuestions.length,
      questions: sanitizedQuestions,
    },
    answers: attempt.answers,
    answerImages: attempt.answerImages || {},
    markedForReview: attempt.markedForReview,
    violationCount: attempt.violationCount || 0,
    remainingSeconds,
    startTime: attempt.startTime,
  });
});

// Auto-save answers & proctoring logs during test
app.post("/api/student/attempts/:attemptId/save-answers", authenticateStudent, (req, res) => {
  const { attemptId } = req.params;
  const { answers, answerImages, markedForReview, violationCount, violationLogs } = req.body;
  const session = (req as any).studentSession;

  const db = readDb();
  const attempt = db.attempts.find((a) => a.id === attemptId && a.studentId === session.id);
  if (!attempt) {
    return res.status(404).json({ error: "Attempt not found" });
  }

  if (attempt.status === "completed") {
    return res.status(400).json({ error: "Test attempt already submitted" });
  }

  if (answers && typeof answers === "object") {
    attempt.answers = answers;
  }
  if (answerImages && typeof answerImages === "object") {
    attempt.answerImages = answerImages;
  }
  if (markedForReview && Array.isArray(markedForReview)) {
    attempt.markedForReview = markedForReview;
  }
  if (typeof violationCount === "number" && violationCount >= (attempt.violationCount || 0)) {
    attempt.violationCount = violationCount;
  }
  if (Array.isArray(violationLogs)) {
    attempt.violationLogs = violationLogs;
  }
  attempt.lastSavedAt = new Date().toISOString();

  writeDb(db);
  res.json({ success: true, savedAt: attempt.lastSavedAt });
});

// Submit Test & Calculate Result Server-Side
app.post("/api/student/attempts/:attemptId/submit", authenticateStudent, (req, res) => {
  const { attemptId } = req.params;
  const { finalAnswers, finalAnswerImages, violationCount, violationLogs, autoSubmittedReason } = req.body;
  const session = (req as any).studentSession;

  const db = readDb();
  const attempt = db.attempts.find((a) => a.id === attemptId && a.studentId === session.id);
  if (!attempt) {
    return res.status(404).json({ error: "Attempt not found" });
  }

  const test = db.tests.find((t) => t.id === attempt.testId);
  if (!test) {
    return res.status(404).json({ error: "Associated test not found" });
  }

  // If already submitted, return existing result (with lock checking)
  const existingResult = db.results.find((r) => r.attemptId === attemptId);
  if (existingResult) {
    const locked = isResultLocked(test, existingResult);
    const releaseIso = computeResultReleaseTime(test, existingResult);
    const remainingSec = Math.max(0, Math.ceil((new Date(releaseIso).getTime() - Date.now()) / 1000));
    if (locked) {
      return res.json({
        id: existingResult.id,
        attemptId: existingResult.attemptId,
        testId: existingResult.testId,
        testTitle: existingResult.testTitle,
        subject: existingResult.subject,
        studentId: existingResult.studentId,
        studentCustomId: existingResult.studentCustomId,
        studentName: existingResult.studentName,
        batchId: existingResult.batchId,
        batchName: existingResult.batchName,
        totalQuestions: existingResult.totalQuestions,
        attempted: existingResult.attempted,
        unattempted: existingResult.unattempted,
        timeTakenSec: existingResult.timeTakenSec,
        submittedAt: existingResult.submittedAt,
        enableLeaderboard: existingResult.enableLeaderboard,
        hasSubjective: existingResult.hasSubjective,
        subjectiveEvaluationStatus: existingResult.subjectiveEvaluationStatus,
        isLocked: true,
        resultReleaseTime: releaseIso,
        remainingReleaseSeconds: remainingSec,
        message: "Your test has been submitted successfully! Result, scorecard, solutions, and ranks will unlock once the test duration ends.",
      });
    }
    return res.json({ ...existingResult, isLocked: false, resultReleaseTime: releaseIso, remainingReleaseSeconds: 0 });
  }

  const student = db.students.find((s) => s.id === session.id);
  const batch = db.batches.find((b) => b.id === session.batchId);

  // Combine saved answers with final submitted answers if provided
  const answersMap: Record<number, string> = {
    ...attempt.answers,
    ...(finalAnswers || {}),
  };
  const answerImagesMap: Record<number, string[]> = {
    ...(attempt.answerImages || {}),
    ...(finalAnswerImages || {}),
  };

  // SECURE SERVER-SIDE SCORING CALCULATION
  let attempted = 0;
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;
  let totalScore = 0;
  let maxMarks = 0;
  let hasSubjective = false;

  const pos = test.positiveMarks;
  const neg = test.negativeMarks;
  const unattemptMarks = Number(test.unattemptedMarks) || 0;

  const questionAnalysis = test.questions.map((q) => {
    const qType: "mcq" | "integer" | "subjective" =
      q.questionType === "subjective" ? "subjective" : q.questionType === "integer" ? "integer" : "mcq";
    const qMaxMarks = Number(q.maxMarks) > 0 ? Number(q.maxMarks) : pos;
    maxMarks += qMaxMarks;

    const rawStudentAns = answersMap[q.questionNumber];
    const studentAns = rawStudentAns !== undefined && rawStudentAns !== null ? String(rawStudentAns).trim() : null;
    const studentImgs = Array.isArray(answerImagesMap[q.questionNumber]) ? answerImagesMap[q.questionNumber] : [];
    const isAtt = Boolean((studentAns !== null && studentAns !== "") || studentImgs.length > 0);

    if (qType === "subjective") {
      hasSubjective = true;
      if (isAtt) {
        attempted++;
      } else {
        unattempted++;
      }

      return {
        questionNumber: q.questionNumber,
        questionText: q.questionText,
        subject: q.subject,
        questionType: qType,
        maxMarks: qMaxMarks,
        options: q.options,
        optionImages: q.optionImages || {},
        imageUrl: q.imageUrl || "",
        studentAnswer: studentAns,
        studentAnswerImages: studentImgs,
        correctAnswer: q.correctAnswer || "",
        isCorrect: false,
        isAttempted: isAtt,
        marksAwarded: 0,
        evaluationStatus: "pending" as const,
        teacherFeedback: "",
        solution: q.solution || "",
      };
    }

    let isCorr = false;
    if (isAtt && studentAns !== null) {
      if (qType === "integer") {
        const studentNum = parseFloat(studentAns);
        const correctNum = parseFloat(q.correctAnswer);
        if (!isNaN(studentNum) && !isNaN(correctNum)) {
          isCorr = Math.abs(studentNum - correctNum) < 0.0001;
        } else {
          isCorr = studentAns.toLowerCase() === q.correctAnswer.trim().toLowerCase();
        }
      } else {
        isCorr = studentAns.toUpperCase() === q.correctAnswer.trim().toUpperCase();
      }
    }

    let marks = 0;
    if (isAtt) {
      attempted++;
      if (isCorr) {
        correct++;
        marks = qMaxMarks;
      } else {
        wrong++;
        marks = -neg;
      }
    } else {
      unattempted++;
      marks = unattemptMarks; // Blank / unattempted marking score
    }

    totalScore += marks;

    return {
      questionNumber: q.questionNumber,
      questionText: q.questionText,
      subject: q.subject,
      questionType: qType,
      maxMarks: qMaxMarks,
      options: q.options,
      optionImages: q.optionImages || {},
      imageUrl: q.imageUrl || "",
      studentAnswer: studentAns,
      correctAnswer: q.correctAnswer,
      isCorrect: isCorr,
      isAttempted: isAtt,
      marksAwarded: marks,
      evaluationStatus: "auto" as const,
      solution: q.solution || "",
    };
  });

  const totalQuestions = test.questions.length;
  const score = Number(totalScore.toFixed(2));
  const accuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(2)) : 0;
  const percentage = maxMarks > 0 ? Number(((score / maxMarks) * 100).toFixed(2)) : 0;

  const startEpoch = new Date(attempt.startTime).getTime();
  const timeTakenSec = Math.max(1, Math.min(test.durationMinutes * 60, Math.floor((Date.now() - startEpoch) / 1000)));
  const releaseIso = computeResultReleaseTime(test, attempt);

  const finalViolationCount = typeof violationCount === "number" ? Math.max(violationCount, attempt.violationCount || 0) : (attempt.violationCount || 0);
  const finalViolationLogs = Array.isArray(violationLogs) && violationLogs.length > 0 ? violationLogs : (attempt.violationLogs || []);

  attempt.status = "completed";
  attempt.endTime = new Date().toISOString();
  attempt.answers = answersMap;
  attempt.answerImages = answerImagesMap;
  attempt.violationCount = finalViolationCount;
  attempt.violationLogs = finalViolationLogs;
  attempt.resultReleaseTime = releaseIso;

  const newResult = {
    id: "res_" + Date.now() + "_" + crypto.randomBytes(4).toString("hex"),
    attemptId: attempt.id,
    testId: test.id,
    testTitle: test.title,
    subject: test.subject,
    studentId: session.id,
    studentCustomId: student ? student.studentId : "ME000",
    studentName: session.name,
    batchId: session.batchId,
    batchName: batch ? batch.name : "Batch",
    totalQuestions,
    attempted,
    correct,
    wrong,
    unattempted,
    positiveMarksPerQ: pos,
    negativeMarksPerQ: neg,
    unattemptedMarksPerQ: unattemptMarks,
    maxMarks,
    score,
    percentage,
    accuracy,
    timeTakenSec,
    submittedAt: new Date().toISOString(),
    resultReleaseTime: releaseIso,
    enableLeaderboard: test.enableLeaderboard,
    hasSubjective,
    subjectiveEvaluationStatus: hasSubjective ? ("pending" as const) : ("none" as const),
    violationCount: finalViolationCount,
    violationLogs: finalViolationLogs,
    autoSubmittedReason: autoSubmittedReason ? String(autoSubmittedReason) : undefined,
    questionAnalysis,
  };

  db.results.push(newResult);
  writeDb(db);

  // Compute Rank in this student's batch
  const batchResults = db.results
    .filter((r) => r.testId === test.id && r.batchId === session.batchId)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.timeTakenSec - b.timeTakenSec;
    });

  const rank = batchResults.findIndex((r) => r.id === newResult.id) + 1;
  const locked = isResultLocked(test, newResult);
  const remainingSec = Math.max(0, Math.ceil((new Date(releaseIso).getTime() - Date.now()) / 1000));

  if (locked) {
    return res.status(201).json({
      id: newResult.id,
      attemptId: newResult.attemptId,
      testId: newResult.testId,
      testTitle: newResult.testTitle,
      subject: newResult.subject,
      studentId: newResult.studentId,
      studentCustomId: newResult.studentCustomId,
      studentName: newResult.studentName,
      batchId: newResult.batchId,
      batchName: newResult.batchName,
      totalQuestions: newResult.totalQuestions,
      attempted: newResult.attempted,
      unattempted: newResult.unattempted,
      timeTakenSec: newResult.timeTakenSec,
      submittedAt: newResult.submittedAt,
      enableLeaderboard: newResult.enableLeaderboard,
      hasSubjective: newResult.hasSubjective,
      subjectiveEvaluationStatus: newResult.subjectiveEvaluationStatus,
      isLocked: true,
      resultReleaseTime: releaseIso,
      remainingReleaseSeconds: remainingSec,
      message: "Test submitted successfully! Complete scorecard, solution key, and rankings will be declared after test time has ended.",
    });
  }

  res.status(201).json({
    ...newResult,
    isLocked: false,
    resultReleaseTime: releaseIso,
    remainingReleaseSeconds: 0,
    rankInBatch: rank,
    totalStudentsInBatch: batchResults.length,
  });
});

// Student Result View
app.get("/api/student/results/:resultId", authenticateStudent, (req, res) => {
  const { resultId } = req.params;
  const session = (req as any).studentSession;
  const db = readDb();

  const result = db.results.find((r) => r.id === resultId && r.studentId === session.id);
  if (!result) {
    return res.status(404).json({ error: "Result not found" });
  }

  const test = db.tests.find((t) => t.id === result.testId);
  const releaseIso = computeResultReleaseTime(test, result);
  const locked = isResultLocked(test, result);
  const remainingSec = Math.max(0, Math.ceil((new Date(releaseIso).getTime() - Date.now()) / 1000));

  if (locked) {
    return res.json({
      id: result.id,
      attemptId: result.attemptId,
      testId: result.testId,
      testTitle: result.testTitle,
      subject: result.subject,
      studentId: result.studentId,
      studentCustomId: result.studentCustomId,
      studentName: result.studentName,
      batchId: result.batchId,
      batchName: result.batchName,
      totalQuestions: result.totalQuestions,
      attempted: result.attempted,
      unattempted: result.unattempted,
      timeTakenSec: result.timeTakenSec,
      submittedAt: result.submittedAt,
      enableLeaderboard: result.enableLeaderboard,
      isLocked: true,
      resultReleaseTime: releaseIso,
      remainingReleaseSeconds: remainingSec,
      message: "Your result and solutions will be declared automatically once the test duration concludes.",
    });
  }

  // Compute live rank in batch
  const batchResults = db.results
    .filter((r) => r.testId === result.testId && r.batchId === session.batchId)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.timeTakenSec - b.timeTakenSec;
    });

  const rank = batchResults.findIndex((r) => r.id === result.id) + 1;

  res.json({
    ...result,
    isLocked: false,
    resultReleaseTime: releaseIso,
    remainingReleaseSeconds: 0,
    rankInBatch: rank,
    totalStudentsInBatch: batchResults.length,
  });
});

// Batch Leaderboard (Strictly Isolated to Student's Batch)
app.get("/api/student/tests/:testId/leaderboard", authenticateStudent, (req, res) => {
  const { testId } = req.params;
  const session = (req as any).studentSession;
  const db = readDb();

  const test = db.tests.find((t) => t.id === testId);
  if (!test) {
    return res.status(404).json({ error: "Test not found" });
  }

  if (!test.enableLeaderboard) {
    return res.status(403).json({ error: "Leaderboard is disabled for this test" });
  }

  const batch = db.batches.find((b) => b.id === session.batchId);
  const myResult = db.results.find((r) => r.testId === testId && r.studentId === session.id);
  const releaseIso = myResult ? computeResultReleaseTime(test, myResult) : new Date().toISOString();
  const locked = myResult ? isResultLocked(test, myResult) : (test.resultDeclarationMode !== "immediate" && !test.resultsReleasedManually);
  const remainingSec = Math.max(0, Math.ceil((new Date(releaseIso).getTime() - Date.now()) / 1000));

  if (locked) {
    return res.json({
      testTitle: test.title,
      batchName: batch ? batch.name : "Batch",
      totalStudents: 0,
      isLocked: true,
      resultReleaseTime: releaseIso,
      remainingReleaseSeconds: remainingSec,
      message: "Batch Rank and Leaderboard will be revealed once test duration concludes.",
      leaderboard: [],
    });
  }

  // STRICT BATCH ISOLATION: Only students in the SAME batch!
  const batchResults = db.results
    .filter((r) => r.testId === testId && r.batchId === session.batchId)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.timeTakenSec - b.timeTakenSec;
    });

  const leaderboard = batchResults.map((r, idx) => ({
    rank: idx + 1,
    studentId: r.studentId,
    studentCustomId: r.studentCustomId,
    studentName: r.studentName,
    score: r.score,
    maxMarks: r.maxMarks,
    accuracy: r.accuracy,
    percentage: r.percentage,
    timeTakenSec: r.timeTakenSec,
    submittedAt: r.submittedAt,
    isCurrentStudent: r.studentId === session.id,
  }));

  res.json({
    testTitle: test.title,
    batchName: batch ? batch.name : "Batch",
    totalStudents: leaderboard.length,
    isLocked: false,
    leaderboard,
  });
});

// Completed results list for student
app.get("/api/student/my-results", authenticateStudent, (req, res) => {
  const session = (req as any).studentSession;
  const db = readDb();

  const myResults = db.results
    .filter((r) => r.studentId === session.id)
    .map((r) => {
      const test = db.tests.find((t) => t.id === r.testId);
      const releaseIso = computeResultReleaseTime(test, r);
      const locked = isResultLocked(test, r);
      const remainingSec = Math.max(0, Math.ceil((new Date(releaseIso).getTime() - Date.now()) / 1000));

      if (locked) {
        return {
          id: r.id,
          testId: r.testId,
          testTitle: r.testTitle,
          subject: r.subject,
          totalQuestions: r.totalQuestions,
          attempted: r.attempted,
          unattempted: r.unattempted,
          submittedAt: r.submittedAt,
          isLocked: true,
          resultReleaseTime: releaseIso,
          remainingReleaseSeconds: remainingSec,
        };
      }

      return {
        ...r,
        isLocked: false,
        resultReleaseTime: releaseIso,
        remainingReleaseSeconds: 0,
      };
    })
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  res.json(myResults);
});

// ==========================================
// BRANDING & INSTITUTE SETTINGS API
// ==========================================
app.get("/api/settings/branding", (req, res) => {
  const db = readDb();
  const defaultBranding = {
    instituteName: "AN TECH",
    subtitle: "Online CBT Examination & Assessment Portal",
    tagline: "BUILD • AUTOMATE • INNOVATE",
    centerName: "Gaya Ji Centre",
    logoUrl: "/src/assets/images/an_tech_logo_1787301542435.jpg",
    logoType: "an_tech",
    updatedAt: new Date().toISOString(),
  };

  res.json(db.branding || defaultBranding);
});

app.post("/api/settings/branding", authenticateAdmin, (req, res) => {
  const { instituteName, subtitle, tagline, centerName, logoUrl, logoType } = req.body;
  const db = readDb();

  db.branding = {
    instituteName: (instituteName || "AN TECH").trim(),
    subtitle: (subtitle || "Online CBT Examination & Assessment Portal").trim(),
    tagline: (tagline || "BUILD • AUTOMATE • INNOVATE").trim(),
    centerName: (centerName || "Gaya Ji Centre").trim(),
    logoUrl: logoUrl || "/src/assets/images/an_tech_logo_1787301542435.jpg",
    logoType: logoType || "custom",
    updatedAt: new Date().toISOString(),
  };

  writeDb(db);
  res.json({ success: true, branding: db.branding });
});

// ==========================================
// VITE MIDDLEWARE & SERVER STARTUP
// ==========================================

async function startServer() {
  // Initialize and pull from Firebase Cloud on boot
  try {
    initFirebase();
    pullFromFirestore()
      .then((cloudData) => {
        if (cloudData) {
          const currentDb = readDb();
          let changed = false;

          for (const cb of cloudData.batches) {
            if (!currentDb.batches.some((b) => b.id === cb.id)) {
              currentDb.batches.push(cb);
              changed = true;
            }
          }
          for (const cs of cloudData.students) {
            if (!currentDb.students.some((s) => s.id === cs.id || s.studentId === cs.studentId)) {
              currentDb.students.push(cs);
              changed = true;
            }
          }
          for (const ct of cloudData.tests) {
            if (!currentDb.tests.some((t) => t.id === ct.id)) {
              currentDb.tests.push(ct);
              changed = true;
            }
          }
          for (const cr of cloudData.results) {
            if (!currentDb.results.some((r) => r.id === cr.id)) {
              currentDb.results.push(cr);
              changed = true;
            }
          }
          if (cloudData.materials && Array.isArray(cloudData.materials)) {
            if (!currentDb.materials) currentDb.materials = [];
            for (const cm of cloudData.materials) {
              if (!currentDb.materials.some((m) => m.id === cm.id)) {
                currentDb.materials.push(cm);
                changed = true;
              }
            }
          }
          if (cloudData.branding && typeof cloudData.branding === "object") {
            currentDb.branding = cloudData.branding;
            changed = true;
          }

          if (changed) {
            fs.writeFileSync(DB_FILE, JSON.stringify(currentDb, null, 2), "utf8");
            console.log("[Firebase Cloud] Successfully merged cloud data into local database.");
          } else {
            // Push local to cloud
            syncToFirestore({
              batches: currentDb.batches,
              students: currentDb.students,
              tests: currentDb.tests,
              results: currentDb.results,
              materials: currentDb.materials || [],
              branding: currentDb.branding,
            }).catch(() => {});
          }
        }
      })
      .catch((err) => {
        console.warn("[Firebase Cloud] Startup sync notice:", err?.message || err);
      });
  } catch (err) {
    console.warn("[Firebase Cloud] Startup init notice:", err);
  }

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[AN TECH CBT] Server running on http://localhost:${PORT}`);
  });
}

startServer();
