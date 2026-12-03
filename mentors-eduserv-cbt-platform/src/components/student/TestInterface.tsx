import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  CheckCircle2,
  AlertTriangle,
  Send,
  X,
  LayoutGrid,
  RotateCcw,
  Check,
  Hash,
  Delete as DeleteIcon,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  PenLine,
  Camera,
  Trash2,
  Lock,
  EyeOff,
} from "lucide-react";
import { api } from "../../lib/api";
import { TestResult, ViolationLog } from "../../types";
import { Logo } from "../Logo";

interface TestInterfaceProps {
  testId: string;
  onFinishTest: (result: TestResult) => void;
  onExit: () => void;
}

/**
 * Compresses an image File into a crisp, lightweight JPEG Data URL for subjective answer uploads
 */
async function compressAnswerImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(ev.target?.result as string);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = ev.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export const TestInterface: React.FC<TestInterfaceProps> = ({
  testId,
  onFinishTest,
  onExit,
}) => {
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [testData, setTestData] = useState<any>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [answerImages, setAnswerImages] = useState<Record<number, string[]>>({});
  const [markedForReview, setMarkedForReview] = useState<number[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showPaletteDrawer, setShowPaletteDrawer] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Full-Screen & Anti-Cheat Proctoring State
  const [hasEnteredExam, setHasEnteredExam] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [violationCount, setViolationCount] = useState(0);
  const [violationLogs, setViolationLogs] = useState<ViolationLog[]>([]);
  const [violationAlert, setViolationAlert] = useState<{
    type: ViolationLog["type"];
    detail: string;
    count: number;
  } | null>(null);
  const [securityToast, setSecurityToast] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const rootContainerRef = useRef<HTMLDivElement | null>(null);
  const usedNativeFullscreenRef = useRef<boolean>(false);
  const isUploadingFileRef = useRef<boolean>(false);
  const lastViolationAtRef = useRef<number>(0);
  const isSubmittingRef = useRef<boolean>(false);

  // Refs to hold latest state for async auto-submit callbacks
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const answerImagesRef = useRef(answerImages);
  answerImagesRef.current = answerImages;
  const violationCountRef = useRef(violationCount);
  violationCountRef.current = violationCount;
  const violationLogsRef = useRef(violationLogs);
  violationLogsRef.current = violationLogs;

  const showSecurityNotice = useCallback((msg: string) => {
    setSecurityToast(msg);
    setTimeout(() => {
      setSecurityToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const exitNativeFullscreen = useCallback(() => {
    try {
      const doc = document as any;
      if (doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement) {
        if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      }
    } catch {}
  }, []);

  const requestNativeFullscreen = useCallback(async () => {
    try {
      const el = (rootContainerRef.current || document.documentElement) as any;
      if (el.requestFullscreen) {
        await el.requestFullscreen();
        usedNativeFullscreenRef.current = true;
        setIsFullscreen(true);
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        usedNativeFullscreenRef.current = true;
        setIsFullscreen(true);
      } else if (el.mozRequestFullScreen) {
        await el.mozRequestFullScreen();
        usedNativeFullscreenRef.current = true;
        setIsFullscreen(true);
      }
    } catch {
      // Fallback: iframe or browser blocked native fullscreen API; strict fixed-viewport overlay remains active
      usedNativeFullscreenRef.current = false;
      setIsFullscreen(false);
    }
  }, []);

  // Final Submit Helper (manual, timer expiry, or violation auto-submit)
  const handleFinalSubmit = useCallback(
    async (autoSubmittedReason?: string) => {
      if (!attemptId || isSubmittingRef.current) return;
      try {
        isSubmittingRef.current = true;
        setSubmitting(true);
        setShowSubmitModal(false);
        setViolationAlert(null);
        exitNativeFullscreen();

        const result = await api.submitTest(attemptId, answersRef.current, {
          finalAnswerImages: answerImagesRef.current,
          violationCount: violationCountRef.current,
          violationLogs: violationLogsRef.current,
          autoSubmittedReason,
        });
        onFinishTest(result);
      } catch (err: any) {
        isSubmittingRef.current = false;
        setError(err.message || "Failed to submit test. Please retry.");
        setSubmitting(false);
      }
    },
    [attemptId, onFinishTest, exitNativeFullscreen]
  );

  // Load attempt
  useEffect(() => {
    let mounted = true;
    async function loadTest() {
      try {
        setLoading(true);
        setError(null);
        const data = await api.startTest(testId);
        if (!mounted) return;

        setAttemptId(data.attemptId);
        setTestData(data.test);
        setAnswers(data.answers || {});
        setAnswerImages(data.answerImages || {});
        setMarkedForReview(data.markedForReview || []);
        setViolationCount(data.violationCount || 0);
        setRemainingSeconds(data.remainingSeconds);

        // If strictFullscreen is explicitly disabled, enter directly
        if (data.test?.strictFullscreen === false) {
          setHasEnteredExam(true);
        }

        if (data.remainingSeconds <= 0) {
          isSubmittingRef.current = true;
          const result = await api.submitTest(data.attemptId, data.answers || {}, {
            finalAnswerImages: data.answerImages || {},
            violationCount: data.violationCount || 0,
            autoSubmittedReason: "Time expired",
          });
          if (mounted) onFinishTest(result);
        }
      } catch (err: any) {
        if (!mounted) return;
        setError(err.message || "Failed to initialize test");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadTest();
    return () => {
      mounted = false;
      if (timerRef.current) clearInterval(timerRef.current);
      exitNativeFullscreen();
    };
  }, [testId, exitNativeFullscreen, onFinishTest]);

  // Timer interval countdown (runs once exam has been entered or even during active attempt)
  useEffect(() => {
    if (remainingSeconds <= 0 || loading || submitting) return;

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleFinalSubmit("Time expired");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [remainingSeconds, loading, submitting, handleFinalSubmit]);

  // Anti-Cheat Violation Recorder
  const recordViolation = useCallback(
    (type: ViolationLog["type"], detail: string) => {
      if (!testData || testData.strictFullscreen === false || !hasEnteredExam || isSubmittingRef.current) return;

      const nowMs = Date.now();
      // Debounce rapid duplicate events (e.g. blur + visibilitychange firing together)
      if (nowMs - lastViolationAtRef.current < 1200) return;
      lastViolationAtRef.current = nowMs;

      const nextCount = violationCountRef.current + 1;
      const newLog: ViolationLog = {
        type,
        timestamp: new Date().toISOString(),
        detail,
      };
      const updatedLogs = [...violationLogsRef.current, newLog];

      setViolationCount(nextCount);
      setViolationLogs(updatedLogs);
      violationCountRef.current = nextCount;
      violationLogsRef.current = updatedLogs;

      // Immediately sync violation count to backend
      if (attemptId) {
        api
          .saveAnswers(attemptId, answersRef.current, markedForReview, {
            answerImages: answerImagesRef.current,
            violationCount: nextCount,
            violationLogs: updatedLogs,
          })
          .catch(() => {});
      }

      const maxViolations = testData.maxViolations ?? 3;
      if (maxViolations > 0 && nextCount >= maxViolations) {
        handleFinalSubmit(`Auto-submitted due to ${nextCount} proctoring violations (${detail})`);
      } else {
        setViolationAlert({ type, detail, count: nextCount });
      }
    },
    [testData, hasEnteredExam, attemptId, markedForReview, handleFinalSubmit]
  );

  // Full-Screen, Tab-Switch, Window-Blur & Keyboard Anti-Cheat Listeners
  useEffect(() => {
    if (!hasEnteredExam || !testData || testData.strictFullscreen === false || submitting) return;

    const handleFullscreenChange = () => {
      const doc = document as any;
      const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement;
      const nowFs = Boolean(fsEl);
      setIsFullscreen(nowFs);

      if (usedNativeFullscreenRef.current && !nowFs && !isSubmittingRef.current) {
        recordViolation("fullscreen_exit", "Exited Full-Screen Mode during active examination");
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && !isUploadingFileRef.current && !isSubmittingRef.current) {
        recordViolation("tab_switch", "Switched browser tab or minimized window");
      }
    };

    const handleWindowBlur = () => {
      if (!isUploadingFileRef.current && !isSubmittingRef.current && !document.hidden) {
        recordViolation("window_blur", "Moved focus outside the examination window");
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTextAreaOrInput =
        target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT");

      // Block DevTools / View Source / Print / Save shortcuts
      if (
        e.key === "F12" ||
        e.key === "PrintScreen" ||
        ((e.ctrlKey || e.metaKey) &&
          e.shiftKey &&
          ["I", "J", "C", "i", "j", "c"].includes(e.key)) ||
        ((e.ctrlKey || e.metaKey) && ["u", "U", "p", "P", "s", "S"].includes(e.key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        showSecurityNotice("Developer tools, printing, and screenshot shortcuts are blocked!");
        return;
      }

      // Block Copy / Cut / Paste everywhere (including inside subjective textarea to prevent external paste)
      if ((e.ctrlKey || e.metaKey) && ["c", "v", "x", "C", "V", "X"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        showSecurityNotice("Copy / Cut / Paste is disabled during the examination!");
        return;
      }

      // Block Ctrl+A outside inputs
      if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A") && !isTextAreaOrInput) {
        e.preventDefault();
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isSubmittingRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasEnteredExam, testData, submitting, recordViolation, showSecurityNotice]);

  // Debounced auto-save function
  const triggerAutoSave = (
    newAnswers: Record<number, string>,
    newMarked: number[],
    newImages?: Record<number, string[]>
  ) => {
    if (!attemptId) return;
    setSaveStatus("saving");
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await api.saveAnswers(attemptId, newAnswers, newMarked, {
          answerImages: newImages ?? answerImagesRef.current,
          violationCount: violationCountRef.current,
          violationLogs: violationLogsRef.current,
        });
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    }, 450);
  };

  const handleSelectOption = (optionKey: string) => {
    if (!testData) return;
    const qNum = testData.questions[currentIdx].questionNumber;
    const newAnswers = { ...answers, [qNum]: optionKey };
    setAnswers(newAnswers);
    triggerAutoSave(newAnswers, markedForReview);
  };

  const handleNumericInput = (val: string) => {
    if (!testData) return;
    const qNum = testData.questions[currentIdx].questionNumber;
    const newAnswers = { ...answers, [qNum]: val };
    setAnswers(newAnswers);
    triggerAutoSave(newAnswers, markedForReview);
  };

  const handleSubjectiveTextChange = (val: string) => {
    if (!testData) return;
    const qNum = testData.questions[currentIdx].questionNumber;
    const newAnswers = { ...answers, [qNum]: val };
    setAnswers(newAnswers);
    triggerAutoSave(newAnswers, markedForReview);
  };

  const handleSubjectivePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    isUploadingFileRef.current = false;
    const files = e.target.files;
    if (!files || files.length === 0 || !testData) return;

    const qNum = testData.questions[currentIdx].questionNumber;
    const existing = answerImages[qNum] || [];
    if (existing.length >= 3) {
      showSecurityNotice("Maximum 3 answer sheet photos allowed per question.");
      return;
    }

    try {
      setUploadingPhoto(true);
      const remainingSlots = 3 - existing.length;
      const toProcess: File[] = Array.from(files as FileList).slice(0, remainingSlots);
      const compressedList: string[] = [];
      for (const file of toProcess) {
        if (!file.type.startsWith("image/")) continue;
        const compressed = await compressAnswerImage(file);
        compressedList.push(compressed);
      }

      if (compressedList.length > 0) {
        const updatedImgs = {
          ...answerImages,
          [qNum]: [...existing, ...compressedList],
        };
        setAnswerImages(updatedImgs);
        triggerAutoSave(answers, markedForReview, updatedImgs);
      }
    } catch {
      showSecurityNotice("Failed to attach image. Please try another photo.");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleRemoveSubjectivePhoto = (qNum: number, imgIdx: number) => {
    const existing = answerImages[qNum] || [];
    const nextList = existing.filter((_, idx) => idx !== imgIdx);
    const updatedImgs = { ...answerImages };
    if (nextList.length > 0) {
      updatedImgs[qNum] = nextList;
    } else {
      delete updatedImgs[qNum];
    }
    setAnswerImages(updatedImgs);
    triggerAutoSave(answers, markedForReview, updatedImgs);
  };

  const handleKeypadPress = (key: string) => {
    if (!testData) return;
    const qNum = testData.questions[currentIdx].questionNumber;
    const currentVal = String(answers[qNum] || "");

    let newVal = currentVal;
    if (key === "CLEAR") {
      newVal = "";
    } else if (key === "BACK") {
      newVal = currentVal.slice(0, -1);
    } else if (key === "-") {
      if (currentVal.startsWith("-")) {
        newVal = currentVal.slice(1);
      } else {
        newVal = "-" + currentVal;
      }
    } else if (key === ".") {
      if (!currentVal.includes(".")) {
        newVal = currentVal === "" ? "0." : currentVal + ".";
      }
    } else {
      newVal = currentVal + key;
    }

    const newAnswers = { ...answers, [qNum]: newVal };
    setAnswers(newAnswers);
    triggerAutoSave(newAnswers, markedForReview);
  };

  const handleClearResponse = () => {
    if (!testData) return;
    const qNum = testData.questions[currentIdx].questionNumber;
    const newAnswers = { ...answers };
    delete newAnswers[qNum];
    const newImages = { ...answerImages };
    delete newImages[qNum];
    setAnswers(newAnswers);
    setAnswerImages(newImages);
    triggerAutoSave(newAnswers, markedForReview, newImages);
  };

  const handleToggleMarkForReview = () => {
    if (!testData) return;
    const qNum = testData.questions[currentIdx].questionNumber;
    let newMarked = [...markedForReview];
    if (newMarked.includes(qNum)) {
      newMarked = newMarked.filter((n) => n !== qNum);
    } else {
      newMarked.push(qNum);
    }
    setMarkedForReview(newMarked);
    triggerAutoSave(answers, newMarked);
  };

  const handleNext = () => {
    if (testData && currentIdx < testData.questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  const formatTimer = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-900">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-lg font-bold text-white">Starting Secure CBT Environment...</h2>
        <p className="text-xs text-slate-400 mt-1">Preparing anti-cheat full-screen exam room</p>
      </div>
    );
  }

  if (error || !testData) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-slate-900 border border-slate-800 rounded-xl text-center">
        <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-bold text-white">Unable to Load Test</h2>
        <p className="text-xs text-slate-400 mt-2 mb-4">{error || "Test not available"}</p>
        <button
          onClick={onExit}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const strictMode = testData.strictFullscreen !== false;
  const maxViolations = testData.maxViolations ?? 3;

  // Helper to check if a question is answered (text OR subjective images)
  const isQuestionAnswered = (qNum: number) => {
    const hasText = answers[qNum] !== undefined && String(answers[qNum]).trim() !== "";
    const hasImgs = Array.isArray(answerImages[qNum]) && answerImages[qNum].length > 0;
    return hasText || hasImgs;
  };

  const currentQuestion = testData.questions[currentIdx];
  const qNumber = currentQuestion.questionNumber;
  const qType: "mcq" | "integer" | "subjective" =
    currentQuestion.questionType === "subjective"
      ? "subjective"
      : currentQuestion.questionType === "integer"
      ? "integer"
      : "mcq";
  const isInteger = qType === "integer";
  const isSubjective = qType === "subjective";
  const qMaxMarks = currentQuestion.maxMarks || testData.positiveMarks;
  const selectedOption = answers[qNumber];
  const currentSubjImages = answerImages[qNumber] || [];
  const isMarked = markedForReview.includes(qNumber);

  // Statistics for submission modal & palette
  const answeredCount = testData.questions.filter((q: any) => isQuestionAnswered(q.questionNumber)).length;
  const unansweredCount = testData.questions.length - answeredCount;
  const markedCount = markedForReview.length;

  const isLowTime = remainingSeconds < 300;
  const isCriticalTime = remainingSeconds < 60;

  // Word & character counts for subjective answer
  const subjectiveText = String(selectedOption || "");
  const subjectiveWordCount = subjectiveText.trim()
    ? subjectiveText.trim().split(/\s+/).length
    : 0;

  return (
    <div
      ref={rootContainerRef}
      onContextMenu={(e) => {
        if (strictMode && hasEnteredExam) {
          e.preventDefault();
          showSecurityNotice("Right-click is disabled during examination!");
        }
      }}
      onCopy={(e) => {
        if (strictMode && hasEnteredExam) {
          e.preventDefault();
          showSecurityNotice("Copying exam content is disabled!");
        }
      }}
      onCut={(e) => {
        if (strictMode && hasEnteredExam) {
          e.preventDefault();
        }
      }}
      onPaste={(e) => {
        if (strictMode && hasEnteredExam) {
          e.preventDefault();
          showSecurityNotice("Pasting external content is disabled!");
        }
      }}
      className="fixed inset-0 z-50 bg-[#f1f5f9] text-slate-800 flex flex-col overflow-y-auto pb-24 sm:pb-20 select-none"
    >
      {/* ==================================================== */}
      {/* FULL-SCREEN LAUNCH GATE (BEFORE QUESTIONS ARE SHOWN) */}
      {/* ==================================================== */}
      {strictMode && !hasEnteredExam && (
        <div className="fixed inset-0 z-[70] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white border-2 border-slate-300 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
              <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  Proctored Full-Screen Exam
                </span>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1 leading-tight">
                  {testData.title}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-center text-xs">
              <div>
                <div className="text-slate-500 font-bold uppercase text-[10px]">Questions</div>
                <div className="text-base font-black text-slate-900">{testData.questions.length}</div>
              </div>
              <div className="border-x border-slate-200">
                <div className="text-slate-500 font-bold uppercase text-[10px]">Duration</div>
                <div className="text-base font-black text-blue-700">{testData.durationMinutes} Mins</div>
              </div>
              <div>
                <div className="text-slate-500 font-bold uppercase text-[10px]">Time Left</div>
                <div className="text-base font-black text-red-700 font-mono">{formatTimer(remainingSeconds)}</div>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-2.5 text-xs text-amber-950">
              <div className="font-black text-sm flex items-center gap-1.5 text-amber-900">
                <Lock className="w-4 h-4 text-amber-700" />
                <span>Anti-Cheating Rules (Important):</span>
              </div>
              <ul className="space-y-1.5 list-disc pl-5 font-medium leading-relaxed">
                <li>
                  Exam will run strictly in <strong>Full-Screen Mode</strong>. Do not press <code className="bg-amber-100 px-1 rounded font-bold">Esc</code> or exit full-screen.
                </li>
                <li>
                  <strong>Tab Switching / Minimizing</strong> or opening another window/app is monitored and logged automatically.
                </li>
                <li>
                  <strong>Copy, Paste, Right-Click &amp; Shortcuts</strong> are blocked throughout the test.
                </li>
                {maxViolations > 0 && (
                  <li className="text-red-800 font-bold">
                    After {maxViolations} violations, your test will be automatically submitted!
                  </li>
                )}
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  exitNativeFullscreen();
                  onExit();
                }}
                className="sm:w-1/3 py-3 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm rounded-xl border border-slate-300 transition cursor-pointer"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={async () => {
                  await requestNativeFullscreen();
                  setHasEnteredExam(true);
                }}
                id="btn-enter-fullscreen-exam"
                className="sm:w-2/3 py-3 px-5 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-black text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
                <span>Enable Full-Screen &amp; Start Test</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* ANTI-CHEAT VIOLATION LOCKOUT OVERLAY */}
      {/* ==================================================== */}
      {violationAlert && hasEnteredExam && !submitting && (
        <div className="fixed inset-0 z-[80] bg-red-950/95 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border-4 border-red-500 rounded-2xl p-6 shadow-2xl text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-red-100 border-2 border-red-300 text-red-600 flex items-center justify-center mx-auto animate-bounce">
              <ShieldAlert className="w-9 h-9" />
            </div>

            <div className="space-y-1">
              <span className="inline-block px-3 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-black uppercase tracking-wider border border-red-300">
                Anti-Cheat Warning {violationAlert.count}
                {maxViolations > 0 ? ` of ${maxViolations}` : ""}
              </span>
              <h2 className="text-xl font-black text-slate-900 pt-1">
                Proctoring Violation Detected!
              </h2>
              <p className="text-xs sm:text-sm text-red-700 font-bold">
                {violationAlert.detail}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 font-medium leading-relaxed">
              <div className="flex items-center justify-center gap-1.5 font-bold text-slate-900 mb-1">
                <EyeOff className="w-4 h-4 text-slate-600" />
                <span>Questions are hidden for security</span>
              </div>
              {maxViolations > 0 ? (
                <p>
                  You have{" "}
                  <strong className="text-red-700">
                    {Math.max(0, maxViolations - violationAlert.count)}
                  </strong>{" "}
                  warning(s) remaining. Further violations will auto-submit your test immediately.
                </p>
              ) : (
                <p>
                  This incident has been recorded on your scorecard for the administrator.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={async () => {
                setViolationAlert(null);
                await requestNativeFullscreen();
              }}
              className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-black text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Re-Enter Full-Screen &amp; Resume Test</span>
            </button>
          </div>
        </div>
      )}

      {/* Security Notice Floating Toast */}
      {securityToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[75] bg-red-600 text-white px-4 py-2 rounded-lg shadow-xl text-xs font-bold flex items-center gap-2 border border-red-400 animate-bounce">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{securityToast}</span>
        </div>
      )}

      {/* Top Fixed CBT Header */}
      <header className="bg-white border-b-2 border-slate-900 sticky top-0 z-30 px-3 sm:px-6 py-2.5 shadow-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          {/* Institute & Test Title */}
          <div className="min-w-0 flex-1 flex items-center gap-2.5">
            <Logo size="xs" />
            <div className="min-w-0 truncate">
              <div className="text-[10px] sm:text-xs font-black text-slate-950 uppercase tracking-tight truncate font-sans">
                AN <span className="text-sky-600">TECH</span> CBT
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-700 truncate">
                {testData.title}
              </div>
            </div>
          </div>

          {/* Proctoring Security Status Pill */}
          {strictMode && (
            <div
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-bold ${
                violationCount > 0
                  ? "bg-red-50 text-red-800 border-red-300"
                  : "bg-emerald-50 text-emerald-800 border-emerald-300"
              }`}
              title="Full-Screen Anti-Cheat Proctoring Active"
            >
              {violationCount > 0 ? (
                <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              )}
              <span>
                {isFullscreen ? "Full-Screen Locked" : "Proctored"} • Warnings: {violationCount}
                {maxViolations > 0 ? `/${maxViolations}` : ""}
              </span>
            </div>
          )}

          {/* Manual Re-enter Fullscreen Button if exited/fallback */}
          {strictMode && !isFullscreen && hasEnteredExam && (
            <button
              type="button"
              onClick={requestNativeFullscreen}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded text-[11px] font-bold cursor-pointer"
              title="Switch to Full-Screen"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Full-Screen</span>
            </button>
          )}

          {/* Sync Status Badge */}
          <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-600 bg-slate-100 px-2.5 py-1 rounded border border-slate-300 font-medium">
            {saveStatus === "saving" ? (
              <span className="text-amber-700 font-semibold animate-pulse">Saving...</span>
            ) : saveStatus === "error" ? (
              <span className="text-red-600 font-semibold">Offline / Sync error</span>
            ) : (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <Check className="w-3 h-3 text-emerald-600" /> Auto-saved
              </span>
            )}
          </div>

          {/* Countdown Timer */}
          <div
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded font-mono font-bold text-xs sm:text-sm border transition ${
              isCriticalTime
                ? "bg-red-100 text-red-800 border-red-300 animate-pulse"
                : isLowTime
                ? "bg-amber-100 text-amber-900 border-amber-300"
                : "bg-red-50 text-red-800 border-red-200"
            }`}
          >
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-700 shrink-0" />
            <span>{formatTimer(remainingSeconds)}</span>
          </div>

          {/* Question Palette Drawer Trigger (Mobile) */}
          <button
            onClick={() => setShowPaletteDrawer(true)}
            id="btn-open-palette"
            className="lg:hidden p-2 bg-white hover:bg-slate-100 text-slate-800 rounded border border-slate-300 flex items-center gap-1 text-xs font-bold shadow-xs cursor-pointer"
            title="Questions Palette"
          >
            <LayoutGrid className="w-4 h-4 text-blue-600" />
            <span className="hidden sm:inline">Questions</span>
          </button>
        </div>
      </header>

      {/* Main Examination View Area */}
      <div className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-4 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Main Question Container (8 cols on desktop) */}
        <section className="lg:col-span-8 bg-white border border-slate-300 rounded-lg p-5 sm:p-7 shadow-xs flex flex-col min-h-[460px]">
          {/* Question Status Bar */}
          <div className="text-[11px] font-bold text-slate-500 tracking-wider uppercase mb-3 flex items-center justify-between gap-2">
            <span>
              {currentQuestion.subject || testData.subject} SECTION &bull; QUESTION {currentIdx + 1} OF{" "}
              {testData.questions.length}
            </span>
            <span
              className={`text-[11px] font-extrabold px-2 py-0.5 rounded border ${
                isSubjective
                  ? "bg-amber-100 text-amber-900 border-amber-300"
                  : isInteger
                  ? "bg-purple-100 text-purple-800 border-purple-300"
                  : "bg-blue-100 text-blue-800 border-blue-300"
              }`}
            >
              {isSubjective
                ? "SUBJECTIVE / WRITTEN"
                : isInteger
                ? "NUMERICAL VALUE"
                : "SINGLE CHOICE (MCQ)"}
            </span>
          </div>

          {/* Question Header */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="bg-slate-900 text-white font-bold text-xs px-3 py-1 rounded-xs">
                {currentIdx + 1}
              </span>
              <span className="text-xs text-slate-500 font-semibold">
                Question {qNumber}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                +{qMaxMarks} {isSubjective ? "Max Marks" : ""}
              </span>
              {!isSubjective && (
                <>
                  <span className="text-slate-400">/</span>
                  <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                    -{testData.negativeMarks}
                  </span>
                </>
              )}
              {!isSubjective && testData.unattemptedMarks !== undefined && testData.unattemptedMarks !== 0 && (
                <>
                  <span className="text-slate-400">/</span>
                  <span
                    className="text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-300"
                    title="Marks for Blank / Unattempted"
                  >
                    {testData.unattemptedMarks > 0 ? `+${testData.unattemptedMarks}` : testData.unattemptedMarks} Blank
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Question Text & Diagram */}
          <div className="flex-1 space-y-4">
            <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed whitespace-pre-line font-sans">
              {currentQuestion.questionText}
            </div>

            {/* Question Diagram / Image */}
            {currentQuestion.imageUrl && (
              <div className="my-3 rounded-lg overflow-hidden border border-slate-300 bg-slate-50 p-2 max-w-lg">
                <img
                  src={currentQuestion.imageUrl}
                  alt={`Question ${qNumber} Diagram`}
                  className="w-full max-h-72 object-contain mx-auto"
                />
              </div>
            )}

            {/* Answer Input Area: Subjective OR MCQ OR Integer */}
            {isSubjective ? (
              <div className="pt-3 space-y-4">
                <div className="bg-amber-50/50 border-2 border-amber-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                      <PenLine className="w-4 h-4 text-amber-700" />
                      <span>Write Your Subjective Answer Below:</span>
                    </label>
                    <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-200">
                      Words: {subjectiveWordCount} &bull; Chars: {subjectiveText.length}
                    </span>
                  </div>

                  <textarea
                    rows={8}
                    value={subjectiveText}
                    onChange={(e) => handleSubjectiveTextChange(e.target.value)}
                    onPaste={(e) => {
                      if (strictMode) {
                        e.preventDefault();
                        showSecurityNotice("Pasting external text is disabled during the test!");
                      }
                    }}
                    placeholder="Type your detailed, step-by-step subjective answer here..."
                    className="w-full p-3.5 bg-white border-2 border-amber-300 focus:border-amber-600 rounded-lg text-sm text-slate-900 outline-none shadow-xs leading-relaxed font-sans select-text"
                  />

                  {/* Optional Handwritten Answer Sheet Photo Upload */}
                  <div className="pt-2 border-t border-amber-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <Camera className="w-4 h-4 text-blue-600" />
                          <span>Attach Handwritten Answer Sheet Photo (Optional)</span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Solved on paper? Upload up to 3 clear photos of your answer for teacher checking.
                        </p>
                      </div>

                      {currentSubjImages.length < 3 && (
                        <label
                          onClick={() => {
                            isUploadingFileRef.current = true;
                            const resetFocus = () => {
                              setTimeout(() => {
                                isUploadingFileRef.current = false;
                              }, 600);
                              window.removeEventListener("focus", resetFocus);
                            };
                            window.addEventListener("focus", resetFocus);
                          }}
                          className="px-3.5 py-2 bg-white hover:bg-blue-50 text-blue-800 border border-blue-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                        >
                          <Camera className="w-3.5 h-3.5 text-blue-600" />
                          <span>{uploadingPhoto ? "Processing..." : `Upload Photo (${currentSubjImages.length}/3)`}</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={handleSubjectivePhotoUpload}
                          />
                        </label>
                      )}
                    </div>

                    {currentSubjImages.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                        {currentSubjImages.map((imgSrc, imgIdx) => (
                          <div
                            key={imgIdx}
                            className="relative group bg-white border border-slate-300 rounded-lg p-1.5 shadow-2xs"
                          >
                            <img
                              src={imgSrc}
                              alt={`Answer Page ${imgIdx + 1}`}
                              className="w-full h-28 object-cover rounded"
                            />
                            <div className="flex items-center justify-between mt-1 px-1">
                              <span className="text-[10px] font-bold text-slate-600">
                                Page {imgIdx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveSubjectivePhoto(qNumber, imgIdx)}
                                className="text-red-600 hover:text-red-800 p-0.5 rounded cursor-pointer"
                                title="Remove Photo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : !isInteger ? (
              <div className="space-y-2.5 pt-2">
                {(["A", "B", "C", "D"] as const).map((optKey) => {
                  const optText = currentQuestion.options?.[optKey];
                  const optImg = currentQuestion.optionImages?.[optKey];
                  const isSelected = selectedOption === optKey;

                  return (
                    <button
                      key={optKey}
                      type="button"
                      onClick={() => handleSelectOption(optKey)}
                      id={`btn-option-${qNumber}-${optKey}`}
                      className={`w-full min-h-[48px] px-4 py-3 rounded-lg text-left text-sm font-medium transition flex flex-col gap-2 border-2 ${
                        isSelected
                          ? "border-blue-500 bg-blue-50/70 text-slate-900 shadow-xs"
                          : "border-slate-200 hover:border-blue-500 hover:bg-slate-50 bg-white text-slate-800"
                      } active:scale-[0.99] cursor-pointer`}
                    >
                      <div className="flex items-center gap-3 w-full">
                        <span
                          className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-bold text-xs border-2 transition ${
                            isSelected
                              ? "bg-blue-500 text-white border-blue-500"
                              : "border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          {optKey}
                        </span>
                        <span className="flex-1 leading-snug break-words">
                          {optText || <span className="text-slate-400 italic">Option {optKey}</span>}
                        </span>
                      </div>

                      {optImg && (
                        <div className="ml-11 max-w-xs border border-slate-200 rounded p-1 bg-white">
                          <img
                            src={optImg}
                            alt={`Option ${optKey} Diagram`}
                            className="max-h-32 object-contain"
                          />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Numerical / Integer Answer Input & Virtual Keypad */
              <div className="pt-3 space-y-4">
                <div className="bg-purple-50/60 border-2 border-purple-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                      <Hash className="w-4 h-4 text-purple-700" />
                      <span>Enter Numerical Answer:</span>
                    </label>
                    <span className="text-[11px] text-purple-700 font-medium">
                      Type using keyboard or virtual keypad below
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={selectedOption || ""}
                      onChange={(e) => handleNumericInput(e.target.value)}
                      placeholder="Type answer..."
                      className="w-full sm:w-64 px-4 py-2.5 bg-white border-2 border-purple-400 focus:border-purple-600 rounded-lg text-lg font-mono font-black text-purple-950 outline-none shadow-xs tracking-wider select-text"
                    />
                    {selectedOption && (
                      <button
                        type="button"
                        onClick={handleClearResponse}
                        className="px-3 py-2 bg-purple-100 hover:bg-purple-200 text-purple-900 rounded text-xs font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Virtual CBT Numeric Keypad */}
                  <div className="pt-2 border-t border-purple-200">
                    <div className="text-[11px] font-bold text-purple-800 uppercase tracking-wider mb-2">
                      On-Screen CBT Keypad:
                    </div>
                    <div className="grid grid-cols-4 gap-2 max-w-xs">
                      {["7", "8", "9", "BACK", "4", "5", "6", "CLEAR", "1", "2", "3", "-", "0", ".", "", ""].map(
                        (key, kIdx) => {
                          if (!key) return <div key={kIdx} />;
                          const isSpecial = key === "BACK" || key === "CLEAR";
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => handleKeypadPress(key)}
                              className={`h-11 rounded font-mono font-bold text-sm transition flex items-center justify-center border cursor-pointer active:scale-95 shadow-xs ${
                                isSpecial
                                  ? "bg-slate-200 hover:bg-slate-300 text-slate-800 border-slate-300 text-xs"
                                  : "bg-white hover:bg-purple-100 text-purple-950 border-purple-300 hover:border-purple-400"
                              }`}
                            >
                              {key === "BACK" ? (
                                <DeleteIcon className="w-4 h-4 text-slate-700" />
                              ) : (
                                key
                              )}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Actions (Clear response & Mark for review) */}
          <div className="flex items-center justify-between border-t border-slate-200 pt-4 mt-6">
            <button
              type="button"
              onClick={handleClearResponse}
              disabled={!isQuestionAnswered(qNumber)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:hover:text-slate-600 flex items-center gap-1 transition py-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Response</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMarkForReview}
              className={`text-xs font-semibold px-3 py-1.5 rounded border flex items-center gap-1.5 transition cursor-pointer ${
                isMarked
                  ? "bg-purple-50 text-purple-700 border-purple-300"
                  : "bg-white text-slate-700 hover:bg-slate-100 border-slate-300"
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isMarked ? "fill-purple-600 text-purple-600" : ""}`} />
              <span>{isMarked ? "Marked for Review" : "Mark for Review"}</span>
            </button>
          </div>
        </section>

        {/* Right Desktop Palette (4 cols on desktop) */}
        <aside className="hidden lg:block lg:col-span-4 bg-slate-50 border border-slate-300 rounded-lg p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <LayoutGrid className="w-4 h-4 text-slate-700" />
              <span>Question Palette</span>
            </h3>
            <span className="text-xs font-semibold text-slate-600">
              {answeredCount}/{testData.questions.length}
            </span>
          </div>

          {/* Question Grid */}
          <div className="grid grid-cols-5 gap-2 max-h-64 overflow-y-auto pr-1">
            {testData.questions.map((q: any, index: number) => {
              const num = q.questionNumber;
              const hasAnswer = isQuestionAnswered(num);
              const marked = markedForReview.includes(num);
              const isCurrent = index === currentIdx;

              let btnClass = "bg-white border-slate-300 text-slate-700 hover:bg-slate-100";
              if (hasAnswer) {
                btnClass = "bg-green-500 border-green-600 text-white font-bold";
              }
              if (marked) {
                btnClass = hasAnswer
                  ? "bg-purple-500 border-green-500 text-white font-bold ring-2 ring-green-500"
                  : "bg-purple-500 border-purple-600 text-white font-bold";
              }
              if (isCurrent) {
                btnClass += " border-2 border-slate-900 font-extrabold";
              }

              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setCurrentIdx(index)}
                  className={`aspect-square rounded text-xs font-semibold flex items-center justify-center transition border cursor-pointer ${btnClass}`}
                >
                  {num}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="p-3 bg-white border border-slate-200 rounded grid grid-cols-2 gap-2 text-[11px] text-slate-700">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-xs bg-green-500"></div>
              <span>Answered ({answeredCount})</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-xs bg-white border border-slate-300"></div>
              <span>Not Visited</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-xs bg-purple-500"></div>
              <span>For Review ({markedCount})</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-xs border-2 border-slate-900"></div>
              <span>Current</span>
            </div>
          </div>

          {/* Proctoring Card */}
          {strictMode && (
            <div className="p-2.5 bg-white border border-slate-200 rounded text-[11px] flex items-center justify-between">
              <span className="font-bold text-slate-700 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Anti-Cheat Warnings</span>
              </span>
              <span className={`font-mono font-black ${violationCount > 0 ? "text-red-600" : "text-emerald-700"}`}>
                {violationCount}{maxViolations > 0 ? ` / ${maxViolations}` : ""}
              </span>
            </div>
          )}

          {/* Direct Submit from palette */}
          <div className="pt-2 border-t border-slate-200">
            <button
              onClick={() => setShowSubmitModal(true)}
              className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Test</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Bottom Sticky Navigation Bar */}
      <footer className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-300 p-3 z-30 shadow-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          {/* Review & Clear Buttons */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleToggleMarkForReview}
              className={`min-h-[40px] px-3.5 py-2 font-semibold text-xs rounded border transition flex items-center gap-1.5 cursor-pointer ${
                isMarked
                  ? "bg-purple-50 text-purple-700 border-purple-300"
                  : "bg-white text-slate-800 hover:bg-slate-100 border-slate-300"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Review</span>
            </button>
            <button
              type="button"
              onClick={handleClearResponse}
              disabled={!isQuestionAnswered(qNumber)}
              className="min-h-[40px] px-3.5 py-2 bg-white hover:bg-slate-100 disabled:opacity-30 text-slate-800 font-semibold text-xs rounded border border-slate-300 transition cursor-pointer"
            >
              Clear
            </button>
          </div>

          {/* Middle summary info on mobile */}
          <div className="text-center text-[11px] text-slate-600 font-semibold">
            <span className="text-green-600 font-bold">{answeredCount}</span>/{testData.questions.length} Answered
          </div>

          {/* Navigation & Submit Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIdx === 0}
              className="min-h-[40px] px-3.5 py-2 bg-white hover:bg-slate-100 disabled:opacity-30 text-slate-800 font-semibold text-xs rounded border border-slate-300 flex items-center gap-1 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            {currentIdx < testData.questions.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                id="btn-save-next"
                className="min-h-[40px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded shadow-xs flex items-center gap-1 transition active:scale-[0.98] cursor-pointer"
              >
                <span>Save &amp; Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSubmitModal(true)}
                id="btn-final-submit"
                className="min-h-[40px] px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded shadow-xs flex items-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit Test</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Question Palette Drawer Modal */}
      {showPaletteDrawer && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white border border-slate-300 rounded-t-xl sm:rounded-xl p-5 space-y-4 max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-blue-600" />
                <span>Questions Palette</span>
              </h3>
              <button
                onClick={() => setShowPaletteDrawer(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-200">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-green-500" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-white border border-slate-300" />
                <span>Not Visited</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-purple-500" />
                <span>For Review ({markedCount})</span>
              </div>
              {strictMode && (
                <div className="flex items-center gap-1.5 text-red-700 font-bold">
                  <ShieldAlert className="w-3 h-3" />
                  <span>Warnings: {violationCount}</span>
                </div>
              )}
            </div>

            {/* Grid */}
            <div className="grid grid-cols-5 gap-2 overflow-y-auto py-2 flex-1">
              {testData.questions.map((q: any, index: number) => {
                const num = q.questionNumber;
                const hasAnswer = isQuestionAnswered(num);
                const marked = markedForReview.includes(num);
                const isCurrent = index === currentIdx;

                let btnClass = "bg-white border-slate-300 text-slate-700";
                if (hasAnswer) btnClass = "bg-green-500 border-green-600 text-white font-bold";
                if (marked) btnClass = "bg-purple-500 border-purple-600 text-white font-bold";
                if (isCurrent) btnClass += " border-2 border-slate-900";

                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(index);
                      setShowPaletteDrawer(false);
                    }}
                    className={`h-10 rounded text-xs font-semibold flex items-center justify-center transition border cursor-pointer ${btnClass}`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-200 flex gap-2">
              <button
                onClick={() => {
                  setShowPaletteDrawer(false);
                  setShowSubmitModal(true);
                }}
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit Examination</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-[65] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border border-slate-300 rounded-lg p-6 shadow-2xl space-y-4">
            <div className="text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
              <h3 className="text-lg font-bold text-slate-900">Submit Test?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to finish and submit your answers?
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-2 text-xs">
              <div className="flex justify-between text-slate-700">
                <span>Total Questions:</span>
                <span className="font-bold text-slate-900">{testData.questions.length}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Answered:</span>
                <span>{answeredCount}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Unanswered:</span>
                <span>{unansweredCount}</span>
              </div>
              {markedCount > 0 && (
                <div className="flex justify-between text-purple-700 font-semibold">
                  <span>Marked for Review:</span>
                  <span>{markedCount}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                disabled={submitting}
                className="flex-1 py-2.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded border border-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleFinalSubmit()}
                disabled={submitting}
                id="btn-confirm-submit"
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-xs font-bold rounded shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {submitting ? <span>Submitting...</span> : <span>Confirm Submit</span>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
