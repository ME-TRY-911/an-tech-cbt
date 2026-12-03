import React, { useState, useEffect } from "react";
import {
  FileText,
  Upload,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  Users,
  Layers,
  BarChart2,
  Plus,
  Trash2,
  Edit2,
  Key,
  Eye,
  Check,
  X,
  HelpCircle,
  Trophy,
  Filter,
  RefreshCw,
  Clock,
  ShieldCheck,
  Send,
  FileCheck,
  Image as ImageIcon,
  Hash,
  ArrowUp,
  ArrowDown,
  ListOrdered,
  PlusCircle,
  Cloud,
  BookOpen,
  FolderPlus,
  Download,
  ExternalLink,
  File,
  Search,
  Share2,
  CheckSquare,
  ListChecks,
  Sliders,
  Award,
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  FileSpreadsheet,
  Printer,
  PenLine,
  ShieldAlert,
  Maximize2,
} from "lucide-react";
import { api } from "../../lib/api";
import { Batch, Student, Test, StudyMaterial, RecheckResultSummary, Question, TestResult, BrandingSettings } from "../../types";
import { DocumentViewerModal } from "../common/DocumentViewerModal";
import { SubjectWiseAccuracy } from "../common/SubjectWiseAccuracy";
import {
  exportResultToExcel,
  exportBatchResultsToExcel,
  printScorecardPDF,
  getCachedBranding,
  saveCachedBranding,
} from "../../lib/exportUtils";

type AdminTab = "create-test" | "tests" | "students" | "batches" | "results" | "materials" | "branding";

export const AdminDashboard: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<AdminTab>("create-test");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Test Creation Form State
  const [testTitle, setTestTitle] = useState("");
  const [testSubject, setTestSubject] = useState("Physics");
  const [testBatchId, setTestBatchId] = useState("");
  const [testDuration, setTestDuration] = useState(60);
  const [testPosMarks, setTestPosMarks] = useState(4);
  const [testNegMarks, setTestNegMarks] = useState(1);
  const [testUnattemptedMarks, setTestUnattemptedMarks] = useState(0);
  const [testEnableLeaderboard, setTestEnableLeaderboard] = useState(true);
  const [testResultDeclarationMode, setTestResultDeclarationMode] = useState<"after_duration" | "immediate">("after_duration");
  const [testStrictFullscreen, setTestStrictFullscreen] = useState(true);
  const [testMaxViolations, setTestMaxViolations] = useState(3);
  const [releasingEarlyId, setReleasingEarlyId] = useState<string | null>(null);

  // Question Extraction State
  const [paperText, setPaperText] = useState("");
  const [answerKeyText, setAnswerKeyText] = useState("");
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [fileMimeType, setFileMimeType] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [extractingAI, setExtractingAI] = useState(false);
  const [questionExtractMode, setQuestionExtractMode] = useState<"auto" | "mcq" | "subjective">("auto");

  // AI Review questions state
  const [reviewedQuestions, setReviewedQuestions] = useState<any[]>([]);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [manualCountInput, setManualCountInput] = useState<number>(10);
  const [manualTypeSelect, setManualTypeSelect] = useState<"mcq" | "integer" | "subjective">("mcq");

  // Student Creation State
  const [newStudentId, setNewStudentId] = useState("");
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentPassword, setNewStudentPassword] = useState("password123");
  const [newStudentBatchId, setNewStudentBatchId] = useState("");
  const [resetPwdModal, setResetPwdModal] = useState<{ studentId: string; studentName: string } | null>(null);
  const [newPasswordVal, setNewPasswordVal] = useState("");

  // Batch Creation State
  const [newBatchName, setNewBatchName] = useState("");
  const [newBatchCode, setNewBatchCode] = useState("");
  const [newBatchDesc, setNewBatchDesc] = useState("");

  // Result filter & Subjective Evaluation state
  const [selectedResultTest, setSelectedResultTest] = useState<string>("");
  const [selectedResultBatch, setSelectedResultBatch] = useState<string>("");
  const [selectedResultDetail, setSelectedResultDetail] = useState<any | null>(null);
  const [subjGrades, setSubjGrades] = useState<Record<number, { marksAwarded: number; teacherFeedback: string }>>({});
  const [savingSubjEval, setSavingSubjEval] = useState(false);
  const [zoomedAnswerImg, setZoomedAnswerImg] = useState<string | null>(null);

  // Batch Materials State
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [matTitle, setMatTitle] = useState("");
  const [matDesc, setMatDesc] = useState("");
  const [matBatchId, setMatBatchId] = useState("ALL");
  const [matCategory, setMatCategory] = useState<StudyMaterial["category"]>("Notes");
  const [matFileName, setMatFileName] = useState("");
  const [matFileSize, setMatFileSize] = useState("");
  const [matFileType, setMatFileType] = useState<"pdf" | "image" | "document">("pdf");
  const [matFileUrl, setMatFileUrl] = useState<string | null>(null);
  const [matIsDragging, setMatIsDragging] = useState(false);
  const [matUploading, setMatUploading] = useState(false);
  const [filterMatBatch, setFilterMatBatch] = useState("ALL");
  const [filterMatCategory, setFilterMatCategory] = useState("ALL");
  const [searchMatQuery, setSearchMatQuery] = useState("");
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);

  // Branding & Institute Settings State
  const [branding, setBranding] = useState<BrandingSettings>(() => getCachedBranding());
  const [savingBranding, setSavingBranding] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string>(branding.logoUrl || "");

  // Safe In-App Delete Confirmation Modal State (Replaces blocked window.confirm)
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [deleteModal, setDeleteModal] = useState<{
    type: "test" | "batch" | "student" | "material";
    id: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<any>(null);

  // Answer Key Correction & Live Recheck States
  const [akModalTest, setAkModalTest] = useState<Test | null>(null);
  const [akQuestions, setAkQuestions] = useState<Question[]>([]);
  const [akPosMarks, setAkPosMarks] = useState<number>(4);
  const [akNegMarks, setAkNegMarks] = useState<number>(1);
  const [akUnattemptMarks, setAkUnattemptMarks] = useState<number>(0);
  const [akShorthandInput, setAkShorthandInput] = useState<string>("");
  const [akSearchFilter, setAkSearchFilter] = useState<string>("");
  const [akTypeFilter, setAkTypeFilter] = useState<"ALL" | "MCQ" | "INTEGER" | "BONUS">("ALL");
  const [akSaving, setAkSaving] = useState<boolean>(false);
  const [recheckSummaryModal, setRecheckSummaryModal] = useState<RecheckResultSummary | null>(null);
  const [recheckingDirectId, setRecheckingDirectId] = useState<string | null>(null);

  // Initial Data Fetch
  const refreshAllData = async () => {
    try {
      setLoading(true);
      const [batchesRes, studentsRes, testsRes, resultsRes, materialsRes, brandingRes] = await Promise.all([
        api.getBatches(),
        api.getStudents(),
        api.getAdminTests(),
        api.getAdminResults(),
        api.getAdminMaterials().catch(() => []),
        api.getBranding().catch(() => getCachedBranding()),
      ]);
      setBatches(batchesRes);
      setStudents(studentsRes);
      setTests(testsRes);
      setResults(resultsRes);
      setMaterials(materialsRes);
      if (brandingRes) {
        setBranding(brandingRes);
        setLogoPreview(brandingRes.logoUrl || "");
        saveCachedBranding(brandingRes);
      }

      if (batchesRes.length > 0) {
        setTestBatchId((prev) => (prev && batchesRes.some((b) => b.id === prev) ? prev : batchesRes[0].id));
        setNewStudentBatchId((prev) => (prev && batchesRes.some((b) => b.id === prev) ? prev : batchesRes[0].id));
      } else {
        setTestBatchId("");
        setNewStudentBatchId("");
      }

      // Check Firebase Cloud status
      api.getFirebaseStatus().then(setCloudStatus).catch(() => {});
    } catch (err: any) {
      setFeedback({ type: "error", msg: err.message || "Failed to load admin data" });
    } finally {
      setLoading(false);
    }
  };

  const handleSyncCloud = async () => {
    try {
      setCloudSyncing(true);
      const res = await api.syncFirebase();
      if (res.success) {
        if (res.cloudSynced === false) {
          showMsg(
            "success",
            `💾 Local Database Saved (${res.counts.batches} Batches, ${res.counts.students} Students, ${res.counts.tests} Tests, ${res.counts.results} Results). Cloud sync is inactive until Firebase rules/API key are configured.`
          );
        } else {
          showMsg(
            "success",
            `🔥 Firebase Cloud Synced! Saved: ${res.counts.batches} Batches, ${res.counts.students} Students, ${res.counts.tests} Tests, ${res.counts.results} Results.`
          );
        }
        setCloudStatus((prev: any) => ({
          ...prev,
          status: res.cloudSynced === false ? "local" : "connected",
          lastSyncTime: res.timestamp,
        }));
      }
    } catch (err: any) {
      showMsg("error", "Sync notice: " + (err.message || "Could not sync with cloud"));
    } finally {
      setCloudSyncing(false);
    }
  };

  useEffect(() => {
    refreshAllData();
  }, []);

  const showMsg = (type: "success" | "error", msg: string) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Branding Handlers
  const handleLogoFileChange = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showMsg("error", "Please upload a valid image file (PNG, JPG, SVG, WebP)");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const b64 = e.target?.result as string;
      setLogoPreview(b64);
      setBranding((prev) => ({ ...prev, logoUrl: b64 }));
      showMsg("success", "Logo image loaded! Click 'Save Branding' to apply.");
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBranding = async () => {
    try {
      setSavingBranding(true);
      const res = await api.updateBranding({
        instituteName: branding.instituteName.trim() || "INSTITUTE NAME",
        subtitle: branding.subtitle.trim() || "CBT Assessment System",
        centerName: branding.centerName?.trim() || "",
        tagline: branding.tagline?.trim() || "",
        logoUrl: logoPreview.trim() || "",
      });
      const updated = res.branding;
      setBranding(updated);
      setLogoPreview(updated.logoUrl || "");
      saveCachedBranding(updated);
      showMsg("success", "Institute branding and logo updated successfully! Student scorecards and PDF exports will now reflect this branding.");
    } catch (err: any) {
      showMsg("error", err.message || "Failed to save branding");
    } finally {
      setSavingBranding(false);
    }
  };

  // Open Answer Key Correction Modal
  const handleOpenAnswerKeyCorrection = (test: Test) => {
    setAkModalTest(test);
    setAkQuestions(JSON.parse(JSON.stringify(test.questions || [])));
    setAkPosMarks(test.positiveMarks ?? 4);
    setAkNegMarks(test.negativeMarks ?? 1);
    setAkUnattemptMarks(test.unattemptedMarks ?? 0);
    setAkSearchFilter("");
    setAkTypeFilter("ALL");

    // Build shorthand string representation
    const shorthand = (test.questions || [])
      .map((q) => `${q.questionNumber}-${q.correctAnswer || "?"}${q.isBonus ? "(BONUS)" : ""}`)
      .join(" ");
    setAkShorthandInput(shorthand);
  };

  // Apply Shorthand Answer Key parser
  const handleApplyShorthandKeys = () => {
    if (!akShorthandInput.trim()) return;
    const tokens = akShorthandInput.trim().split(/[\s,;]+/);
    const updated = [...akQuestions];
    let matched = 0;

    tokens.forEach((token) => {
      // Formats supported: 1-A, 1:B, 1.C, 1=D, 1-12.5, 1-BONUS, Q1-A, Q1:B
      const m = token.match(/^(?:Q|q)?(\d+)[\.\-:\=](.+)$/);
      if (m) {
        const qNum = parseInt(m[1], 10);
        let rawVal = m[2].trim();
        const isBonusFlag = /bonus|drop/i.test(rawVal);
        rawVal = rawVal.replace(/\(bonus\)|\(drop\)|bonus|drop/gi, "").trim();

        const targetQ = updated.find((q) => q.questionNumber === qNum);
        if (targetQ) {
          if (isBonusFlag) {
            targetQ.isBonus = true;
          }
          if (rawVal) {
            if (targetQ.questionType === "integer") {
              targetQ.correctAnswer = rawVal;
            } else {
              const upper = rawVal.toUpperCase();
              if (["A", "B", "C", "D"].includes(upper)) {
                targetQ.correctAnswer = upper;
              }
            }
          }
          matched++;
        }
      }
    });

    setAkQuestions(updated);
    showMsg("success", `Parsed and updated ${matched} question keys!`);
  };

  // Save Answer Key Changes and automatically re-score all students
  const handleSaveAnswerKeyAndRecheck = async () => {
    if (!akModalTest) return;
    try {
      setAkSaving(true);
      const answerKeys: Record<number, string> = {};
      const bonusQuestions: number[] = [];

      akQuestions.forEach((q) => {
        answerKeys[q.questionNumber] = q.correctAnswer;
        if (q.isBonus) {
          bonusQuestions.push(q.questionNumber);
        }
      });

      const res = await api.correctAnswerKeyAndRecheck(akModalTest.id, {
        answerKeys,
        bonusQuestions,
        positiveMarks: akPosMarks,
        negativeMarks: akNegMarks,
        unattemptedMarks: akUnattemptMarks,
      });

      setAkModalTest(null);
      if (res.recheckSummary && res.recheckSummary.recheckedCount > 0) {
        setRecheckSummaryModal(res.recheckSummary);
      } else {
        showMsg("success", `Answer key updated! (0 students have submitted this test yet).`);
      }
      await refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to update answer key & recheck test");
    } finally {
      setAkSaving(false);
    }
  };

  // Direct Recheck on Demand for any test
  const handleDirectRecheckTest = async (test: Test) => {
    try {
      setRecheckingDirectId(test.id);
      const summary = await api.recheckTestResults(test.id);
      setRecheckSummaryModal(summary);
      await refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to recheck submissions");
    } finally {
      setRecheckingDirectId(null);
    }
  };

  // Process file upload
  const processFile = (file: File) => {
    if (!file) return;

    const formattedSize =
      file.size > 1024 * 1024
        ? (file.size / (1024 * 1024)).toFixed(2) + " MB"
        : (file.size / 1024).toFixed(1) + " KB";

    let mime = file.type;
    const lowerName = file.name.toLowerCase();
    if (!mime) {
      if (lowerName.endsWith(".docx")) {
        mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      } else if (lowerName.endsWith(".doc")) {
        mime = "application/msword";
      } else if (lowerName.endsWith(".pdf")) {
        mime = "application/pdf";
      } else if (lowerName.endsWith(".txt")) {
        mime = "text/plain";
      } else if (lowerName.endsWith(".png")) {
        mime = "image/png";
      } else if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
        mime = "image/jpeg";
      }
    }

    setFileName(file.name);
    setFileSize(formattedSize);
    setFileMimeType(mime || "application/pdf");

    if (file.type.includes("text") || lowerName.endsWith(".txt")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const textContent = (event.target?.result as string) || "";
        setPaperText(textContent);
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        const base64Data = result.includes(",") ? result.split(",")[1] : result;
        setFileBase64(base64Data);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleClearFile = () => {
    setFileName(null);
    setFileSize(null);
    setFileBase64(null);
    setFileMimeType(null);
    const input = document.getElementById("input-file-upload") as HTMLInputElement;
    if (input) input.value = "";
  };

  // Trigger AI Question Extraction
  const handleExtractAI = async () => {
    if (!paperText.trim() && !fileBase64) {
      showMsg("error", "Please provide question paper content (either paste text or upload a document file)");
      return;
    }

    try {
      setExtractingAI(true);
      const res = await api.extractQuestionsAI({
        documentText: paperText.trim() || undefined,
        documentBase64: fileBase64 || undefined,
        documentMimeType: fileMimeType || undefined,
        answerKeyText: answerKeyText.trim() || undefined,
        fileName: fileName || undefined,
        questionMode: questionExtractMode,
      });

      if (res.questions && res.questions.length > 0) {
        setReviewedQuestions(res.questions);
        const methodInfo = res.methodUsed ? ` via ${res.methodUsed}` : "";
        showMsg("success", `Successfully extracted ${res.questions.length} questions${methodInfo}! Please review below.`);
      } else {
        showMsg("error", "No questions could be detected. Please check the document formatting.");
      }
    } catch (err: any) {
      showMsg("error", err.message || "AI extraction failed");
    } finally {
      setExtractingAI(false);
    }
  };

  // Sample Paper loader for fast testing
  const handleLoadSamplePaper = () => {
    setTestTitle("JEE Advanced Physics Model Test 01");
    setTestSubject("Physics");
    setTestPosMarks(4);
    setTestNegMarks(1);
    setTestUnattemptedMarks(0);
    setPaperText(`1. A body of mass 2 kg is dropped from a height of 20 m. What is its velocity just before touching the ground? (Take g = 10 m/s²)
(A) 10 m/s
(B) 20 m/s
(C) 15 m/s
(D) 25 m/s

2. [Diagram Question] For the given circuit with resistors in series and parallel, the equivalent resistance between terminals A and B is:
(A) 2 Ω
(B) 4 Ω
(C) 6 Ω
(D) 8 Ω

3. [Integer / Numerical Type] A uniform rope of mass 4 kg and length 2 m is hanging vertically from a rigid support. A tension of 30 N is applied at a point 0.5 m from the bottom. Calculate the acceleration of the system in m/s² (Take g = 10 m/s²).

4. Which of the following is a scalar quantity?
A. Force
B. Velocity
C. Electric potential
D. Acceleration`);

    setAnswerKeyText(`1-B
2-C
3-5
4-C`);
  };

  // Helper to convert an uploaded image to base64
  const handleImageFileUpload = (file: File, callback: (base64Url: string) => void) => {
    if (!file.type.startsWith("image/")) {
      showMsg("error", "Please select a valid image file (PNG, JPG, SVG, WebP)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        callback(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // AI Review question helper mutations
  const handleUpdateQuestion = (qIndex: number, field: string, value: any) => {
    const updated = [...reviewedQuestions];
    if (field.startsWith("optionImage_")) {
      const optKey = field.split("_")[1];
      const prevOptImgs = updated[qIndex].optionImages || {};
      updated[qIndex].optionImages = { ...prevOptImgs, [optKey]: value };
    } else if (field.startsWith("option_")) {
      const optKey = field.split("_")[1];
      updated[qIndex].options = { ...updated[qIndex].options, [optKey]: value };
    } else {
      updated[qIndex][field] = value;
    }
    setReviewedQuestions(updated);
  };

  const handleDeleteQuestion = (qIndex: number) => {
    const updated = reviewedQuestions.filter((_, idx) => idx !== qIndex);
    // Renumber questions sequentially
    const renumbered = updated.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
    setReviewedQuestions(renumbered);
  };

  const handleMoveQuestion = (qIndex: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? qIndex - 1 : qIndex + 1;
    if (targetIndex < 0 || targetIndex >= reviewedQuestions.length) return;
    const updated = [...reviewedQuestions];
    const temp = updated[qIndex];
    updated[qIndex] = updated[targetIndex];
    updated[targetIndex] = temp;
    setReviewedQuestions(updated);
  };

  const handleAutoRenumber = () => {
    const renumbered = reviewedQuestions.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
    setReviewedQuestions(renumbered);
    showMsg("success", `All ${renumbered.length} questions renumbered sequentially (1 to ${renumbered.length})`);
  };

  const handleAddNewQuestion = (type: "mcq" | "integer" | "subjective" = "mcq") => {
    const nextNum = reviewedQuestions.length + 1;
    setReviewedQuestions([
      ...reviewedQuestions,
      {
        id: "q_manual_" + Date.now(),
        questionNumber: nextNum,
        questionText:
          type === "subjective"
            ? "New Subjective / Long Answer Question Statement"
            : type === "integer"
            ? "Numerical Type Question Statement"
            : "New MCQ Question Statement",
        questionType: type,
        maxMarks: type === "subjective" ? testPosMarks || 5 : undefined,
        options:
          type === "subjective"
            ? { A: "", B: "", C: "", D: "" }
            : { A: "Option A", B: "Option B", C: "Option C", D: "Option D" },
        optionImages: { A: "", B: "", C: "", D: "" },
        correctAnswer: "",
        solution: "",
        imageUrl: "",
      },
    ]);
  };

  const handleGenerateBulkQuestions = (count: number, type: "mcq" | "integer" | "subjective" = "mcq") => {
    if (!count || count <= 0) {
      showMsg("error", "Please enter a valid question count (e.g. 5, 10, 25, 30)");
      return;
    }
    const safeCount = Math.min(Math.max(1, count), 150);
    const startNum = reviewedQuestions.length + 1;
    const newItems: any[] = [];
    for (let i = 0; i < safeCount; i++) {
      const qNum = startNum + i;
      newItems.push({
        id: "q_bulk_" + Date.now() + "_" + i,
        questionNumber: qNum,
        questionText:
          type === "subjective"
            ? `Subjective Question ${qNum} Statement`
            : `Question ${qNum} Statement`,
        questionType: type,
        maxMarks: type === "subjective" ? testPosMarks || 5 : undefined,
        options:
          type === "subjective"
            ? { A: "", B: "", C: "", D: "" }
            : { A: "Option A", B: "Option B", C: "Option C", D: "Option D" },
        optionImages: { A: "", B: "", C: "", D: "" },
        correctAnswer: "",
        solution: "",
        imageUrl: "",
      });
    }
    setReviewedQuestions((prev) => [...prev, ...newItems]);
    const label = type === "subjective" ? "Subjective" : type === "integer" ? "Numerical" : "MCQ";
    showMsg("success", `Generated ${safeCount} ${label} questions!`);
  };

  const handleApproveAllWithAnswers = () => {
    const unverified = reviewedQuestions.filter(
      (q) => q.questionType !== "subjective" && (!q.correctAnswer || String(q.correctAnswer).trim() === "")
    );
    if (unverified.length > 0) {
      showMsg("error", `Please provide/verify correct answers for Question(s): ${unverified.map((q) => q.questionNumber).join(", ")}`);
      return;
    }
    showMsg("success", "All questions and answer keys verified!");
  };

  // Edit Test Trigger
  const handleStartEditTest = (test: Test) => {
    setEditingTestId(test.id);
    setTestTitle(test.title);
    setTestSubject(test.subject);
    setTestBatchId(test.batchId);
    setTestDuration(test.durationMinutes);
    setTestPosMarks(test.positiveMarks);
    setTestNegMarks(test.negativeMarks);
    setTestUnattemptedMarks(test.unattemptedMarks ?? 0);
    setTestEnableLeaderboard(test.enableLeaderboard !== false);
    setTestResultDeclarationMode(test.resultDeclarationMode || "after_duration");
    setTestStrictFullscreen(test.strictFullscreen !== false);
    setTestMaxViolations(test.maxViolations ?? 3);
    setReviewedQuestions(
      (test.questions || []).map((q, idx) => ({
        id: q.id || `q_${idx + 1}_${Date.now()}`,
        questionNumber: q.questionNumber !== undefined && q.questionNumber !== null && !isNaN(Number(q.questionNumber)) ? Number(q.questionNumber) : idx + 1,
        questionText: q.questionText || "",
        questionType: q.questionType || (q.options?.A || q.options?.B ? "mcq" : "integer"),
        maxMarks: q.maxMarks ?? test.positiveMarks,
        subject: q.subject || "",
        options: {
          A: q.options?.A || "",
          B: q.options?.B || "",
          C: q.options?.C || "",
          D: q.options?.D || "",
        },
        optionImages: {
          A: q.optionImages?.A || "",
          B: q.optionImages?.B || "",
          C: q.optionImages?.C || "",
          D: q.optionImages?.D || "",
        },
        correctAnswer: q.correctAnswer || "",
        solution: q.solution || "",
        imageUrl: q.imageUrl || "",
      }))
    );
    setCurrentTab("create-test");
    showMsg("success", `Editing test paper: "${test.title}". Modify questions, options, diagram images, or answers below and click "Update & Save".`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEditTest = () => {
    setEditingTestId(null);
    setTestTitle("");
    setPaperText("");
    setAnswerKeyText("");
    setFileBase64(null);
    setFileName(null);
    setTestStrictFullscreen(true);
    setTestMaxViolations(3);
    setReviewedQuestions([]);
    setCurrentTab("tests");
  };

  // Release test results early
  const handleReleaseResultsEarly = async (test: Test) => {
    if (!window.confirm(`Are you sure you want to release and declare all student results immediately for "${test.title}"? Students will immediately be able to view their scores, detailed solutions, and rank.`)) {
      return;
    }

    try {
      setReleasingEarlyId(test.id);
      await api.releaseTestResultsEarly(test.id);
      showMsg("success", `📢 Results declared for "${test.title}"! All students can now view their scores & scorecard.`);
      refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to release results");
    } finally {
      setReleasingEarlyId(null);
    }
  };

  // Publish / Update Test
  const handleSaveAndPublishTest = async (status: "published" | "draft") => {
    if (!testTitle.trim()) {
      showMsg("error", "Please provide a Test Title");
      return;
    }
    if (!testBatchId) {
      showMsg("error", "Please select a Batch for this test");
      return;
    }
    if (reviewedQuestions.length === 0) {
      showMsg("error", "Please add or extract at least one question before saving");
      return;
    }

    if (status === "published") {
      const unverified = reviewedQuestions.filter(
        (q) => q.questionType !== "subjective" && (!q.correctAnswer || String(q.correctAnswer).trim() === "")
      );
      if (unverified.length > 0) {
        showMsg("error", `Cannot publish test: Question(s) ${unverified.map((q) => q.questionNumber).join(", ")} have unverified answers. Please specify the correct answer for all objective questions.`);
        return;
      }
    }

    if (!testBatchId) {
      if (batches.length === 0) {
        showMsg("error", "Please create an institute batch first in the Batches tab before creating a test.");
        return;
      }
      setTestBatchId(batches[0].id);
    }

    try {
      const targetBatchId = testBatchId || (batches[0] ? batches[0].id : "");
      if (!targetBatchId) {
        showMsg("error", "Please create and select a batch for this test.");
        return;
      }

      const payload = {
        title: testTitle.trim(),
        subject: testSubject.trim(),
        batchId: targetBatchId,
        durationMinutes: Number(testDuration),
        positiveMarks: Number(testPosMarks),
        negativeMarks: Number(testNegMarks),
        unattemptedMarks: Number(testUnattemptedMarks) || 0,
        questions: reviewedQuestions,
        enableLeaderboard: testEnableLeaderboard,
        resultDeclarationMode: testResultDeclarationMode,
        strictFullscreen: testStrictFullscreen,
        maxViolations: Number(testMaxViolations),
        status,
      };

      if (editingTestId) {
        const updatedTest = await api.updateTest(editingTestId, payload);
        showMsg(
          "success",
          `✅ Test "${updatedTest.title}" updated and ${status === "published" ? "published to students!" : "saved as draft!"}`
        );
        setEditingTestId(null);
      } else {
        const newTest = await api.createTest(payload);
        showMsg(
          "success",
          `Test "${newTest.title}" ${status === "published" ? "published successfully!" : "saved as draft!"}`
        );
      }
      
      // Reset wizard
      setTestTitle("");
      setPaperText("");
      setAnswerKeyText("");
      setFileBase64(null);
      setFileName(null);
      setTestStrictFullscreen(true);
      setTestMaxViolations(3);
      setReviewedQuestions([]);
      refreshAllData();
      setCurrentTab("tests");
    } catch (err: any) {
      showMsg("error", err.message || "Failed to save test");
    }
  };

  // Open Result Detail Modal & initialize Subjective Grading Map
  const openResultDetailModal = (r: any) => {
    setSelectedResultDetail(r);
    const initialGrades: Record<number, { marksAwarded: number; teacherFeedback: string }> = {};
    (r.questionAnalysis || []).forEach((q: any) => {
      if (q.questionType === "subjective") {
        initialGrades[q.questionNumber] = {
          marksAwarded: Number(q.marksAwarded) || 0,
          teacherFeedback: q.teacherFeedback || "",
        };
      }
    });
    setSubjGrades(initialGrades);
  };

  const handleSaveSubjectiveEvaluation = async () => {
    if (!selectedResultDetail) return;
    try {
      setSavingSubjEval(true);
      const evaluations = (
        Object.entries(subjGrades) as Array<[string, { marksAwarded: number; teacherFeedback: string }]>
      ).map(([qNumStr, val]) => ({
        questionNumber: Number(qNumStr),
        marksAwarded: Number(val.marksAwarded) || 0,
        teacherFeedback: val.teacherFeedback || "",
      }));
      const res = await api.evaluateSubjectiveResult(selectedResultDetail.id, evaluations);
      if (res.result) {
        openResultDetailModal(res.result);
      }
      showMsg("success", "✅ Subjective marks & teacher feedback saved! Student scorecard & batch rank updated.");
      refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to save subjective evaluation");
    } finally {
      setSavingSubjEval(false);
    }
  };

  // Student Actions
  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (batches.length === 0) {
      showMsg("error", "Please create at least one batch first in the Manage Batches tab before registering students.");
      return;
    }

    const assignedBatch = newStudentBatchId || batches[0].id;

    if (!newStudentId || !newStudentName || !newStudentPassword || !assignedBatch) {
      showMsg("error", "Please fill in all student fields");
      return;
    }

    try {
      await api.createStudent({
        studentId: newStudentId.trim().toUpperCase(),
        name: newStudentName.trim(),
        password: newStudentPassword.trim(),
        batchId: assignedBatch,
      });
      showMsg("success", `Student ${newStudentName} (${newStudentId.toUpperCase()}) created successfully`);
      setNewStudentId("");
      setNewStudentName("");
      refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to create student");
    }
  };

  const handleToggleStudent = async (studentId: string) => {
    try {
      const res = await api.toggleStudentStatus(studentId);
      showMsg("success", res.message);
      refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to update student status");
    }
  };

  const handleResetPassword = async () => {
    if (!resetPwdModal || !newPasswordVal.trim()) return;
    try {
      const res = await api.resetPassword(resetPwdModal.studentId, newPasswordVal.trim());
      showMsg("success", res.message);
      setResetPwdModal(null);
      setNewPasswordVal("");
    } catch (err: any) {
      showMsg("error", err.message || "Failed to reset password");
    }
  };

  // Batch Actions
  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchName.trim()) {
      showMsg("error", "Batch name cannot be empty");
      return;
    }
    try {
      await api.createBatch({
        name: newBatchName.trim(),
        code: newBatchCode.trim() || undefined,
        description: newBatchDesc.trim() || undefined,
      });
      showMsg("success", `Batch ${newBatchName} created successfully`);
      setNewBatchName("");
      setNewBatchCode("");
      setNewBatchDesc("");
      refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to create batch");
    }
  };

  const handleDeleteBatch = (batch: Batch) => {
    setDeleteModal({
      type: "batch",
      id: batch.id,
      title: batch.name,
      subtitle: `Code: ${batch.code || "—"} • ${batch.studentCount || 0} Students • ${batch.testCount || 0} Tests`,
    });
  };

  const handleDeleteStudent = (student: Student) => {
    setDeleteModal({
      type: "student",
      id: student.id,
      title: student.name,
      subtitle: `Student ID: ${student.studentId} • Batch: ${student.batchName}`,
    });
  };

  // Test Actions
  const handleTogglePublishTest = async (test: Test) => {
    try {
      if (test.status === "published") {
        await api.unpublishTest(test.id);
        showMsg("success", `Test moved to draft`);
      } else {
        await api.publishTest(test.id);
        showMsg("success", `Test published successfully! Students in this batch can now take it.`);
      }
      refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to update test status");
    }
  };

  const handleDeleteTest = (test: Test) => {
    setDeleteModal({
      type: "test",
      id: test.id,
      title: test.title,
      subtitle: `${test.questions.length} Questions • ${test.durationMinutes} Mins • Total Marks: ${test.totalMarks}`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal) return;
    try {
      setDeleting(true);
      if (deleteModal.type === "test") {
        await api.deleteTest(deleteModal.id);
        setTests((prev) => prev.filter((t) => t.id !== deleteModal.id));
        showMsg("success", `Test "${deleteModal.title}" deleted successfully`);
      } else if (deleteModal.type === "batch") {
        await api.deleteBatch(deleteModal.id);
        setBatches((prev) => prev.filter((b) => b.id !== deleteModal.id));
        showMsg("success", `Batch "${deleteModal.title}" deleted successfully`);
      } else if (deleteModal.type === "student") {
        await api.deleteStudent(deleteModal.id);
        setStudents((prev) => prev.filter((s) => s.id !== deleteModal.id));
        showMsg("success", `Student "${deleteModal.title}" deleted successfully`);
      } else if (deleteModal.type === "material") {
        await api.deleteMaterial(deleteModal.id);
        setMaterials((prev) => prev.filter((m) => m.id !== deleteModal.id));
        showMsg("success", `Study Material "${deleteModal.title}" deleted successfully`);
      }
      setDeleteModal(null);
      refreshAllData();
    } catch (err: any) {
      showMsg("error", err.message || "Failed to delete item");
    } finally {
      setDeleting(false);
    }
  };

  // Material Upload & File Process Handlers
  const processMaterialFile = (file: File) => {
    const formattedSize =
      file.size > 1024 * 1024
        ? (file.size / (1024 * 1024)).toFixed(2) + " MB"
        : (file.size / 1024).toFixed(1) + " KB";

    const lowerName = file.name.toLowerCase();
    let fType: "pdf" | "image" | "document" = "document";
    if (file.type.includes("pdf") || lowerName.endsWith(".pdf")) {
      fType = "pdf";
    } else if (file.type.includes("image") || lowerName.match(/\.(png|jpg|jpeg|webp|svg|gif)$/i)) {
      fType = "image";
    }

    setMatFileName(file.name);
    setMatFileSize(formattedSize);
    setMatFileType(fType);

    if (!matTitle) {
      const autoTitle = file.name.replace(/\.[^/.]+$/, "").replace(/[_\-\.]+/g, " ");
      setMatTitle(autoTitle);
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const res = event.target?.result as string;
      setMatFileUrl(res);
    };
    reader.readAsDataURL(file);
  };

  const handleMaterialFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processMaterialFile(file);
    }
  };

  const handleMaterialDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setMatIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processMaterialFile(file);
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matTitle.trim()) {
      showMsg("error", "Please enter a title for this material");
      return;
    }
    if (!matFileUrl) {
      showMsg("error", "Please upload or drop a PDF or Image file");
      return;
    }

    try {
      setMatUploading(true);
      const created = await api.createMaterial({
        title: matTitle.trim(),
        description: matDesc.trim(),
        batchId: matBatchId,
        category: matCategory,
        fileType: matFileType,
        fileName: matFileName || (matFileType === "pdf" ? "Document.pdf" : "Material.png"),
        fileSize: matFileSize || "100 KB",
        fileUrl: matFileUrl,
      });

      setMaterials((prev) => [created, ...prev]);
      showMsg("success", `Study Material "${created.title}" successfully shared with ${created.batchName || "batch"}!`);

      // Reset form
      setMatTitle("");
      setMatDesc("");
      setMatFileUrl(null);
      setMatFileName("");
      setMatFileSize("");
    } catch (err: any) {
      showMsg("error", err.message || "Failed to upload study material");
    } finally {
      setMatUploading(false);
    }
  };

  const handleDeleteMaterial = (mat: StudyMaterial) => {
    setDeleteModal({
      type: "material",
      id: mat.id,
      title: mat.title,
      subtitle: `${mat.category} • ${mat.batchName || "Batch"} • ${mat.fileName} (${mat.fileSize || ""})`,
    });
  };

  // Filtered materials
  const filteredMaterials = materials.filter((m) => {
    if (filterMatBatch !== "ALL" && m.batchId !== filterMatBatch && m.batchId !== "ALL") return false;
    if (filterMatCategory !== "ALL" && m.category !== filterMatCategory) return false;
    if (searchMatQuery.trim()) {
      const q = searchMatQuery.toLowerCase();
      const matchTitle = m.title.toLowerCase().includes(q);
      const matchDesc = (m.description || "").toLowerCase().includes(q);
      const matchFile = (m.fileName || "").toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchFile) return false;
    }
    return true;
  });

  // Filtered results
  const filteredResults = results.filter((r) => {
    if (selectedResultTest && r.testId !== selectedResultTest) return false;
    if (selectedResultBatch && r.batchId !== selectedResultBatch) return false;
    return true;
  });

  // Calculate stats for AI Review
  const verifiedCount = reviewedQuestions.filter(
    (q) => q.questionType === "subjective" || Boolean(q.correctAnswer)
  ).length;
  const unverifiedCount = reviewedQuestions.length - verifiedCount;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Admin Banner */}
      <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-amber-700 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            <span>Owner Control Panel</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-950 font-sans">
            AN <span className="text-sky-600">TECH</span> Administration
          </h1>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Private test creation, AI question extraction, student credentials & batch rankings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncCloud}
            disabled={cloudSyncing}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold transition cursor-pointer shadow-xs"
            title="Sync all data to Firebase Firestore (Project: gayaji-store)"
          >
            <Cloud className={`w-3.5 h-3.5 text-amber-600 ${cloudSyncing ? "animate-spin" : ""}`} />
            <span>{cloudSyncing ? "Syncing..." : "🔥 Cloud Sync (gayaji-store)"}</span>
          </button>

          <button
            onClick={refreshAllData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded border border-slate-300 transition shadow-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition shadow-xs ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-red-50 border-red-300 text-red-900"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Admin Tabs Bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 border-b border-slate-300">
        <button
          onClick={() => setCurrentTab("create-test")}
          className={`px-3.5 py-2 rounded text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
            currentTab === "create-test"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          {editingTestId ? (
            <>
              <Edit2 className="w-4 h-4 text-amber-400" />
              <span className="text-amber-300">✏️ Edit Test Paper ({reviewedQuestions.length} Qs)</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Create Test & AI Upload</span>
            </>
          )}
        </button>

        <button
          onClick={() => setCurrentTab("tests")}
          className={`px-3.5 py-2 rounded text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
            currentTab === "tests"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <FileText className="w-4 h-4 text-blue-500" />
          <span>Manage Tests ({tests.length})</span>
        </button>

        <button
          onClick={() => setCurrentTab("students")}
          className={`px-3.5 py-2 rounded text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
            currentTab === "students"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <Users className="w-4 h-4 text-indigo-500" />
          <span>Students ({students.length})</span>
        </button>

        <button
          onClick={() => setCurrentTab("batches")}
          className={`px-3.5 py-2 rounded text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
            currentTab === "batches"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <Layers className="w-4 h-4 text-emerald-500" />
          <span>Batches ({batches.length})</span>
        </button>

        <button
          onClick={() => setCurrentTab("results")}
          className={`px-3.5 py-2 rounded text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
            currentTab === "results"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <BarChart2 className="w-4 h-4 text-amber-500" />
          <span>Results & Rankings ({results.length})</span>
        </button>

        <button
          onClick={() => setCurrentTab("materials")}
          className={`px-3.5 py-2 rounded text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
            currentTab === "materials"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <BookOpen className="w-4 h-4 text-rose-500" />
          <span>Batch Materials & PDFs ({materials.length})</span>
        </button>

        <button
          onClick={() => setCurrentTab("branding")}
          className={`px-3.5 py-2 rounded text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
            currentTab === "branding"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <ImageIcon className="w-4 h-4 text-purple-500" />
          <span>Branding & Logo</span>
        </button>
      </div>

      {/* ==================================================== */}
      {/* TAB 1: CREATE / EDIT TEST & AI EXTRACTION / REVIEW */}
      {/* ==================================================== */}
      {currentTab === "create-test" && (
        <div className="space-y-6">
          {/* Edit Mode Active Banner */}
          {editingTestId && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-400 rounded-lg p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500 text-white flex items-center justify-center font-black shrink-0 shadow-xs">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black text-amber-900 uppercase tracking-wider bg-amber-200 border border-amber-300 px-2 py-0.5 rounded">
                      ✏️ EDIT MODE ACTIVE
                    </span>
                    <span className="text-xs text-amber-900 font-bold">
                      {reviewedQuestions.length} Questions Loaded
                    </span>
                  </div>
                  <h3 className="text-base font-black text-slate-900 mt-0.5">
                    {testTitle || "Untitled Test"}
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveAndPublishTest("published")}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded shadow-xs cursor-pointer flex items-center gap-1.5 transition"
                >
                  <Check className="w-4 h-4" />
                  <span>Update & Publish</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAndPublishTest("draft")}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded shadow-xs cursor-pointer flex items-center gap-1.5 transition"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Update as Draft</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelEditTest}
                  className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold rounded cursor-pointer flex items-center gap-1 transition shadow-2xs"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Edit</span>
                </button>
              </div>
            </div>
          )}

          {/* Step 1: Test Metadata & Marking Scheme */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded bg-slate-900 text-white text-xs flex items-center justify-center font-black">
                1
              </span>
              <span>{editingTestId ? "Edit Test Configuration & Marking Scheme" : "Test Configuration & Marking Scheme"}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Test Title *
                </label>
                <input
                  type="text"
                  value={testTitle}
                  onChange={(e) => setTestTitle(e.target.value)}
                  placeholder="e.g. Physics Chapter Test 01 - Mechanics"
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-sm text-slate-900 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  value={testSubject}
                  onChange={(e) => setTestSubject(e.target.value)}
                  placeholder="Physics / Chemistry / Maths / Biology"
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-sm text-slate-900 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Assign to Batch *
                </label>
                <select
                  value={testBatchId}
                  onChange={(e) => setTestBatchId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-sm text-slate-900 outline-none cursor-pointer"
                >
                  {batches.length === 0 ? (
                    <option value="">No batches created - Please create a batch first</option>
                  ) : (
                    batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Duration (Minutes) *
                </label>
                <input
                  type="number"
                  min="5"
                  max="360"
                  value={testDuration}
                  onChange={(e) => setTestDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-sm text-slate-900 font-mono outline-none"
                />
              </div>

              {/* Custom Positive, Negative & Blank Marking */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-emerald-700 mb-1">
                    Positive (+ Marks)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={testPosMarks}
                    onChange={(e) => setTestPosMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-emerald-50 border-2 border-emerald-300 rounded text-sm text-emerald-900 font-mono font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-red-700 mb-1">
                    Negative (- Penalty)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={testNegMarks}
                    onChange={(e) => setTestNegMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-red-50 border-2 border-red-300 rounded text-sm text-red-900 font-mono font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Blank / Unattempted
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={testUnattemptedMarks}
                    onChange={(e) => setTestUnattemptedMarks(Number(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 bg-slate-50 border-2 border-slate-300 rounded text-sm text-slate-900 font-mono font-bold outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Result Declaration Mode</span>
                </label>
                <select
                  value={testResultDeclarationMode}
                  onChange={(e) => setTestResultDeclarationMode(e.target.value as "after_duration" | "immediate")}
                  className="w-full px-3 py-2 bg-slate-50 border-2 border-slate-300 rounded text-xs font-bold text-slate-900 outline-none"
                >
                  <option value="after_duration">
                    🔒 After Full Test Duration Ends (Secure: prevents students sharing solutions early)
                  </option>
                  <option value="immediate">
                    ⚡ Immediately after student submits
                  </option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1 font-medium">
                  {testResultDeclarationMode === "after_duration"
                    ? "Students will see a countdown timer until the scheduled test duration finishes before score & answers unlock."
                    : "Students will see their marks and scorecard immediately on submitting."}
                </p>
              </div>

              <div className="flex flex-col justify-center space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={testEnableLeaderboard}
                    onChange={(e) => setTestEnableLeaderboard(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 border-slate-300"
                  />
                  <span>Enable Batch Leaderboard & Rankings for students</span>
                </label>
                <p className="text-[11px] text-slate-500 font-medium pl-6">
                  Rankings will automatically respect the result declaration schedule.
                </p>
              </div>
            </div>

            {/* Full-Screen Anti-Cheat Proctoring Configuration */}
            <div className="pt-3 border-t border-slate-200 bg-rose-50/50 border border-rose-200 rounded-lg p-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="flex items-center gap-2 text-xs font-black text-rose-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={testStrictFullscreen}
                      onChange={(e) => setTestStrictFullscreen(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600 border-rose-300"
                    />
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                    <span>Enforce Full-Screen & Anti-Cheat Mode</span>
                  </label>
                  <p className="text-[11px] text-rose-800 font-medium pl-6 mt-0.5">
                    Locks test in full-screen, blocks copy/paste/right-click/DevTools shortcuts, and logs tab switches & window exits.
                  </p>
                </div>

                {testStrictFullscreen && (
                  <div>
                    <label className="block text-xs font-bold text-rose-950 mb-1">
                      Auto-Submit After Cheating Violations
                    </label>
                    <select
                      value={testMaxViolations}
                      onChange={(e) => setTestMaxViolations(Number(e.target.value))}
                      className="w-full px-3 py-1.5 bg-white border-2 border-rose-200 focus:border-rose-500 rounded text-xs font-bold text-slate-900 outline-none cursor-pointer"
                    >
                      <option value={1}>1 Violation (Zero Tolerance Auto-Submit)</option>
                      <option value={3}>3 Violations (Recommended Strictness)</option>
                      <option value={5}>5 Violations (Lenient)</option>
                      <option value={0}>Warn & Log Only (No Auto-Submit)</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>

            {/* Step 2: Upload Question Paper & Answer Key */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded bg-slate-900 text-white text-xs flex items-center justify-center font-black">
                  2
                </span>
                <span>Question Creation: AI Extraction or Manual Setup</span>
              </h2>

              <button
                type="button"
                onClick={handleLoadSamplePaper}
                className="text-xs text-blue-600 hover:text-blue-800 font-bold underline self-start sm:self-auto cursor-pointer"
              >
                Load Sample Mock Paper for Testing
              </button>
            </div>

            {/* Quick Manual Generator Box */}
            <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                    <ListOrdered className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-blue-950">Option A: Set Total Questions & Add Manually</h3>
                    <p className="text-[11px] text-blue-800 font-medium">Generate blank numbered questions instantly without uploading files</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-white px-2.5 py-1.5 rounded border border-blue-300 shadow-2xs">
                    <span className="text-xs font-bold text-slate-700">Total Qs:</span>
                    <input
                      type="number"
                      min="1"
                      max="150"
                      value={manualCountInput}
                      onChange={(e) => setManualCountInput(Math.max(1, Number(e.target.value)))}
                      className="w-14 px-1.5 py-0.5 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 text-center outline-none focus:border-blue-500"
                    />
                  </div>

                  <select
                    value={manualTypeSelect}
                    onChange={(e) => setManualTypeSelect(e.target.value as any)}
                    className="px-2.5 py-1.5 bg-white border border-blue-300 rounded text-xs font-bold text-slate-800 outline-none shadow-2xs cursor-pointer"
                  >
                    <option value="mcq">MCQ (4 Options)</option>
                    <option value="integer">Numerical / Integer</option>
                    <option value="subjective">Subjective / Written</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleGenerateBulkQuestions(manualCountInput, manualTypeSelect)}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded shadow-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Generate {manualCountInput} Questions</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddNewQuestion(manualTypeSelect)}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-blue-700 border border-blue-300 text-xs font-bold rounded shadow-2xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+1 Single</span>
                  </button>
                </div>
              </div>
            </div>

            {/* AI Extraction Section */}
            <div className="pt-2">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Option B: Upload Paper / Text for AI Auto-Extraction</span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Question Paper Input */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Question Paper File (PDF / Word / Text / Image)
                  </label>

                  {/* File Upload box */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-lg p-4 text-center transition ${
                      isDragging
                        ? "border-blue-600 bg-blue-50/80 scale-[1.01]"
                        : fileName
                        ? "border-emerald-400 bg-emerald-50/40"
                        : "border-slate-300 hover:border-blue-500 bg-slate-50"
                    }`}
                  >
                    <input
                      type="file"
                      accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg,.webp"
                      onChange={handleFileUpload}
                      id="input-file-upload"
                      className="hidden"
                    />

                    {fileName ? (
                      <div className="flex items-center justify-between gap-3 p-2 bg-white rounded border border-emerald-300 shadow-2xs">
                        <div className="flex items-center gap-2.5 text-left min-w-0">
                          <div className="w-8 h-8 rounded bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold text-xs">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">{fileName}</div>
                            <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1.5">
                              <span>{fileSize}</span>
                              <span>•</span>
                              <span className="text-emerald-700 font-semibold">Ready for extraction</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label
                            htmlFor="input-file-upload"
                            className="px-2.5 py-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded cursor-pointer transition"
                          >
                            Change
                          </label>
                          <button
                            type="button"
                            onClick={handleClearFile}
                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                            title="Remove file"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label
                        htmlFor="input-file-upload"
                        className="cursor-pointer flex flex-col items-center justify-center gap-1.5 py-2"
                      >
                        <Upload className="w-7 h-7 text-blue-600 animate-pulse" />
                        <span className="text-xs font-bold text-slate-800">
                          Click to upload or Drag & Drop Question Paper
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Supports Word (.docx), PDF (.pdf), Text (.txt), and Images (.png, .jpg)
                        </span>
                      </label>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-600 font-bold pt-1">Or paste question paper text:</div>
                  <textarea
                    rows={5}
                    value={paperText}
                    onChange={(e) => setPaperText(e.target.value)}
                    placeholder={`Q1. What is the SI unit of force?
(A) Joule
(B) Newton
(C) Pascal
(D) Watt`}
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded text-xs font-mono text-slate-900 focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Answer Key Input */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Answer Key (Optional or Separate)
                  </label>
                  <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                    Support shorthand formats like <code className="text-amber-700 bg-amber-50 px-1 py-0.5 rounded font-bold">1-A 2-C 3-D</code> or <code className="text-amber-700 bg-amber-50 px-1 py-0.5 rounded font-bold">1. A, 2. C</code>. If inside the question paper, AI will automatically detect it.
                  </p>
                  <textarea
                    rows={8}
                    value={answerKeyText}
                    onChange={(e) => setAnswerKeyText(e.target.value)}
                    placeholder={`1-C
2-A
3-D
4-B
...`}
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded text-xs font-mono text-slate-900 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* AI Extraction Button & Mode Selector */}
              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-end gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Extraction Mode:</span>
                  <select
                    value={questionExtractMode}
                    onChange={(e) => setQuestionExtractMode(e.target.value as "auto" | "mcq" | "subjective")}
                    className="px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-800 outline-none cursor-pointer"
                  >
                    <option value="auto">Auto-Detect (Mixed MCQ / Integer / Subjective)</option>
                    <option value="mcq">Force Objective (MCQ / Integer)</option>
                    <option value="subjective">Force Subjective (Written / Descriptive)</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExtractAI}
                  disabled={extractingAI}
                  id="btn-extract-ai"
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm rounded shadow-xs flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
                >
                  <Sparkles className={`w-4 h-4 ${extractingAI ? "animate-spin text-amber-300" : ""}`} />
                  <span>{extractingAI ? "AI Extracting Questions & Answers..." : "Extract Questions with AI"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Step 3: AI Question Review Screen */}
          {reviewedQuestions.length > 0 && (
            <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-5">
              {/* Header Stats Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <FileCheck className="w-5 h-5 text-emerald-600" />
                    <span>AI Question Review & Verification</span>
                  </h2>
                  <p className="text-xs text-slate-600 font-medium mt-0.5">
                    Verify correct answer keys before publishing test to students
                  </p>
                </div>

                {/* Counter Badges */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="bg-slate-100 px-3 py-1 rounded border border-slate-300 text-slate-800">
                    Detected: {reviewedQuestions.length}
                  </span>
                  <span className="bg-emerald-50 text-emerald-800 px-3 py-1 rounded border border-emerald-300">
                    Verified: {verifiedCount}
                  </span>
                  {unverifiedCount > 0 && (
                    <span className="bg-red-50 text-red-800 px-3 py-1 rounded border border-red-300 animate-pulse">
                      Unverified: {unverifiedCount}
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded border border-slate-300">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddNewQuestion("mcq")}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-blue-600" />
                    <span>Add MCQ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddNewQuestion("integer")}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Hash className="w-3.5 h-3.5 text-purple-600" />
                    <span>Add Integer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddNewQuestion("subjective")}
                    className="px-3 py-1.5 bg-white hover:bg-indigo-50 text-indigo-800 text-xs font-bold rounded border border-indigo-300 flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <PenLine className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Add Subjective</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoRenumber}
                    title="Renumber all questions sequentially from 1 to total"
                    className="px-3 py-1.5 bg-white hover:bg-blue-50 text-blue-800 text-xs font-bold rounded border border-blue-300 flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <ListOrdered className="w-3.5 h-3.5 text-blue-600" />
                    <span>Auto Renumber (1..{reviewedQuestions.length})</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApproveAllWithAnswers}
                    className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Verify All</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndPublishTest("draft")}
                    className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 shadow-xs cursor-pointer"
                  >
                    {editingTestId ? "Update as Draft" : "Save Draft"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndPublishTest("published")}
                    id="btn-publish-test"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{editingTestId ? "Update & Publish Test" : "Publish Test to Batch"}</span>
                  </button>
                </div>
              </div>

              {/* Questions List */}
              <div className="space-y-4">
                {reviewedQuestions.map((q, idx) => {
                  const isInteger = q.questionType === "integer";
                  const isSubjective = q.questionType === "subjective";
                  const isUnverified = !isSubjective && (!q.correctAnswer || String(q.correctAnswer).trim() === "");

                  return (
                    <div
                      key={q.id || idx}
                      className={`p-4 sm:p-5 rounded-lg border-2 transition ${
                        isUnverified
                          ? "bg-red-50/50 border-red-400"
                          : isSubjective
                          ? "bg-indigo-50/30 border-indigo-200"
                          : "bg-slate-50/70 border-slate-200"
                      } space-y-4`}
                    >
                      {/* Card Header with Question Numbering, Move Up/Down & Type selector */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Editable Question Number */}
                          <div className="flex items-center gap-1.5 bg-slate-900 text-white px-2 py-1 rounded shadow-2xs">
                            <span className="text-[11px] font-black uppercase text-slate-300">Q. No.</span>
                            <input
                              type="number"
                              min="1"
                              value={q.questionNumber}
                              onChange={(e) => handleUpdateQuestion(idx, "questionNumber", Number(e.target.value))}
                              className="w-12 px-1 py-0.5 bg-slate-800 text-white font-mono font-black text-xs rounded border border-slate-700 outline-none text-center focus:border-blue-400"
                              title="Click to change question number"
                            />
                          </div>

                          {/* Re-order Up / Down */}
                          <div className="inline-flex rounded shadow-2xs border border-slate-300 bg-white p-0.5">
                            <button
                              type="button"
                              onClick={() => handleMoveQuestion(idx, "up")}
                              disabled={idx === 0}
                              title="Move Question Up"
                              className="p-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 disabled:opacity-30 rounded cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveQuestion(idx, "down")}
                              disabled={idx === reviewedQuestions.length - 1}
                              title="Move Question Down"
                              className="p-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 disabled:opacity-30 rounded cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Question Type Toggle Pills */}
                          <div className="inline-flex rounded shadow-2xs bg-slate-200 p-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdateQuestion(idx, "questionType", "mcq");
                                if ((isInteger || isSubjective) && !["A", "B", "C", "D"].includes(q.correctAnswer)) {
                                  handleUpdateQuestion(idx, "correctAnswer", "");
                                }
                              }}
                              className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer transition ${
                                !isInteger && !isSubjective
                                  ? "bg-white text-blue-700 shadow-xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              MCQ (4 Options)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdateQuestion(idx, "questionType", "integer");
                              }}
                              className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer transition ${
                                isInteger
                                  ? "bg-purple-600 text-white shadow-xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Numerical / Integer
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdateQuestion(idx, "questionType", "subjective");
                                if (!q.maxMarks) {
                                  handleUpdateQuestion(idx, "maxMarks", testPosMarks || 5);
                                }
                              }}
                              className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer transition ${
                                isSubjective
                                  ? "bg-indigo-600 text-white shadow-xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Subjective (Written)
                            </button>
                          </div>

                          {isSubjective ? (
                            <span className="text-[11px] font-bold text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded border border-indigo-300 flex items-center gap-1">
                              <PenLine className="w-3 h-3 text-indigo-600" /> Subjective (Teacher Checked • {q.maxMarks ?? testPosMarks} M)
                            </span>
                          ) : isUnverified ? (
                            <span className="text-[11px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded border border-red-300 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-red-600" /> Answer key needed
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 flex items-center gap-1">
                              <CheckCircle className="w-3 h-3 text-emerald-600" /> Key: {q.correctAnswer}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(idx)}
                          className="text-slate-400 hover:text-red-600 p-1 rounded cursor-pointer transition"
                          title="Delete question"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Question Textarea */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Question Statement:
                        </label>
                        <textarea
                          rows={2}
                          value={q.questionText}
                          onChange={(e) => handleUpdateQuestion(idx, "questionText", e.target.value)}
                          placeholder="Enter question text here..."
                          className="w-full p-2.5 bg-white border border-slate-300 rounded text-xs text-slate-900 outline-none focus:border-blue-500 font-sans leading-relaxed"
                        />
                      </div>

                      {/* Question Diagram / Image Attachment Section */}
                      <div className="bg-white border border-slate-200 rounded p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <ImageIcon className="w-4 h-4 text-blue-600" />
                            <span>Question Diagram / Image (Optional)</span>
                          </label>
                          {q.imageUrl && (
                            <button
                              type="button"
                              onClick={() => handleUpdateQuestion(idx, "imageUrl", "")}
                              className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                            >
                              Remove Diagram
                            </button>
                          )}
                        </div>

                        {q.imageUrl ? (
                          <div className="relative inline-block border border-slate-300 rounded overflow-hidden max-h-48 bg-slate-50 p-1">
                            <img
                              src={q.imageUrl}
                              alt={`Q${q.questionNumber} Diagram`}
                              className="max-h-44 object-contain rounded"
                            />
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-slate-600" />
                              <span>Upload Diagram File</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    handleImageFileUpload(e.target.files[0], (dataUrl) => {
                                      handleUpdateQuestion(idx, "imageUrl", dataUrl);
                                    });
                                  }
                                }}
                              />
                            </label>
                            <span className="text-[11px] text-slate-400 font-medium">or paste image URL:</span>
                            <input
                              type="text"
                              placeholder="https://... (or data:image/...)"
                              onChange={(e) => {
                                if (e.target.value) handleUpdateQuestion(idx, "imageUrl", e.target.value.trim());
                              }}
                              className="flex-1 min-w-[200px] px-2.5 py-1 text-xs border border-slate-300 rounded bg-white outline-none focus:border-blue-500"
                            />
                          </div>
                        )}
                      </div>

                      {/* Question Body: Options for MCQ OR Numerical Input for Integer OR Rubric/Max Marks for Subjective */}
                      {isSubjective ? (
                        <div className="bg-indigo-50/70 border border-indigo-200 rounded-lg p-3.5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <PenLine className="w-4 h-4 text-indigo-700" />
                              <span className="text-xs font-bold text-indigo-950">
                                Subjective / Long-Answer Configuration
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="text-xs font-bold text-indigo-900">Max Marks:</label>
                              <input
                                type="number"
                                min="1"
                                max="100"
                                step="0.5"
                                value={q.maxMarks ?? testPosMarks}
                                onChange={(e) => handleUpdateQuestion(idx, "maxMarks", Number(e.target.value))}
                                className="w-20 px-2.5 py-1 bg-white border-2 border-indigo-300 focus:border-indigo-600 rounded text-xs font-mono font-black text-indigo-950 text-center outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                              Model Answer / Marking Rubric (Optional — shown to teacher & student after checking):
                            </label>
                            <textarea
                              rows={2}
                              value={q.correctAnswer || ""}
                              onChange={(e) => handleUpdateQuestion(idx, "correctAnswer", e.target.value)}
                              placeholder="Enter key points, formula, or model answer for evaluation..."
                              className="w-full px-3 py-2 bg-white border border-indigo-200 focus:border-indigo-500 rounded text-xs text-slate-900 outline-none"
                            />
                          </div>
                          <p className="text-[11px] text-indigo-700 font-medium">
                            Students can type their written answer and optionally upload photos of handwritten answer sheets during the exam.
                          </p>
                        </div>
                      ) : !isInteger ? (
                        <div className="space-y-2">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Multiple Choice Options (A, B, C, D) & Option Diagrams:
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(["A", "B", "C", "D"] as const).map((opt) => {
                              const optImg = q.optionImages?.[opt];
                              return (
                                <div key={opt} className="bg-white border border-slate-300 rounded p-2 space-y-1.5">
                                  <div className="flex items-center gap-2">
                                    <span className="w-6 h-6 rounded bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center shrink-0 border border-slate-300">
                                      {opt}
                                    </span>
                                    <input
                                      type="text"
                                      value={q.options?.[opt] || ""}
                                      onChange={(e) => handleUpdateQuestion(idx, `option_${opt}`, e.target.value)}
                                      placeholder={`Text for Option ${opt}`}
                                      className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs text-slate-900 outline-none focus:border-blue-500"
                                    />
                                    <label
                                      className={`p-1.5 rounded border text-xs cursor-pointer ${
                                        optImg
                                          ? "bg-blue-100 border-blue-300 text-blue-700"
                                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                                      }`}
                                      title={`Attach image for Option ${opt}`}
                                    >
                                      <ImageIcon className="w-3.5 h-3.5" />
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          if (e.target.files && e.target.files[0]) {
                                            handleImageFileUpload(e.target.files[0], (dataUrl) => {
                                              handleUpdateQuestion(idx, `optionImage_${opt}`, dataUrl);
                                            });
                                          }
                                        }}
                                      />
                                    </label>
                                  </div>

                                  {optImg && (
                                    <div className="flex items-center justify-between gap-2 bg-slate-50 p-1 rounded border border-slate-200">
                                      <img
                                        src={optImg}
                                        alt={`Option ${opt} diagram`}
                                        className="h-10 object-contain rounded"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateQuestion(idx, `optionImage_${opt}`, "")}
                                        className="text-[10px] text-red-600 font-bold hover:underline cursor-pointer"
                                      >
                                        Remove Image
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="bg-purple-50/70 border border-purple-200 rounded-lg p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <Hash className="w-4 h-4 text-purple-700" />
                            <label className="text-xs font-bold text-purple-950">
                              Numerical / Integer Type Answer Key:
                            </label>
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="text"
                              value={q.correctAnswer || ""}
                              onChange={(e) => handleUpdateQuestion(idx, "correctAnswer", e.target.value)}
                              placeholder="e.g. 5, 2.5, -10"
                              className="w-40 px-3 py-1.5 bg-white border-2 border-purple-300 focus:border-purple-600 rounded text-sm text-purple-950 font-mono font-black outline-none"
                            />
                            <span className="text-[11px] text-purple-700">
                              (Students will enter their numeric answer directly on virtual CBT keypad)
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Correct Answer Selection Bar & Solution */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                        {isSubjective ? (
                          <div className="text-xs font-bold text-indigo-800 flex items-center gap-1.5">
                            <PenLine className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Manual Evaluation • Max {q.maxMarks ?? testPosMarks} Marks</span>
                          </div>
                        ) : !isInteger ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-700">
                              Correct Option:
                            </span>
                            {(["A", "B", "C", "D"] as const).map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleUpdateQuestion(idx, "correctAnswer", opt)}
                                className={`w-8 h-8 rounded text-xs font-black transition flex items-center justify-center border cursor-pointer ${
                                  q.correctAnswer === opt
                                    ? "bg-emerald-600 border-emerald-700 text-white shadow-xs"
                                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <CheckCircle className="w-3.5 h-3.5 text-purple-600" />
                            <span>Numerical Value: {q.correctAnswer || "Not set"}</span>
                          </div>
                        )}

                        {/* Solution Field */}
                        <div className="flex-1 min-w-[220px]">
                          <input
                            type="text"
                            value={q.solution || ""}
                            onChange={(e) => handleUpdateQuestion(idx, "solution", e.target.value)}
                            placeholder="Optional explanation / step-by-step solution"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-700 placeholder-slate-400 outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Sticky-friendly Save & Action Bar for Test Paper */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t-2 border-slate-200 bg-slate-50 p-4 rounded-lg">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddNewQuestion("mcq")}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-blue-600" />
                    <span>+ Add Another MCQ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddNewQuestion("integer")}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Hash className="w-3.5 h-3.5 text-purple-600" />
                    <span>+ Add Numerical Q</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddNewQuestion("subjective")}
                    className="px-3.5 py-2 bg-white hover:bg-indigo-50 text-indigo-800 text-xs font-bold rounded border border-indigo-300 flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <PenLine className="w-3.5 h-3.5 text-indigo-600" />
                    <span>+ Add Subjective Q</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoRenumber}
                    className="px-3.5 py-2 bg-white hover:bg-blue-50 text-blue-800 text-xs font-bold rounded border border-blue-300 flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <ListOrdered className="w-3.5 h-3.5 text-blue-600" />
                    <span>Renumber (1..{reviewedQuestions.length})</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {editingTestId && (
                    <button
                      type="button"
                      onClick={handleCancelEditTest}
                      className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded border border-slate-300 shadow-xs cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSaveAndPublishTest("draft")}
                    className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 shadow-xs cursor-pointer"
                  >
                    {editingTestId ? "Update as Draft" : "Save Draft"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndPublishTest("published")}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{editingTestId ? "Update & Save Test Paper" : "Publish Test to Batch"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 2: MANAGE TESTS */}
      {/* ==================================================== */}
      {currentTab === "tests" && (
        <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              <span>All Institute Tests</span>
            </h2>
            <button
              onClick={() => setCurrentTab("create-test")}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded shadow-xs flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Test</span>
            </button>
          </div>

          <div className="grid gap-3">
            {tests.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800">No Tests Created Yet</p>
                  <p className="text-xs text-slate-500 font-medium max-w-md mx-auto">
                    Create and publish test papers for your students with automated AI extraction, questions, and solutions.
                  </p>
                </div>
                <button
                  onClick={() => setCurrentTab("create-test")}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Test</span>
                </button>
              </div>
            ) : (
              tests.map((test) => (
                <div
                  key={test.id}
                  className="bg-white border-2 border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded border ${
                          test.status === "published"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                            : "bg-amber-50 text-amber-800 border-amber-300"
                        }`}
                      >
                        {test.status === "published" ? "Published" : "Draft"}
                      </span>
                      <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {test.subject}
                      </span>
                      <span className="text-xs text-slate-600 font-medium">
                        Batch: <strong className="text-slate-900">{test.batchName}</strong>
                      </span>
                      {test.resultDeclarationMode === "immediate" ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">
                          ⚡ Instant Result
                        </span>
                      ) : test.resultsReleasedManually ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300">
                          📢 Results Declared
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>Declared After Duration</span>
                        </span>
                      )}
                      {test.questions.some((q) => q.questionType === "subjective") && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 flex items-center gap-1">
                          <PenLine className="w-3 h-3 text-indigo-600" />
                          <span>Subjective</span>
                        </span>
                      )}
                      {test.strictFullscreen !== false && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-rose-600" />
                          <span>Full-Screen Anti-Cheat</span>
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-black text-slate-900">{test.title}</h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-medium">
                      <span>{test.questions.length} Questions</span>
                      <span>•</span>
                      <span>{test.durationMinutes} Mins</span>
                      <span>•</span>
                      <span className="text-emerald-700 font-bold">+{test.positiveMarks}</span> / <span className="text-red-700 font-bold">-{test.negativeMarks}</span>
                      {test.unattemptedMarks !== undefined && test.unattemptedMarks !== 0 && (
                        <>
                          <span>•</span>
                          <span className="text-slate-700 font-bold">Blank: {test.unattemptedMarks}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{test.totalMarks} Total Marks</span>
                    </div>
                  </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {test.resultDeclarationMode !== "immediate" && !test.resultsReleasedManually && results.filter((r) => r.testId === test.id).length > 0 && (
                        <button
                          onClick={() => handleReleaseResultsEarly(test)}
                          disabled={releasingEarlyId === test.id}
                          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-300 rounded text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                          title="Declare and release test results immediately to all students ahead of schedule"
                        >
                          <Clock className={`w-3.5 h-3.5 text-indigo-700 ${releasingEarlyId === test.id ? "animate-spin" : ""}`} />
                          <span>Release Results Now</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleOpenAnswerKeyCorrection(test)}
                        className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                        title="Correct Answer Key, Mark Bonus Questions & Live Re-score All Submissions"
                      >
                        <Key className="w-3.5 h-3.5 text-amber-700" />
                        <span>Answer Key & Recheck</span>
                      </button>

                      {results.filter((r) => r.testId === test.id).length > 0 && (
                        <button
                          onClick={() => handleDirectRecheckTest(test)}
                          disabled={recheckingDirectId === test.id}
                          className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-xs font-bold flex items-center gap-1 transition cursor-pointer shadow-xs disabled:opacity-50"
                          title="Re-calculate all student scores and ranks for this test"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${recheckingDirectId === test.id ? "animate-spin" : ""}`} />
                          <span>Recheck ({results.filter((r) => r.testId === test.id).length})</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleStartEditTest(test)}
                        className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                        title="Edit Test Paper (Questions, Diagrams, Options, Answers, Marking Scheme)"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-blue-600" />
                        <span>Edit Paper</span>
                      </button>
                      <button
                        onClick={() => handleTogglePublishTest(test)}
                        className={`px-3.5 py-1.5 text-xs font-bold rounded border transition cursor-pointer ${
                          test.status === "published"
                            ? "bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-xs"
                        }`}
                      >
                        {test.status === "published" ? "Move to Draft" : "Publish to Batch"}
                      </button>
                      <button
                        onClick={() => handleDeleteTest(test)}
                        className="p-2 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer transition"
                        title="Delete Test"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 3: MANAGE STUDENTS */}
      {/* ==================================================== */}
      {currentTab === "students" && (
        <div className="space-y-6">
          {/* Create Student Form */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              <span>Create New Student</span>
            </h2>

            <form onSubmit={handleCreateStudent} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Student ID *
                </label>
                <input
                  type="text"
                  value={newStudentId}
                  onChange={(e) => setNewStudentId(e.target.value.toUpperCase())}
                  placeholder="e.g. ME005"
                  required
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-xs text-slate-900 font-mono uppercase outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder="e.g. Vikram Sharma"
                  required
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-xs text-slate-900 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Password *
                </label>
                <input
                  type="text"
                  value={newStudentPassword}
                  onChange={(e) => setNewStudentPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-xs text-slate-900 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Assign Batch *
                </label>
                <select
                  value={newStudentBatchId}
                  onChange={(e) => setNewStudentBatchId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-xs text-slate-900 outline-none cursor-pointer"
                >
                  {batches.length === 0 ? (
                    <option value="">No batches available</option>
                  ) : (
                    batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sm:col-span-4 flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Student Record</span>
                </button>
              </div>
            </form>
          </div>

          {/* Students List */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-black text-slate-900">Registered Students ({students.length})</h3>

            <div className="divide-y divide-slate-200">
              {students.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <p className="text-sm font-bold text-slate-800">No Students Registered Yet</p>
                  <p className="text-xs text-slate-500 font-medium max-w-md mx-auto">
                    Register students using the form above. Students can log in using their Student ID and password to take tests.
                  </p>
                </div>
              ) : (
                students.map((stu) => (
                <div key={stu.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs bg-slate-100 px-2 py-0.5 rounded text-blue-700 border border-slate-300">
                        {stu.studentId}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{stu.name}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          stu.status === "active"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                            : "bg-red-50 text-red-800 border border-red-300"
                        }`}
                      >
                        {stu.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 font-medium mt-1">
                      Batch: <strong className="text-slate-800">{stu.batchName}</strong> • Password:{" "}
                      <span className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded border border-slate-200">{stu.password}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setResetPwdModal({ studentId: stu.id, studentName: stu.name })}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded border border-slate-300 flex items-center gap-1 shadow-xs cursor-pointer"
                    >
                      <Key className="w-3 h-3 text-amber-600" />
                      <span className="hidden sm:inline">Reset Password</span>
                    </button>
                    <button
                      onClick={() => handleToggleStudent(stu.id)}
                      className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer transition ${
                        stu.status === "active"
                          ? "bg-white hover:bg-slate-100 text-slate-600 border-slate-300"
                          : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300"
                      }`}
                    >
                      {stu.status === "active" ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      onClick={() => handleDeleteStudent(stu)}
                      className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer transition border border-transparent hover:border-red-200"
                      title="Delete Student"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 4: MANAGE BATCHES */}
      {/* ==================================================== */}
      {currentTab === "batches" && (
        <div className="space-y-6">
          {/* Create Batch Form */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <span>Create Institute Batch</span>
            </h2>

            <form onSubmit={handleCreateBatch} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Batch Name *
                </label>
                <input
                  type="text"
                  value={newBatchName}
                  onChange={(e) => setNewBatchName(e.target.value)}
                  placeholder="e.g. JEE 2027"
                  required
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-xs text-slate-900 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Batch Code
                </label>
                <input
                  type="text"
                  value={newBatchCode}
                  onChange={(e) => setNewBatchCode(e.target.value.toUpperCase())}
                  placeholder="e.g. JEE-27"
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-xs text-slate-900 uppercase font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={newBatchDesc}
                  onChange={(e) => setNewBatchDesc(e.target.value)}
                  placeholder="e.g. 2-Year Target Course"
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-xs text-slate-900 outline-none"
                />
              </div>

              <div className="sm:col-span-3 flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Batch</span>
                </button>
              </div>
            </form>
          </div>

          {/* Batches List */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-black text-slate-900">Active Institute Batches ({batches.length})</h3>

            <div className="grid gap-3">
              {batches.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <p className="text-sm font-bold text-slate-800">No Batches Created Yet</p>
                  <p className="text-xs text-slate-500 font-medium max-w-md mx-auto">
                    Use the form above to create your first batch (e.g., JEE 2027, NEET 2026, Foundation, etc.).
                  </p>
                </div>
              ) : (
                batches.map((batch: any) => (
                <div
                  key={batch.id}
                  className="bg-white border-2 border-slate-200 rounded-lg p-4 flex items-center justify-between gap-3 hover:border-slate-300 transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-base text-slate-900">{batch.name}</span>
                      <span className="font-mono font-bold text-xs bg-slate-100 px-2 py-0.5 rounded text-blue-700 border border-slate-300">
                        {batch.code}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 font-medium mt-1">
                      {batch.description || "No description"} • Students:{" "}
                      <strong className="text-emerald-700">{batch.studentCount || 0}</strong> • Tests:{" "}
                      <strong className="text-blue-700">{batch.testCount || 0}</strong>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteBatch(batch)}
                    className="p-2 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer transition"
                    title="Delete Batch"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 5: RESULTS & RANKINGS */}
      {/* ==================================================== */}
      {currentTab === "results" && (
        <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-emerald-600" />
              <span>Student Results & Batch Rankings</span>
            </h2>

            {/* Filters & Actions */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <select
                value={selectedResultTest}
                onChange={(e) => setSelectedResultTest(e.target.value)}
                className="px-2.5 py-1.5 bg-white border-2 border-slate-200 rounded text-slate-800 outline-none cursor-pointer"
              >
                <option value="">All Tests ({tests.length})</option>
                {tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>

              <select
                value={selectedResultBatch}
                onChange={(e) => setSelectedResultBatch(e.target.value)}
                className="px-2.5 py-1.5 bg-white border-2 border-slate-200 rounded text-slate-800 outline-none cursor-pointer"
              >
                <option value="">All Batches ({batches.length})</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>

              {selectedResultTest && (
                (() => {
                  const currTest = tests.find((t) => t.id === selectedResultTest);
                  if (!currTest) return null;
                  return (
                    <div className="flex items-center gap-1.5 pl-1">
                      <button
                        onClick={() => handleOpenAnswerKeyCorrection(currTest)}
                        className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded flex items-center gap-1 cursor-pointer transition shadow-xs"
                        title="Edit Answer Key & Re-evaluate results for this test"
                      >
                        <Key className="w-3.5 h-3.5 text-amber-700" />
                        <span>Fix Answer Key</span>
                      </button>
                      <button
                        onClick={() => handleDirectRecheckTest(currTest)}
                        disabled={recheckingDirectId === currTest.id}
                        className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded flex items-center gap-1 cursor-pointer transition shadow-xs disabled:opacity-50"
                        title="Recheck and recalculate all student scores"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${recheckingDirectId === currTest.id ? "animate-spin" : ""}`} />
                        <span>Recheck Results</span>
                      </button>
                    </div>
                  );
                })()
              )}

              {/* Export Filtered Results to Excel */}
              {filteredResults.length > 0 && (
                <button
                  onClick={() => {
                    const testTitle = selectedResultTest
                      ? tests.find((t) => t.id === selectedResultTest)?.title || "Assessment"
                      : "All_Tests";
                    const batchName = selectedResultBatch
                      ? batches.find((b) => b.id === selectedResultBatch)?.name || "All_Batches"
                      : "All_Batches";
                    exportBatchResultsToExcel(testTitle, batchName, filteredResults);
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded flex items-center gap-1.5 cursor-pointer transition shadow-xs font-bold"
                  title="Export all visible student scores to Microsoft Excel"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel ({filteredResults.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Results List */}
          <div className="space-y-3">
            {filteredResults.length === 0 ? (
              <p className="text-xs text-slate-500 font-medium p-8 text-center bg-slate-50 rounded-lg border border-slate-200">
                No test results match the selected filters.
              </p>
            ) : (
              filteredResults.map((r) => (
                <div
                  key={r.id}
                  className="bg-white border-2 border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-slate-900 text-white font-black text-xs px-2 py-0.5 rounded">
                        Rank #{r.rankInBatch || 1}
                      </span>
                      <span className="font-black text-sm text-slate-900">{r.studentName}</span>
                      <span className="font-mono text-xs text-slate-600">({r.studentCustomId})</span>
                      <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {r.batchName}
                      </span>
                      {r.hasSubjective && r.subjectiveEvaluationStatus === "pending" && (
                        <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300 flex items-center gap-1">
                          <PenLine className="w-3 h-3 text-amber-700" />
                          <span>Needs Subjective Check</span>
                        </span>
                      )}
                      {r.hasSubjective && r.subjectiveEvaluationStatus === "evaluated" && (
                        <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          ✅ Subjective Checked
                        </span>
                      )}
                      {r.violationCount > 0 && (
                        <span className="text-[11px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-rose-600" />
                          <span>{r.violationCount} Violation{r.violationCount > 1 ? "s" : ""}</span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs font-bold text-slate-800">{r.testTitle}</div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-medium">
                      <span>
                        Score: <strong className="text-emerald-700 font-mono font-bold text-sm">{r.score}</strong> / {r.maxMarks}
                      </span>
                      <span>•</span>
                      <span>
                        Accuracy: <strong className="text-blue-700 font-bold">{r.accuracy}%</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Correct: <strong className="text-emerald-700 font-bold">{r.correct}</strong>, Wrong:{" "}
                        <strong className="text-red-700 font-bold">{r.wrong}</strong>
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => openResultDetailModal(r)}
                    className={`self-start sm:self-auto px-3.5 py-1.5 text-xs font-bold rounded border flex items-center gap-1.5 shadow-xs cursor-pointer transition ${
                      r.subjectiveEvaluationStatus === "pending"
                        ? "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700"
                        : "bg-white hover:bg-slate-100 text-slate-800 border-slate-300"
                    }`}
                  >
                    {r.subjectiveEvaluationStatus === "pending" ? (
                      <>
                        <PenLine className="w-3.5 h-3.5" />
                        <span>Evaluate Subjective & View</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        <span>View Analysis</span>
                      </>
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 6: BATCH STUDY MATERIALS, PDFS & IMAGES */}
      {/* ==================================================== */}
      {currentTab === "materials" && (
        <div className="space-y-6">
          {/* Upload New Material Card */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-rose-600" />
                  <span>Upload & Share Material / PDF / Image</span>
                </h2>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  Share notes, assignments, DPPs, formula sheets, diagrams, or question PDFs with specific batches.
                </p>
              </div>
            </div>

            <form onSubmit={handleUploadMaterial} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Target Batch */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Assign To Batch *
                  </label>
                  <select
                    value={matBatchId}
                    onChange={(e) => setMatBatchId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-rose-500 rounded text-xs sm:text-sm text-slate-900 outline-none cursor-pointer"
                  >
                    <option value="ALL">🌐 All Batches (Universal Access)</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Material Category */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Document Category *
                  </label>
                  <select
                    value={matCategory}
                    onChange={(e) => setMatCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-rose-500 rounded text-xs sm:text-sm text-slate-900 outline-none cursor-pointer"
                  >
                    <option value="Notes">📖 Study Notes / Handouts</option>
                    <option value="Assignment">📝 Assignment / DPP</option>
                    <option value="Formula Sheet">⚡ Formula Sheet / Summary</option>
                    <option value="Question Paper PDF">📄 Question Paper PDF</option>
                    <option value="Solution PDF">💡 Solution / Answer Key PDF</option>
                    <option value="Diagram / Image">🖼️ Diagram / Image / Mindmap</option>
                    <option value="Other">📁 Other Resource</option>
                  </select>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Material Title *
                  </label>
                  <input
                    type="text"
                    value={matTitle}
                    onChange={(e) => setMatTitle(e.target.value)}
                    placeholder="e.g. Physics Ch-01 Formula Sheet"
                    className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-rose-500 rounded text-xs sm:text-sm text-slate-900 outline-none"
                    required
                  />
                </div>
              </div>

              {/* Description / Instructions */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description / Study Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={matDesc}
                  onChange={(e) => setMatDesc(e.target.value)}
                  placeholder="e.g. Read through sections 1-4 before attempting Sunday's mock test."
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-rose-500 rounded text-xs sm:text-sm text-slate-900 outline-none"
                />
              </div>

              {/* File Drop Area */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Upload PDF or Image File *
                </label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setMatIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setMatIsDragging(false);
                  }}
                  onDrop={handleMaterialDrop}
                  className={`border-2 border-dashed rounded-lg p-5 text-center transition ${
                    matIsDragging
                      ? "border-rose-500 bg-rose-50/60"
                      : matFileUrl
                      ? "border-emerald-400 bg-emerald-50/40"
                      : "border-slate-300 hover:border-rose-400 bg-slate-50/50"
                  }`}
                >
                  {matFileUrl ? (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-2 bg-white border border-emerald-200 rounded-lg shadow-xs">
                      <div className="flex items-center gap-3 text-left">
                        <div className="w-10 h-10 rounded bg-emerald-100 text-emerald-700 flex items-center justify-center font-black text-xs shrink-0">
                          {matFileType === "pdf" ? "PDF" : matFileType === "image" ? "IMG" : "DOC"}
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-bold text-slate-900">{matFileName}</div>
                          <div className="text-[11px] text-slate-500 font-medium">
                            {matFileSize} • {matFileType.toUpperCase()} Document Ready
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMatFileUrl(null);
                            setMatFileName("");
                            setMatFileSize("");
                          }}
                          className="px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 font-bold rounded border border-red-200 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-8 h-8 text-rose-500 mx-auto mb-2 opacity-80" />
                      <p className="text-xs sm:text-sm font-bold text-slate-800">
                        Drag and drop your PDF or Image file here, or browse
                      </p>
                      <p className="text-[11px] text-slate-500 font-medium mt-1">
                        Supports PDF documents, PNG, JPG, JPEG, WebP, SVG, DOC, DOCX
                      </p>
                      <label className="inline-block mt-3 px-4 py-1.5 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs rounded border border-slate-300 shadow-xs cursor-pointer">
                        <span>Browse File</span>
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.doc,.docx"
                          onChange={handleMaterialFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={matUploading || !matFileUrl}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded shadow-xs flex items-center gap-2 transition cursor-pointer"
                >
                  {matUploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Publishing to Batch...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Publish & Share With Batch</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Repository & List */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-rose-600" />
                  <span>Shared Batch Materials ({materials.length})</span>
                </h3>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={searchMatQuery}
                    onChange={(e) => setSearchMatQuery(e.target.value)}
                    placeholder="Search material..."
                    className="pl-8 pr-2.5 py-1.5 bg-white border border-slate-200 rounded text-slate-800 text-xs outline-none"
                  />
                </div>

                <select
                  value={filterMatBatch}
                  onChange={(e) => setFilterMatBatch(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-slate-800 outline-none cursor-pointer"
                >
                  <option value="ALL">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterMatCategory}
                  onChange={(e) => setFilterMatCategory(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-slate-800 outline-none cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  <option value="Notes">Notes</option>
                  <option value="Assignment">Assignments / DPP</option>
                  <option value="Formula Sheet">Formula Sheets</option>
                  <option value="Question Paper PDF">Question Paper PDF</option>
                  <option value="Solution PDF">Solution PDF</option>
                  <option value="Diagram / Image">Diagram / Images</option>
                </select>
              </div>
            </div>

            {/* List */}
            {filteredMaterials.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-lg">
                <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
                <p className="text-xs font-bold text-slate-700">No study materials found</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Upload a PDF or image above to share it with your students.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredMaterials.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white border-2 border-slate-200 hover:border-rose-400 rounded-lg p-4 transition shadow-xs flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded border ${
                            m.category === "Formula Sheet"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : m.category === "Assignment"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : m.fileType === "image"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {m.category}
                        </span>

                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {m.batchName || "All Batches"}
                        </span>
                      </div>

                      <h4 className="text-sm font-black text-slate-900 leading-snug line-clamp-2">
                        {m.title}
                      </h4>

                      {m.description && (
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {m.description}
                        </p>
                      )}

                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium">
                        <File className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{m.fileName}</span>
                        <span>•</span>
                        <span>{m.fileSize || "File"}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setPreviewMaterial(m)}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>

                        <a
                          href={m.fileUrl}
                          download={m.fileName}
                          className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold rounded flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          <span>Save</span>
                        </a>
                      </div>

                      <button
                        onClick={() => handleDeleteMaterial(m)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer transition"
                        title="Delete Material"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 7: BRANDING, LOGO & INSTITUTE CUSTOMIZATION */}
      {/* ==================================================== */}
      {currentTab === "branding" && (
        <div className="space-y-6">
          {/* Header Banner */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-purple-100 border border-purple-200 text-purple-700 flex items-center justify-center font-black shrink-0 shadow-xs">
                <ImageIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">Institute Branding & PDF Scorecard Logo</h2>
                <p className="text-xs text-slate-600 font-medium">
                  Configure institute name, custom logo, branch, and tagline. All student-facing scorecards, PDF exports, and results will display this branding.
                </p>
              </div>
            </div>

            <button
              onClick={handleSaveBranding}
              disabled={savingBranding}
              className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 active:bg-purple-900 text-white font-bold text-xs sm:text-sm rounded-lg shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {savingBranding ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save Branding Settings</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Form Fields Card */}
            <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
              <h3 className="text-sm font-black text-slate-900 border-b border-slate-200 pb-2 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-purple-600" />
                <span>Institute Details</span>
              </h3>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Institute / Coaching Name *
                  </label>
                  <input
                    type="text"
                    value={branding.instituteName}
                    onChange={(e) => setBranding({ ...branding, instituteName: e.target.value })}
                    placeholder="e.g. AN TECH CLASSES, APEX INSTITUTE"
                    className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-purple-600 rounded text-sm text-slate-900 font-bold outline-none"
                  />
                  <p className="text-[11px] text-slate-500 mt-0.5">Appears as the primary title in test scorecards and PDF printouts.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Subtitle / Exam System Title
                  </label>
                  <input
                    type="text"
                    value={branding.subtitle}
                    onChange={(e) => setBranding({ ...branding, subtitle: e.target.value })}
                    placeholder="e.g. CBT Assessment & Exam System"
                    className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-purple-600 rounded text-sm text-slate-900 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Center / Branch Name
                    </label>
                    <input
                      type="text"
                      value={branding.centerName || ""}
                      onChange={(e) => setBranding({ ...branding, centerName: e.target.value })}
                      placeholder="e.g. Gaya Ji Centre, Main Campus"
                      className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-purple-600 rounded text-sm text-slate-900 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tagline / Motto
                    </label>
                    <input
                      type="text"
                      value={branding.tagline || ""}
                      onChange={(e) => setBranding({ ...branding, tagline: e.target.value })}
                      placeholder="e.g. BUILD • AUTOMATE • INNOVATE"
                      className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-purple-600 rounded text-sm text-slate-900 outline-none"
                    />
                  </div>
                </div>

                {/* Logo Image Section */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    Institute Logo (Shown on Student Scorecard & PDF)
                  </label>

                  {/* Drag & Drop Upload Zone */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                        handleLogoFileChange(e.dataTransfer.files[0]);
                      }
                    }}
                    className="border-2 border-dashed border-slate-300 hover:border-purple-500 rounded-lg p-4 text-center bg-slate-50 transition cursor-pointer"
                  >
                    <input
                      type="file"
                      accept="image/*"
                      id="logo-file-input"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleLogoFileChange(e.target.files[0]);
                        }
                      }}
                    />
                    <label htmlFor="logo-file-input" className="cursor-pointer flex flex-col items-center gap-2">
                      <div className="w-10 h-10 rounded-full bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div className="text-xs font-bold text-slate-800">
                        Click to upload logo or drag & drop image
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Supports PNG, JPG, SVG, WebP (Transparent or White background recommended)
                      </div>
                    </label>
                  </div>

                  {/* Or enter Logo URL */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Or Paste Image URL directly:
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={logoPreview}
                        onChange={(e) => {
                          setLogoPreview(e.target.value);
                          setBranding({ ...branding, logoUrl: e.target.value });
                        }}
                        placeholder="https://example.com/logo.png"
                        className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 font-mono outline-none"
                      />
                      {logoPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setLogoPreview("");
                            setBranding({ ...branding, logoUrl: "" });
                          }}
                          className="px-2.5 py-1 text-xs bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 rounded font-bold cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Header & Scorecard Preview Card */}
            <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-4 flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-purple-600" />
                  <span>Live Scorecard & PDF Header Preview</span>
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                  Real-Time Preview
                </span>
              </div>

              {/* Scorecard Preview Box */}
              <div className="bg-slate-900 text-white rounded-xl p-5 shadow-md space-y-4 border border-slate-800">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 border-b border-slate-800 pb-2 flex items-center justify-between">
                  <span>Student View Header</span>
                  <span className="text-emerald-400">● Live Render</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {logoPreview ? (
                      <div className="w-12 h-12 bg-white rounded-lg p-1 flex items-center justify-center overflow-hidden shrink-0 border border-slate-200 shadow-sm">
                        <img
                          src={logoPreview}
                          alt="Logo Preview"
                          className="max-h-full max-w-full object-contain"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                      </div>
                    ) : (
                      <div className="w-12 h-12 bg-purple-600 rounded-lg flex items-center justify-center font-black text-lg text-white shrink-0">
                        {branding.instituteName.charAt(0) || "A"}
                      </div>
                    )}
                    <div>
                      <div className="font-black text-base sm:text-lg text-white leading-tight">
                        {branding.instituteName || "INSTITUTE NAME"}
                      </div>
                      <div className="text-xs text-purple-300 font-semibold mt-0.5">
                        {branding.subtitle || "CBT Assessment System"}
                        {branding.centerName ? ` • ${branding.centerName}` : ""}
                      </div>
                      {branding.tagline && (
                        <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider mt-0.5">
                          {branding.tagline}
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="text-[10px] font-black uppercase tracking-wider bg-purple-500/30 text-purple-300 border border-purple-400/40 px-2.5 py-1 rounded">
                    Scorecard
                  </span>
                </div>
              </div>

              {/* Printable PDF Header Preview Box */}
              <div className="bg-white border-2 border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 border-b border-slate-100 pb-1.5 flex items-center justify-between">
                  <span>Print / Download PDF Header Preview</span>
                  <Printer className="w-3.5 h-3.5 text-slate-400" />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3">
                    {logoPreview && (
                      <img
                        src={logoPreview}
                        alt="Print Logo"
                        className="max-h-10 max-w-[120px] object-contain rounded"
                      />
                    )}
                    <div>
                      <div className="text-sm font-black text-slate-900 leading-tight">
                        {branding.instituteName || "INSTITUTE NAME"}
                      </div>
                      <div className="text-[11px] text-slate-600 font-medium">
                        {branding.subtitle}
                        {branding.centerName ? ` • ${branding.centerName}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[9px] font-black text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded uppercase">
                      Official Scorecard
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-2 text-[10px] text-slate-400 flex justify-between">
                  <span>Footer: {branding.instituteName} • {branding.centerName || "Examination Centre"} • CBT Evaluation</span>
                  <span>Auto-Generated</span>
                </div>
              </div>

              <div className="mt-auto pt-4">
                <button
                  type="button"
                  onClick={handleSaveBranding}
                  disabled={savingBranding}
                  className="w-full py-3 bg-purple-700 hover:bg-purple-800 active:bg-purple-900 text-white font-bold text-sm rounded-lg shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingBranding ? "Saving Changes..." : "Save Branding Settings"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Material In-App Full Viewer / Preview Modal */}
      {previewMaterial && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
          <div className="w-full max-w-4xl bg-white border border-slate-300 rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  {previewMaterial.fileType === "image" ? (
                    <ImageIcon className="w-4 h-4" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                    {previewMaterial.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium truncate">
                    {previewMaterial.category} • {previewMaterial.batchName} • {previewMaterial.fileName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewMaterial.fileUrl}
                  download={previewMaterial.fileName}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>

                <button
                  onClick={() => setPreviewMaterial(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-200 cursor-pointer transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body: Document Viewer */}
            <div className="p-4 bg-slate-900 flex-1 overflow-auto flex items-center justify-center min-h-[50vh]">
              {previewMaterial.fileType === "image" || previewMaterial.fileUrl.startsWith("data:image/") ? (
                <img
                  src={previewMaterial.fileUrl}
                  alt={previewMaterial.title}
                  className="max-h-[70vh] max-w-full object-contain rounded shadow-lg"
                />
              ) : (
                <iframe
                  src={previewMaterial.fileUrl}
                  title={previewMaterial.title}
                  className="w-full h-[70vh] rounded bg-white border-0 shadow-lg"
                />
              )}
            </div>

            {/* Modal Footer Description */}
            {previewMaterial.description && (
              <div className="px-5 py-3 bg-white border-t border-slate-200 text-xs text-slate-700 font-medium">
                <strong>Notes:</strong> {previewMaterial.description}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Password Reset Modal */}
      {resetPwdModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border border-slate-300 rounded-lg p-6 shadow-xl space-y-4">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Key className="w-4 h-4 text-amber-600" />
              <span>Reset Student Password</span>
            </h3>
            <p className="text-xs text-slate-600 font-medium">
              Set a new password for <strong>{resetPwdModal.studentName}</strong>
            </p>
            <input
              type="text"
              value={newPasswordVal}
              onChange={(e) => setNewPasswordVal(e.target.value)}
              placeholder="Enter new password"
              className="w-full px-3 py-2 bg-white border-2 border-slate-200 focus:border-blue-500 rounded text-sm text-slate-900 outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setResetPwdModal(null)}
                className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleResetPassword}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded shadow-xs cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result Detail Modal */}
      {selectedResultDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-3xl bg-white border border-slate-300 rounded-xl p-5 sm:p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-base sm:text-lg text-slate-900">
                    {selectedResultDetail.studentName}
                  </h3>
                  <span className="font-mono text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {selectedResultDetail.studentCustomId}
                  </span>
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {selectedResultDetail.batchName}
                  </span>
                </div>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  {selectedResultDetail.testTitle} • Score:{" "}
                  <strong className="text-emerald-700 font-bold">{selectedResultDetail.score}</strong> / {selectedResultDetail.maxMarks} •
                  Accuracy: <strong className="text-blue-700 font-bold">{selectedResultDetail.accuracy}%</strong>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportResultToExcel(selectedResultDetail)}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                  title="Download Student Scorecard as Excel"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Excel (.xlsx)</span>
                </button>

                <button
                  onClick={() => printScorecardPDF(selectedResultDetail)}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 font-bold text-xs rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                  title="Print / Save Scorecard as PDF"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-700" />
                  <span>Print PDF</span>
                </button>

                <button
                  onClick={() => setSelectedResultDetail(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 overflow-y-auto pr-1 flex-1">
              {/* Proctoring / Anti-Cheat Violations Log Banner */}
              {(selectedResultDetail.violationCount > 0 || selectedResultDetail.autoSubmittedReason) && (
                <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-lg space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-rose-900 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-rose-600" />
                      <span>Anti-Cheat Proctoring Report: {selectedResultDetail.violationCount || 0} Violation(s) Logged</span>
                    </span>
                    {selectedResultDetail.autoSubmittedReason && (
                      <span className="text-[11px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded">
                        Auto-Submitted: {selectedResultDetail.autoSubmittedReason}
                      </span>
                    )}
                  </div>
                  {selectedResultDetail.violationLogs && selectedResultDetail.violationLogs.length > 0 && (
                    <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-rose-900 bg-white/80 p-2 rounded border border-rose-200">
                      {selectedResultDetail.violationLogs.map((v: any, vIdx: number) => (
                        <div key={vIdx} className="flex items-center justify-between gap-2">
                          <span className="font-bold uppercase">{v.type.replace("_", " ")} {v.detail ? `— ${v.detail}` : ""}</span>
                          <span className="font-mono text-rose-700 shrink-0">{new Date(v.timestamp).toLocaleTimeString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Subject-Wise Accuracy Component */}
              <SubjectWiseAccuracy result={selectedResultDetail} />

              <div className="pt-2">
                <h4 className="text-sm font-black text-slate-900 mb-3 border-b border-slate-200 pb-1.5 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <span>Question-by-Question Evaluation ({selectedResultDetail.questionAnalysis?.length || 0} Questions)</span>
                  </span>
                  {selectedResultDetail.hasSubjective && (
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                      selectedResultDetail.subjectiveEvaluationStatus === "pending"
                        ? "bg-amber-100 text-amber-900 border-amber-300"
                        : "bg-emerald-100 text-emerald-800 border-emerald-300"
                    }`}>
                      {selectedResultDetail.subjectiveEvaluationStatus === "pending"
                        ? "⏳ Subjective Checking Pending"
                        : "✅ Subjective Evaluated"}
                    </span>
                  )}
                </h4>

                <div className="space-y-3">
                  {(selectedResultDetail.questionAnalysis || []).map((q: any) => {
                    const isSubj = q.questionType === "subjective";
                    const qMax = q.maxMarks || selectedResultDetail.positiveMarksPerQ || 5;
                    const gradeState = subjGrades[q.questionNumber] || {
                      marksAwarded: q.marksAwarded || 0,
                      teacherFeedback: q.teacherFeedback || "",
                    };

                    return (
                      <div
                        key={q.questionNumber}
                        className={`p-3.5 rounded-lg border text-xs space-y-2.5 ${
                          isSubj ? "bg-indigo-50/40 border-indigo-200" : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-slate-900 bg-slate-200 px-2 py-0.5 rounded">Q{q.questionNumber}</span>
                            {isSubj && (
                              <span className="font-bold text-[10px] uppercase bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded border border-indigo-200">
                                Subjective • Max {qMax} M
                              </span>
                            )}
                          </div>
                          {isSubj ? (
                            <span
                              className={`font-bold ${
                                q.evaluationStatus === "pending"
                                  ? "text-amber-700"
                                  : q.marksAwarded > 0
                                  ? "text-emerald-700"
                                  : "text-slate-600"
                              }`}
                            >
                              {q.evaluationStatus === "pending"
                                ? "⏳ Pending Teacher Check"
                                : `Evaluated: ${q.marksAwarded} / ${qMax} M`}
                            </span>
                          ) : (
                            <span className={`font-bold ${q.isCorrect ? "text-emerald-700" : q.isAttempted ? "text-red-700" : "text-slate-600"}`}>
                              {q.isBonus
                                ? `★ Bonus (+${q.marksAwarded})`
                                : q.isCorrect
                                ? `✓ Correct (+${q.marksAwarded})`
                                : q.isAttempted
                                ? `✗ Wrong (${q.marksAwarded})`
                                : "Not Attempted (0)"}
                            </span>
                          )}
                        </div>

                        <div className="text-slate-900 font-semibold leading-relaxed whitespace-pre-line">{q.questionText}</div>

                        {isSubj ? (
                          <div className="space-y-2.5">
                            {/* Student Written Answer */}
                            <div className="bg-white p-3 rounded border border-indigo-200 space-y-1">
                              <div className="text-[11px] font-bold text-indigo-900 uppercase">Student Written Answer:</div>
                              {q.studentAnswer ? (
                                <div className="text-slate-800 whitespace-pre-wrap leading-relaxed font-sans">{q.studentAnswer}</div>
                              ) : (
                                <div className="text-slate-400 italic">No typed response submitted</div>
                              )}
                            </div>

                            {/* Uploaded Answer Sheet Photos */}
                            {q.studentAnswerImages && q.studentAnswerImages.length > 0 && (
                              <div className="bg-white p-2.5 rounded border border-indigo-200 space-y-1.5">
                                <div className="text-[11px] font-bold text-indigo-900">
                                  Attached Answer Sheet Photos ({q.studentAnswerImages.length}) — Click to Zoom:
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {q.studentAnswerImages.map((imgUrl: string, imgIdx: number) => (
                                    <button
                                      key={imgIdx}
                                      type="button"
                                      onClick={() => setZoomedAnswerImg(imgUrl)}
                                      className="relative group border border-slate-300 rounded overflow-hidden hover:border-indigo-500 cursor-pointer"
                                    >
                                      <img
                                        src={imgUrl}
                                        alt={`Answer Sheet ${imgIdx + 1}`}
                                        className="h-24 w-24 object-cover"
                                      />
                                      <span className="absolute bottom-1 right-1 bg-slate-900/75 text-white p-1 rounded opacity-80 group-hover:opacity-100">
                                        <Maximize2 className="w-3 h-3" />
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Optional Model Answer */}
                            {q.correctAnswer && (
                              <div className="bg-emerald-50/60 p-2.5 rounded border border-emerald-200 text-emerald-950">
                                <strong className="text-emerald-800">Model Answer / Rubric:</strong>{" "}
                                <span className="whitespace-pre-wrap">{q.correctAnswer}</span>
                              </div>
                            )}

                            {/* Teacher Grading Controls */}
                            <div className="bg-indigo-100/70 p-3 rounded-lg border border-indigo-300 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                              <div>
                                <label className="block text-[11px] font-black text-indigo-950 mb-1">
                                  Award Marks (0 – {qMax})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={qMax}
                                  step={0.5}
                                  value={gradeState.marksAwarded}
                                  onChange={(e) => {
                                    const val = Math.min(qMax, Math.max(0, Number(e.target.value) || 0));
                                    setSubjGrades((prev) => ({
                                      ...prev,
                                      [q.questionNumber]: {
                                        marksAwarded: val,
                                        teacherFeedback: prev[q.questionNumber]?.teacherFeedback ?? gradeState.teacherFeedback,
                                      },
                                    }));
                                  }}
                                  className="w-full px-2.5 py-1.5 bg-white border-2 border-indigo-400 rounded text-sm font-mono font-black text-indigo-950 outline-none"
                                />
                              </div>

                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-black text-indigo-950 mb-1">
                                  Teacher Feedback / Remarks (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={gradeState.teacherFeedback}
                                  onChange={(e) =>
                                    setSubjGrades((prev) => ({
                                      ...prev,
                                      [q.questionNumber]: {
                                        marksAwarded: prev[q.questionNumber]?.marksAwarded ?? gradeState.marksAwarded,
                                        teacherFeedback: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="e.g. Good explanation, missing final unit..."
                                  className="w-full px-2.5 py-1.5 bg-white border border-indigo-300 rounded text-xs text-slate-900 outline-none focus:border-indigo-600"
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-4 text-slate-600 font-mono font-medium bg-white p-2 rounded border border-slate-200">
                            <span>Student Answer: <strong className="text-slate-900">{q.studentAnswer || "—"}</strong></span>
                            <span>Correct Answer: <strong className="text-emerald-700 font-bold">{q.correctAnswer}</strong></span>
                            <span>Marks Awarded: <strong className={q.marksAwarded > 0 ? "text-emerald-700" : q.marksAwarded < 0 ? "text-red-700" : "text-slate-600"}>{q.marksAwarded} M</strong></span>
                          </div>
                        )}

                        {q.solution && (
                          <div className="p-2.5 bg-blue-50/50 rounded text-slate-700 border border-blue-200 font-medium">
                            <strong className="text-blue-900">Solution:</strong> {q.solution}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {selectedResultDetail.hasSubjective && (
              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-indigo-50 p-3 rounded-lg">
                <span className="text-xs font-bold text-indigo-950">
                  Save evaluated marks to update the student's final scorecard, accuracy, and batch ranking.
                </span>
                <button
                  type="button"
                  onClick={handleSaveSubjectiveEvaluation}
                  disabled={savingSubjEval}
                  className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingSubjEval ? "Saving Evaluation..." : "Save Subjective Marks & Update Result"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightbox for Student Handwritten Answer Photo */}
      {zoomedAnswerImg && (
        <div
          onClick={() => setZoomedAnswerImg(null)}
          className="fixed inset-0 z-[60] bg-slate-950/90 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomedAnswerImg(null)}
              className="absolute -top-3 -right-3 bg-white text-slate-900 rounded-full p-1.5 shadow-lg hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomedAnswerImg}
              alt="Answer Sheet Full View"
              className="max-h-[85vh] max-w-full object-contain rounded-lg border-2 border-white shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Safe In-App Delete Confirmation Modal (Iframe & Mobile Compatible) */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-300 rounded-xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-red-100 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-black text-slate-950">
                  Delete {deleteModal.type === "test" ? "Test" : deleteModal.type === "batch" ? "Batch" : "Student"}?
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  This record will be permanently deleted from the database.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !deleting && setDeleteModal(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer transition"
                disabled={deleting}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 space-y-1.5">
              <div className="font-bold text-slate-900 text-sm">{deleteModal.title}</div>
              {deleteModal.subtitle && (
                <div className="text-slate-500 font-medium text-[11px]">{deleteModal.subtitle}</div>
              )}
              {deleteModal.type === "test" && (
                <div className="p-2 bg-red-50/80 border border-red-200/80 rounded text-[11px] text-red-700 font-semibold leading-relaxed">
                  ⚠️ Note: All student attempts, leaderboard scores, and question logs for this test will also be deleted.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModal(null)}
                disabled={deleting}
                className="px-4 py-2 bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-700 border border-slate-300 font-bold text-xs rounded-lg cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs rounded-lg shadow-sm cursor-pointer transition flex items-center gap-1.5 disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Permanently</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* ANSWER KEY CORRECTION & MARKING SCHEME MODAL */}
      {/* ==================================================== */}
      {akModalTest && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
          <div className="w-full max-w-5xl bg-white border border-slate-300 rounded-xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded font-bold text-xs flex items-center gap-1">
                    <Key className="w-3.5 h-3.5 text-amber-700" />
                    <span>Answer Key Correction & Re-evaluate</span>
                  </span>
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {akModalTest.subject}
                  </span>
                  <span className="text-xs text-slate-600 font-medium">
                    Batch: <strong className="text-slate-900">{akModalTest.batchName}</strong>
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-slate-950">
                  {akModalTest.title}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Update correct options, integer answers, or declare bonus questions. Saving will{" "}
                  <strong className="text-emerald-700 font-bold">
                    instantly re-evaluate all {results.filter((r) => r.testId === akModalTest.id).length} student results & batch rankings
                  </strong>.
                </p>
              </div>

              <button
                type="button"
                onClick={() => !akSaving && setAkModalTest(null)}
                disabled={akSaving}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded hover:bg-slate-200 cursor-pointer transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Sub-header: Marking Scheme & Quick Shorthand Key Bar */}
            <div className="p-4 bg-slate-100/90 border-b border-slate-200 space-y-3 shrink-0">
              {/* Marking Scheme Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <label className="font-bold text-slate-700">Correct (+ Marks):</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={akPosMarks}
                      onChange={(e) => setAkPosMarks(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-16 px-2 py-1 bg-white border border-slate-300 rounded font-bold text-emerald-700 text-center outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="font-bold text-slate-700">Wrong (- Marks):</label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={akNegMarks}
                      onChange={(e) => setAkNegMarks(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-16 px-2 py-1 bg-white border border-slate-300 rounded font-bold text-red-700 text-center outline-none focus:border-red-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="font-bold text-slate-700">Blank/Unattempted:</label>
                    <input
                      type="number"
                      step="0.25"
                      value={akUnattemptMarks}
                      onChange={(e) => setAkUnattemptMarks(parseFloat(e.target.value) || 0)}
                      className="w-16 px-2 py-1 bg-white border border-slate-300 rounded font-bold text-slate-700 text-center outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="text-xs text-slate-600 font-medium">
                  Total Questions: <strong className="text-slate-900">{akQuestions.length}</strong> • Max Marks:{" "}
                  <strong className="text-blue-700 font-bold">{akQuestions.length * akPosMarks}</strong>
                </div>
              </div>

              {/* Shorthand Key Quick Paste Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-700 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-600" />
                    <span>Quick Shorthand Key Input (e.g. 1-A 2-B 3-C 4-12.5 5-BONUS)</span>
                  </span>
                  <span className="text-slate-500">Separators: space, comma, semicolon</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={akShorthandInput}
                    onChange={(e) => setAkShorthandInput(e.target.value)}
                    placeholder="e.g. 1-A 2-C 3-D 4-B 5-15 6-BONUS"
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-300 focus:border-amber-500 rounded text-xs font-mono text-slate-900 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyShorthandKeys}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded shadow-xs cursor-pointer shrink-0"
                  >
                    Apply Key
                  </button>
                </div>
              </div>

              {/* Filters & Search in modal */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <span className="text-slate-500 text-[11px] mr-1">Filter:</span>
                  {(["ALL", "MCQ", "INTEGER", "BONUS"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setAkTypeFilter(tab)}
                      className={`px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer ${
                        akTypeFilter === tab
                          ? "bg-slate-900 text-white shadow-xs"
                          : "bg-white text-slate-600 border border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {tab === "ALL" ? `All (${akQuestions.length})` : tab}
                    </button>
                  ))}
                </div>

                <div className="relative w-48 sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={akSearchFilter}
                    onChange={(e) => setAkSearchFilter(e.target.value)}
                    placeholder="Search question text..."
                    className="w-full pl-8 pr-2.5 py-1 bg-white border border-slate-300 focus:border-blue-500 rounded text-xs text-slate-900 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Modal Body: Question Answer Key List */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3 bg-slate-50">
              {akQuestions
                .filter((q) => {
                  if (akTypeFilter === "MCQ" && q.questionType === "integer") return false;
                  if (akTypeFilter === "INTEGER" && q.questionType !== "integer") return false;
                  if (akTypeFilter === "BONUS" && !q.isBonus) return false;
                  if (akSearchFilter.trim()) {
                    const query = akSearchFilter.toLowerCase();
                    return (
                      q.questionText.toLowerCase().includes(query) ||
                      String(q.questionNumber).includes(query) ||
                      q.correctAnswer.toLowerCase().includes(query)
                    );
                  }
                  return true;
                })
                .map((q) => {
                  const isInteger = q.questionType === "integer";
                  return (
                    <div
                      key={q.questionNumber}
                      className={`p-4 bg-white border-2 rounded-xl transition space-y-3 ${
                        q.isBonus
                          ? "border-amber-400 bg-amber-50/40"
                          : q.correctAnswer
                          ? "border-slate-200 hover:border-slate-300"
                          : "border-red-300 bg-red-50/20"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-md bg-slate-900 text-white font-black text-xs flex items-center justify-center">
                            Q{q.questionNumber}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                              isInteger
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {isInteger ? "Integer / Numerical" : "Multiple Choice (MCQ)"}
                          </span>
                          {q.isBonus && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500 text-white flex items-center gap-1 shadow-2xs">
                              <Sparkles className="w-3 h-3" />
                              <span>Bonus / Dropped (+{akPosMarks} to All)</span>
                            </span>
                          )}
                        </div>

                        {/* Bonus / Drop toggle button */}
                        <button
                          type="button"
                          onClick={() => {
                            setAkQuestions((prev) =>
                              prev.map((item) =>
                                item.questionNumber === q.questionNumber
                                  ? { ...item, isBonus: !item.isBonus }
                                  : item
                              )
                            );
                          }}
                          className={`px-2.5 py-1 text-xs font-bold rounded border transition cursor-pointer flex items-center gap-1 ${
                            q.isBonus
                              ? "bg-amber-600 hover:bg-amber-700 text-white border-amber-600"
                              : "bg-white hover:bg-amber-50 text-amber-800 border-amber-300"
                          }`}
                          title="If this question was invalid/disputed, mark as Bonus so all students get full marks"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>{q.isBonus ? "Bonus Active" : "Declare Bonus"}</span>
                        </button>
                      </div>

                      {/* Question Text & Image */}
                      <div className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                        {q.questionText || <span className="text-slate-400 italic">No question text</span>}
                      </div>

                      {q.imageUrl && (
                        <div className="p-2 bg-slate-100 rounded-lg border border-slate-200 inline-block max-w-sm">
                          <img
                            src={q.imageUrl}
                            alt={`Q${q.questionNumber} Diagram`}
                            className="max-h-36 object-contain rounded"
                          />
                        </div>
                      )}

                      {/* Answer Key Editor */}
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-bold text-slate-700">Correct Answer:</span>

                          {!isInteger ? (
                            /* MCQ Options A, B, C, D */
                            <div className="flex items-center gap-1.5">
                              {(["A", "B", "C", "D"] as const).map((opt) => {
                                const isSelected = q.correctAnswer === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                      setAkQuestions((prev) =>
                                        prev.map((item) =>
                                          item.questionNumber === q.questionNumber
                                            ? { ...item, correctAnswer: opt }
                                            : item
                                        )
                                      );
                                    }}
                                    className={`w-9 h-8 rounded-lg font-black text-xs transition cursor-pointer border flex items-center justify-center ${
                                      isSelected
                                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs ring-2 ring-emerald-300"
                                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:border-slate-400"
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            /* Integer Input */
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={q.correctAnswer}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setAkQuestions((prev) =>
                                    prev.map((item) =>
                                      item.questionNumber === q.questionNumber
                                        ? { ...item, correctAnswer: val }
                                        : item
                                    )
                                  );
                                }}
                                placeholder="e.g. 5 or -12.5"
                                className="w-32 px-3 py-1.5 bg-white border-2 border-slate-300 focus:border-purple-500 rounded font-mono font-bold text-sm text-purple-900 outline-none"
                              />
                            </div>
                          )}
                        </div>

                        {/* Options preview for MCQ */}
                        {!isInteger && q.options && (
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-2">
                            {Object.entries(q.options).map(([k, v]) => (
                              <span
                                key={k}
                                className={`px-2 py-0.5 rounded ${
                                  q.correctAnswer === k
                                    ? "bg-emerald-100 text-emerald-900 font-bold border border-emerald-300"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {k}: {v ? String(v).slice(0, 25) : "—"}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-600 font-medium">
                Answered Keys:{" "}
                <strong className="text-emerald-700">
                  {akQuestions.filter((q) => q.correctAnswer || q.isBonus).length}
                </strong>{" "}
                / {akQuestions.length} questions •{" "}
                <span className="text-amber-700 font-bold">
                  {akQuestions.filter((q) => q.isBonus).length} Bonus
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => !akSaving && setAkModalTest(null)}
                  disabled={akSaving}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs rounded-lg cursor-pointer transition"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSaveAnswerKeyAndRecheck}
                  disabled={akSaving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-black text-xs rounded-lg shadow-sm cursor-pointer transition flex items-center gap-2 disabled:opacity-60"
                >
                  {akSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Re-scoring Submissions...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      <span>
                        Save Key & Re-evaluate Results ({results.filter((r) => r.testId === akModalTest.id).length})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* RECHECK & SCORE RE-EVALUATION SUMMARY REPORT MODAL */}
      {/* ==================================================== */}
      {recheckSummaryModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in zoom-in-95 duration-150">
          <div className="w-full max-w-3xl bg-white border border-slate-300 rounded-xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
            {/* Report Header */}
            <div className="px-5 py-4 bg-emerald-600 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <CheckCircle className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black leading-snug">
                    Test Submissions Rechecked & Evaluated!
                  </h3>
                  <p className="text-xs text-emerald-100 font-medium">
                    {recheckSummaryModal.testTitle} • {recheckSummaryModal.recheckedCount} student submission(s) re-evaluated
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRecheckSummaryModal(null)}
                className="text-white/80 hover:text-white p-1.5 rounded hover:bg-white/10 cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Score Delta Summary Stats */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-3 gap-3 text-center shrink-0">
              <div className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Submissions</div>
                <div className="text-lg font-black text-slate-900">{recheckSummaryModal.recheckedCount}</div>
              </div>

              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg shadow-2xs">
                <div className="text-[11px] font-bold text-emerald-700 uppercase flex items-center justify-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  <span>Score Increased</span>
                </div>
                <div className="text-lg font-black text-emerald-800">
                  {recheckSummaryModal.changes.filter((c) => c.scoreDelta > 0).length}
                </div>
              </div>

              <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg shadow-2xs">
                <div className="text-[11px] font-bold text-red-700 uppercase flex items-center justify-center gap-1">
                  <TrendingDown className="w-3 h-3" />
                  <span>Score Decreased</span>
                </div>
                <div className="text-lg font-black text-red-800">
                  {recheckSummaryModal.changes.filter((c) => c.scoreDelta < 0).length}
                </div>
              </div>
            </div>

            {/* Student Comparison List */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2.5">
              {recheckSummaryModal.changes.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <p className="text-sm font-bold text-slate-800">No Student Submissions Found</p>
                  <p className="text-xs text-slate-500 font-medium">
                    The answer key was updated for all future student attempts.
                  </p>
                </div>
              ) : (
                recheckSummaryModal.changes.map((c) => (
                  <div
                    key={c.studentId}
                    className="p-3.5 bg-white border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300 transition"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm text-slate-900">{c.studentName}</span>
                        <span className="font-mono text-xs text-slate-600">({c.studentCustomId})</span>
                        <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {c.batchName}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-medium">
                        Accuracy: {c.oldAccuracy}% ➔ <strong className="text-slate-800">{c.newAccuracy}%</strong> •
                        Percentage: {c.oldPercentage}% ➔ <strong className="text-slate-800">{c.newPercentage}%</strong>
                      </div>
                    </div>

                    {/* Score comparison pill */}
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-xs text-slate-500 font-medium">Score</div>
                        <div className="font-mono font-black text-sm text-slate-800">
                          <span className="line-through text-slate-400 mr-1.5">{c.oldScore}</span>
                          <span className="text-slate-950 font-bold">{c.newScore}</span>
                        </div>
                      </div>

                      <div
                        className={`px-3 py-1.5 rounded-lg font-black text-xs flex items-center gap-1 shrink-0 ${
                          c.scoreDelta > 0
                            ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                            : c.scoreDelta < 0
                            ? "bg-red-100 text-red-900 border border-red-300"
                            : "bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        {c.scoreDelta > 0 ? (
                          <>
                            <ArrowUp className="w-3.5 h-3.5 text-emerald-700" />
                            <span>+{c.scoreDelta} Marks</span>
                          </>
                        ) : c.scoreDelta < 0 ? (
                          <>
                            <ArrowDown className="w-3.5 h-3.5 text-red-700" />
                            <span>{c.scoreDelta} Marks</span>
                          </>
                        ) : (
                          <>
                            <Minus className="w-3.5 h-3.5 text-slate-400" />
                            <span>No Change</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setRecheckSummaryModal(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg shadow-sm cursor-pointer transition"
              >
                Close Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Document / PDF Viewer Modal */}
      <DocumentViewerModal
        material={previewMaterial}
        onClose={() => setPreviewMaterial(null)}
      />
    </div>
  );
};
