export interface Batch {
  id: string;
  name: string;
  code: string;
  description?: string;
  studentCount?: number;
  testCount?: number;
  createdAt: string;
}

export interface Student {
  id: string;
  studentId: string; // e.g. ME001
  name: string;
  password?: string;
  batchId: string;
  batchName?: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface Question {
  id: string;
  questionNumber: number;
  questionText: string;
  subject?: string; // e.g. "Physics", "Chemistry", "Mathematics", "Biology"
  questionType?: 'mcq' | 'integer' | 'subjective'; // 'mcq', 'integer', or 'subjective' (written/long answer)
  maxMarks?: number; // Optional custom max marks per question (useful for subjective 2M/5M/10M questions)
  options: {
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
  correctAnswer: string; // 'A'-'D' for MCQ, numeric string for integer, or optional model answer/rubric for subjective
  solution?: string;
  imageUrl?: string; // Question diagram image URL or data URI
  isBonus?: boolean; // If true, question was dropped/declared bonus and full positive marks are awarded to all students
}

export interface ViolationLog {
  type: 'fullscreen_exit' | 'tab_switch' | 'window_blur' | 'shortcut_blocked' | 'context_menu';
  timestamp: string;
  detail?: string;
}

export interface Test {
  id: string;
  title: string;
  subject: string;
  batchId: string;
  batchName?: string;
  durationMinutes: number;
  positiveMarks: number; // e.g. 4
  negativeMarks: number; // e.g. 1
  unattemptedMarks?: number; // e.g. 0 or -0.5 (blank/unattempted marking)
  questions: Question[];
  status: 'draft' | 'published' | 'archived';
  enableLeaderboard: boolean;
  resultDeclarationMode?: 'after_duration' | 'immediate'; // default 'after_duration' (Release result only after test time ends)
  resultsReleasedManually?: boolean;
  strictFullscreen?: boolean; // Enforce full-screen anti-cheat proctoring (default true)
  maxViolations?: number; // Max tab/fullscreen violations before auto-submit (0 = warn only, default 3)
  totalMarks: number;
  createdAt: string;
  publishedAt?: string;
}

export interface TestAttempt {
  id: string;
  testId: string;
  studentId: string;
  studentName: string;
  batchId: string;
  startTime: string; // ISO string
  durationMinutes: number;
  endTime?: string;
  resultReleaseTime?: string; // Scheduled release time (startTime + durationMinutes)
  status: 'in_progress' | 'completed';
  answers: Record<number, string>; // questionNumber -> 'A'-'D', numeric string, or subjective written text
  answerImages?: Record<number, string[]>; // questionNumber -> uploaded handwritten answer sheet images (base64 data URIs)
  markedForReview: number[]; // questionNumbers
  violationCount?: number;
  violationLogs?: ViolationLog[];
  lastSavedAt: string;
}

export interface QuestionResultAnalysis {
  questionNumber: number;
  questionText: string;
  subject?: string;
  questionType?: 'mcq' | 'integer' | 'subjective';
  maxMarks?: number;
  options: {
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
  imageUrl?: string;
  studentAnswer: string | null;
  studentAnswerImages?: string[];
  correctAnswer: string;
  isCorrect: boolean;
  isAttempted: boolean;
  marksAwarded: number;
  evaluationStatus?: 'auto' | 'pending' | 'evaluated';
  teacherFeedback?: string;
  solution?: string;
  isBonus?: boolean;
}

export interface StudentScoreChange {
  studentId: string;
  studentCustomId: string;
  studentName: string;
  batchName: string;
  oldScore: number;
  newScore: number;
  oldAccuracy: number;
  newAccuracy: number;
  oldPercentage: number;
  newPercentage: number;
  scoreDelta: number;
}

export interface RecheckResultSummary {
  success: boolean;
  testId: string;
  testTitle: string;
  recheckedCount: number;
  changes: StudentScoreChange[];
  message: string;
}

export interface TestResult {
  id: string;
  attemptId: string;
  testId: string;
  testTitle: string;
  subject: string;
  studentId: string;
  studentCustomId: string; // ME001
  studentName: string;
  batchId: string;
  batchName: string;
  totalQuestions: number;
  attempted: number;
  correct?: number;
  wrong?: number;
  unattempted: number;
  positiveMarksPerQ?: number;
  negativeMarksPerQ?: number;
  unattemptedMarksPerQ?: number; // Blank/unattempted marking per Q
  maxMarks?: number;
  score?: number;
  percentage?: number;
  accuracy?: number;
  timeTakenSec?: number;
  submittedAt: string;
  rankInBatch?: number;
  totalStudentsInBatch?: number;
  enableLeaderboard?: boolean;
  hasSubjective?: boolean;
  subjectiveEvaluationStatus?: 'none' | 'pending' | 'evaluated';
  violationCount?: number;
  violationLogs?: ViolationLog[];
  autoSubmittedReason?: string;
  questionAnalysis?: QuestionResultAnalysis[];
  // Result release & locking attributes
  isLocked?: boolean;
  resultReleaseTime?: string;
  remainingReleaseSeconds?: number;
  message?: string;
}

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  studentCustomId: string;
  studentName: string;
  score: number;
  maxMarks: number;
  accuracy: number;
  percentage: number;
  timeTakenSec: number;
  submittedAt: string;
  isCurrentStudent?: boolean;
}

export interface StudyMaterial {
  id: string;
  title: string;
  description?: string;
  batchId: string; // specific batchId or "ALL" for all batches
  batchName?: string;
  category: 'Notes' | 'Assignment' | 'Formula Sheet' | 'Question Paper PDF' | 'Solution PDF' | 'Diagram / Image' | 'Other';
  fileType: 'pdf' | 'image' | 'document';
  fileName: string;
  fileSize?: string;
  fileUrl: string; // Base64 data URI or URL
  uploadedBy?: string;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  role: 'student' | 'admin';
  user: {
    id: string;
    studentId?: string;
    name: string;
    batchId?: string;
    batchName?: string;
    username?: string;
  };
}

export interface BrandingSettings {
  instituteName: string;
  subtitle: string;
  tagline?: string;
  centerName?: string;
  logoUrl: string;
  logoType?: 'an_tech' | 'custom';
  updatedAt?: string;
}

