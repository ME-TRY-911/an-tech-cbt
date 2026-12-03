import { AuthSession, Batch, Student, Test, TestResult, LeaderboardEntry, StudyMaterial, RecheckResultSummary, BrandingSettings, ViolationLog } from "../types";
import defaultLogoImg from "../assets/images/an_tech_logo_1787301542435.jpg";

const TOKEN_KEY = "antech_cbt_token";
const SESSION_KEY = "antech_cbt_session";
const BRANDING_KEY = "antech_cbt_branding";

export const DEFAULT_BRANDING: BrandingSettings = {
  instituteName: "AN TECH",
  subtitle: "Online CBT Examination & Assessment Portal",
  tagline: "BUILD • AUTOMATE • INNOVATE",
  centerName: "Gaya Ji Centre",
  logoUrl: defaultLogoImg,
  logoType: "an_tech",
};

export function getCachedBranding(): BrandingSettings {
  try {
    const raw = localStorage.getItem(BRANDING_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_BRANDING, ...parsed };
  } catch {
    return DEFAULT_BRANDING;
  }
}

export function saveCachedBranding(branding: BrandingSettings) {
  try {
    localStorage.setItem(BRANDING_KEY, JSON.stringify(branding));
  } catch {}
}

export function getSavedToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getSavedSession(): AuthSession | null {
  const data = localStorage.getItem(SESSION_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export const getSession = getSavedSession;

export function saveSession(session: AuthSession) {
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SESSION_KEY);
}

async function fetchWithAuth<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getSavedToken();
  const headers = new Headers(options.headers || {});
  
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `HTTP error ${response.status}`);
  }

  return data as T;
}

export const api = {
  // Auth
  studentLogin: (studentId: string, password: string): Promise<AuthSession> =>
    fetchWithAuth("/api/auth/student-login", {
      method: "POST",
      body: JSON.stringify({ studentId, password }),
    }),

  adminLogin: (username: string, password: string): Promise<AuthSession> =>
    fetchWithAuth("/api/auth/admin-login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  getMe: (): Promise<{ role: "student" | "admin"; user: any }> =>
    fetchWithAuth("/api/auth/me"),

  // Student APIs
  getStudentTests: (): Promise<any[]> =>
    fetchWithAuth("/api/student/tests"),

  startTest: (testId: string): Promise<{
    attemptId: string;
    test: any;
    answers: Record<number, string>;
    answerImages?: Record<number, string[]>;
    markedForReview: number[];
    violationCount?: number;
    remainingSeconds: number;
    startTime: string;
  }> =>
    fetchWithAuth(`/api/student/tests/${testId}/start`, { method: "POST" }),

  saveAnswers: (
    attemptId: string,
    answers: Record<number, string>,
    markedForReview: number[],
    extras?: {
      answerImages?: Record<number, string[]>;
      violationCount?: number;
      violationLogs?: ViolationLog[];
    }
  ) =>
    fetchWithAuth(`/api/student/attempts/${attemptId}/save-answers`, {
      method: "POST",
      body: JSON.stringify({
        answers,
        markedForReview,
        answerImages: extras?.answerImages,
        violationCount: extras?.violationCount,
        violationLogs: extras?.violationLogs,
      }),
    }),

  submitTest: (
    attemptId: string,
    finalAnswers: Record<number, string>,
    extras?: {
      finalAnswerImages?: Record<number, string[]>;
      violationCount?: number;
      violationLogs?: ViolationLog[];
      autoSubmittedReason?: string;
    }
  ): Promise<TestResult> =>
    fetchWithAuth(`/api/student/attempts/${attemptId}/submit`, {
      method: "POST",
      body: JSON.stringify({
        finalAnswers,
        finalAnswerImages: extras?.finalAnswerImages,
        violationCount: extras?.violationCount,
        violationLogs: extras?.violationLogs,
        autoSubmittedReason: extras?.autoSubmittedReason,
      }),
    }),

  getResult: (resultId: string): Promise<TestResult> =>
    fetchWithAuth(`/api/student/results/${resultId}`),

  getResultById: (resultId: string): Promise<TestResult> =>
    fetchWithAuth(`/api/student/results/${resultId}`),

  getLeaderboard: (testId: string): Promise<{
    testTitle: string;
    batchName: string;
    totalStudents: number;
    isLocked?: boolean;
    resultReleaseTime?: string;
    remainingReleaseSeconds?: number;
    message?: string;
    leaderboard: LeaderboardEntry[];
  }> =>
    fetchWithAuth(`/api/student/tests/${testId}/leaderboard`),

  getMyResults: (): Promise<any[]> =>
    fetchWithAuth("/api/student/my-results"),

  // Admin APIs
  getBatches: (): Promise<Batch[]> =>
    fetchWithAuth("/api/admin/batches"),

  createBatch: (batchData: { name: string; code?: string; description?: string }): Promise<Batch> =>
    fetchWithAuth("/api/admin/batches", {
      method: "POST",
      body: JSON.stringify(batchData),
    }),

  deleteBatch: (id: string): Promise<{ success: boolean; message: string }> =>
    fetchWithAuth(`/api/admin/batches/${id}`, { method: "DELETE" }),

  getStudents: (): Promise<Student[]> =>
    fetchWithAuth("/api/admin/students"),

  createStudent: (studentData: { studentId: string; name: string; password: string; batchId: string }): Promise<Student> =>
    fetchWithAuth("/api/admin/students", {
      method: "POST",
      body: JSON.stringify(studentData),
    }),

  updateStudent: (id: string, updates: Partial<Student>): Promise<Student> =>
    fetchWithAuth(`/api/admin/students/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),

  resetPassword: (id: string, newPassword: string): Promise<{ success: boolean; message: string }> =>
    fetchWithAuth(`/api/admin/students/${id}/reset-password`, {
      method: "POST",
      body: JSON.stringify({ newPassword }),
    }),

  toggleStudentStatus: (id: string): Promise<{ success: boolean; message: string; status: "active" | "inactive" }> =>
    fetchWithAuth(`/api/admin/students/${id}/toggle-status`, { method: "POST" }),

  deleteStudent: (id: string): Promise<{ success: boolean; message: string }> =>
    fetchWithAuth(`/api/admin/students/${id}`, { method: "DELETE" }),

  getAdminTests: (): Promise<Test[]> =>
    fetchWithAuth("/api/admin/tests"),

  createTest: (testData: any): Promise<Test> =>
    fetchWithAuth("/api/admin/tests", {
      method: "POST",
      body: JSON.stringify(testData),
    }),

  updateTest: (id: string, testData: any): Promise<Test> =>
    fetchWithAuth(`/api/admin/tests/${id}`, {
      method: "PUT",
      body: JSON.stringify(testData),
    }),

  publishTest: (id: string): Promise<{ success: boolean; message: string; test: Test }> =>
    fetchWithAuth(`/api/admin/tests/${id}/publish`, { method: "POST" }),

  unpublishTest: (id: string): Promise<{ success: boolean; message: string; test: Test }> =>
    fetchWithAuth(`/api/admin/tests/${id}/unpublish`, { method: "POST" }),

  deleteTest: (id: string): Promise<{ success: boolean; message: string }> =>
    fetchWithAuth(`/api/admin/tests/${id}`, { method: "DELETE" }),

  correctAnswerKeyAndRecheck: (
    id: string,
    payload: {
      answerKeys?: Record<number, string>;
      bonusQuestions?: number[];
      positiveMarks?: number;
      negativeMarks?: number;
      unattemptedMarks?: number;
    }
  ): Promise<{ success: boolean; message: string; test: Test; recheckSummary: RecheckResultSummary }> =>
    fetchWithAuth(`/api/admin/tests/${id}/answer-key-correction`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  recheckTestResults: (id: string): Promise<RecheckResultSummary> =>
    fetchWithAuth(`/api/admin/tests/${id}/recheck-results`, {
      method: "POST",
    }),

  releaseTestResultsEarly: (id: string): Promise<{ success: boolean; message: string; test: Test }> =>
    fetchWithAuth(`/api/admin/tests/${id}/release-results`, {
      method: "POST",
    }),

  extractQuestionsAI: (payload: {
    documentText?: string;
    documentBase64?: string;
    documentMimeType?: string;
    answerKeyText?: string;
    fileName?: string;
    questionMode?: "auto" | "mcq" | "subjective";
  }): Promise<{ success: boolean; questionsCount: number; questions: any[]; methodUsed?: string }> =>
    fetchWithAuth("/api/admin/extract-questions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAdminResults: (params?: { testId?: string; batchId?: string; studentId?: string }): Promise<any[]> => {
    const query = new URLSearchParams();
    if (params?.testId) query.set("testId", params.testId);
    if (params?.batchId) query.set("batchId", params.batchId);
    if (params?.studentId) query.set("studentId", params.studentId);
    return fetchWithAuth(`/api/admin/results?${query.toString()}`);
  },

  evaluateSubjectiveResult: (
    resultId: string,
    evaluations: Array<{
      questionNumber: number;
      marksAwarded: number;
      teacherFeedback?: string;
    }>
  ): Promise<{ success: boolean; message: string; result: TestResult }> =>
    fetchWithAuth(`/api/admin/results/${resultId}/evaluate-subjective`, {
      method: "POST",
      body: JSON.stringify({ evaluations }),
    }),

  getFirebaseStatus: (): Promise<{
    projectId: string;
    status: "idle" | "syncing" | "connected" | "error";
    lastSyncTime: string | null;
    lastError: string | null;
    isConnected: boolean;
    cloudConfigured?: boolean;
    localCounts?: {
      batches: number;
      students: number;
      tests: number;
      results: number;
    };
  }> => fetchWithAuth("/api/admin/firebase-status"),

  syncFirebase: (): Promise<{
    success: boolean;
    cloudSynced?: boolean;
    message: string;
    timestamp: string;
    counts: { batches: number; students: number; tests: number; results: number };
  }> =>
    fetchWithAuth("/api/admin/firebase-sync", {
      method: "POST",
    }),

  // Study Materials & Documents (PDF / Images)
  getAdminMaterials: (batchId?: string): Promise<StudyMaterial[]> => {
    const query = batchId && batchId !== "ALL" ? `?batchId=${encodeURIComponent(batchId)}` : "";
    return fetchWithAuth(`/api/admin/materials${query}`);
  },

  createMaterial: (payload: {
    title: string;
    description?: string;
    batchId: string;
    category?: string;
    fileType: "pdf" | "image" | "document";
    fileName: string;
    fileSize?: string;
    fileUrl: string;
  }): Promise<StudyMaterial> =>
    fetchWithAuth("/api/admin/materials", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteMaterial: (id: string): Promise<{ success: boolean; message: string }> =>
    fetchWithAuth(`/api/admin/materials/${id}`, {
      method: "DELETE",
    }),

  getStudentMaterials: (): Promise<StudyMaterial[]> =>
    fetchWithAuth("/api/student/materials"),

  // Institute Branding & Logo Customization
  getBranding: async (): Promise<BrandingSettings> => {
    try {
      const data = await fetchWithAuth<BrandingSettings>("/api/settings/branding");
      if (data && data.instituteName) {
        saveCachedBranding(data);
        return data;
      }
      return getCachedBranding();
    } catch {
      return getCachedBranding();
    }
  },

  updateBranding: async (branding: Partial<BrandingSettings>): Promise<{ success: boolean; branding: BrandingSettings }> => {
    const res = await fetchWithAuth<{ success: boolean; branding: BrandingSettings }>("/api/settings/branding", {
      method: "POST",
      body: JSON.stringify(branding),
    });
    if (res.branding) {
      saveCachedBranding(res.branding);
    }
    return res;
  },
};
