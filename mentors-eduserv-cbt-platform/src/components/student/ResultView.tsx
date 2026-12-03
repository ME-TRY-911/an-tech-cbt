import React, { useState, useEffect } from "react";
import {
  Trophy,
  CheckCircle,
  XCircle,
  MinusCircle,
  Clock,
  Target,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Award,
  BookOpen,
  Lock,
  Hourglass,
  RefreshCw,
  ShieldCheck,
  Calendar,
  AlertCircle,
  Download,
  FileSpreadsheet,
  Printer,
  Sparkles,
  Layers,
  PenLine,
  ShieldAlert,
  Maximize2,
  X,
} from "lucide-react";
import { TestResult } from "../../types";
import { Logo } from "../Logo";
import { api } from "../../lib/api";
import { SubjectWiseAccuracy } from "../common/SubjectWiseAccuracy";
import {
  exportResultToExcel,
  printScorecardPDF,
  computeSubjectBreakdown,
} from "../../lib/exportUtils";

interface ResultViewProps {
  result: TestResult;
  onBackToDashboard: () => void;
  onViewLeaderboard: (testId: string) => void;
}

export const ResultView: React.FC<ResultViewProps> = ({
  result: initialResult,
  onBackToDashboard,
  onViewLeaderboard,
}) => {
  const [result, setResult] = useState<TestResult>(initialResult);
  const [filter, setFilter] = useState<"all" | "correct" | "wrong" | "unattempted">("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [expandedSolutions, setExpandedSolutions] = useState<Record<number, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [zoomedAnswerImg, setZoomedAnswerImg] = useState<string | null>(null);

  // Remaining seconds countdown for locked result
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    if (initialResult.remainingReleaseSeconds !== undefined) {
      return initialResult.remainingReleaseSeconds;
    }
    if (initialResult.resultReleaseTime) {
      const diff = Math.ceil((new Date(initialResult.resultReleaseTime).getTime() - Date.now()) / 1000);
      return Math.max(0, diff);
    }
    return 0;
  });

  // Sync state if initialResult prop changes
  useEffect(() => {
    setResult(initialResult);
    if (initialResult.resultReleaseTime) {
      const diff = Math.ceil((new Date(initialResult.resultReleaseTime).getTime() - Date.now()) / 1000);
      setRemainingSec(Math.max(0, diff));
    }
  }, [initialResult]);

  // Check / refresh result from server
  const handleCheckUnlock = async () => {
    try {
      setRefreshing(true);
      setRefreshError(null);
      const updated = await api.getResultById(result.id);
      setResult(updated);
      if (updated.resultReleaseTime) {
        const diff = Math.ceil((new Date(updated.resultReleaseTime).getTime() - Date.now()) / 1000);
        setRemainingSec(Math.max(0, diff));
      }
    } catch (err: any) {
      setRefreshError(err.message || "Failed to check result status");
    } finally {
      setRefreshing(false);
    }
  };

  // Timer countdown if result is locked
  useEffect(() => {
    if (!result.isLocked) return;

    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Auto check unlock when timer expires
          handleCheckUnlock();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [result.isLocked, result.id]);

  const toggleSolution = (qNum: number) => {
    setExpandedSolutions((prev) => ({
      ...prev,
      [qNum]: !prev[qNum],
    }));
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins}m ${remSecs}s`;
  };

  const formatCountdown = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
    }
    return `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  };

  // ==========================================
  // VIEW: RESULT LOCKED (UNTIL TEST TIME ENDS)
  // ==========================================
  if (result.isLocked) {
    const formattedReleaseTime = result.resultReleaseTime
      ? new Date(result.resultReleaseTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : "";
    const formattedReleaseDate = result.resultReleaseTime
      ? new Date(result.resultReleaseTime).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
      : "";

    return (
      <div className="max-w-3xl mx-auto px-3 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={onBackToDashboard}
            id="btn-result-locked-back"
            className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100 bg-white border border-slate-300 px-4 py-2 rounded-lg shadow-xs transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={handleCheckUnlock}
            disabled={refreshing}
            id="btn-refresh-unlock-status"
            className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-blue-700 hover:bg-blue-50 bg-white border border-blue-200 px-4 py-2 rounded-lg shadow-xs transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
            <span>{refreshing ? "Checking..." : "Refresh Status"}</span>
          </button>
        </div>

        {/* Main Locked Card */}
        <div className="bg-white border-2 border-slate-300 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-6">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-amber-50 border-2 border-amber-300 rounded-full flex items-center justify-center mx-auto text-amber-600 shadow-inner">
            <Hourglass className="w-8 h-8 sm:w-10 sm:h-10 animate-pulse text-amber-600" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-xs uppercase tracking-wider border border-amber-300">
              <Lock className="w-3.5 h-3.5" />
              <span>Result Pending Declaration</span>
            </span>

            <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
              {result.testTitle}
            </h1>

            <p className="text-sm text-slate-600 font-medium">
              आपकी परीक्षा सफलतापूर्वक सबमिट हो चुकी है। परीक्षा की निष्पक्षता और सुरक्षा के लिए परिणाम (Score, Scorecard, Solution Key और Rank) टेस्ट का निर्धारित समय समाप्त होने के बाद ही जारी किए जाएंगे।
            </p>
          </div>

          {/* Real-time Countdown Box */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl p-5 sm:p-6 max-w-md mx-auto shadow-md space-y-3">
            <div className="text-xs uppercase tracking-widest text-slate-400 font-bold flex items-center justify-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Result Declaration Countdown</span>
            </div>

            <div className="text-3xl sm:text-4xl font-mono font-black text-amber-400 tracking-wider">
              {remainingSec > 0 ? formatCountdown(remainingSec) : "Unlocking Now..."}
            </div>

            {result.resultReleaseTime && (
              <div className="text-xs text-slate-300 border-t border-slate-700 pt-2.5 flex items-center justify-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Scheduled Release: <strong className="text-white font-bold">{formattedReleaseTime}, {formattedReleaseDate}</strong></span>
              </div>
            )}
          </div>

          {/* Submission Summary Details */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 max-w-md mx-auto text-left text-xs space-y-2.5 text-slate-700">
            <div className="font-bold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
              <span>Your Submission Receipt</span>
              <span className="text-emerald-700 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Submitted
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Student Name:</span>
              <span className="font-bold text-slate-900">{result.studentName} ({result.studentCustomId})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Batch:</span>
              <span className="font-bold text-slate-900">{result.batchName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Questions:</span>
              <span className="font-bold text-slate-900">{result.totalQuestions}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Questions Attempted:</span>
              <span className="font-bold text-emerald-700">{result.attempted} Answered</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Time Taken:</span>
              <span className="font-bold text-slate-900">{formatTime(result.timeTakenSec)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Submitted At:</span>
              <span className="font-medium text-slate-900">{new Date(result.submittedAt).toLocaleTimeString()}</span>
            </div>
          </div>

          {refreshError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium max-w-md mx-auto flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{refreshError}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={handleCheckUnlock}
              disabled={refreshing}
              className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm rounded-lg shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              <span>{remainingSec <= 0 ? "Unlock Scorecard Now" : "Check If Results Released"}</span>
            </button>
            <button
              onClick={onBackToDashboard}
              className="w-full sm:w-auto px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-lg border border-slate-300 transition cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW: UNLOCKED FULL RESULT & SCORECARD
  // ==========================================
  const questionAnalysisList = result.questionAnalysis || [];
  const subjectBreakdown = computeSubjectBreakdown(result);
  const availableSubjects = subjectBreakdown.map((s) => s.subject);

  const filteredQuestions = questionAnalysisList.filter((q) => {
    // Subject filter
    if (subjectFilter !== "all") {
      const qSub = q.subject || result.subject || "General";
      if (!qSub.toLowerCase().includes(subjectFilter.toLowerCase())) {
        return false;
      }
    }

    if (filter === "correct") return q.isCorrect;
    if (filter === "wrong") return q.isAttempted && !q.isCorrect && q.evaluationStatus !== "pending";
    if (filter === "unattempted") return !q.isAttempted;
    return true;
  });

  const handleDownloadExcel = () => {
    setDownloadingExcel(true);
    try {
      exportResultToExcel(result);
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => setDownloadingExcel(false), 800);
    }
  };

  const handlePrintPDF = () => {
    printScorecardPDF(result);
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Bar Navigation & Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          onClick={onBackToDashboard}
          id="btn-result-back"
          className="self-start sm:self-auto flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100 bg-white border border-slate-300 px-3.5 py-2 rounded-lg shadow-xs transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Dashboard</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Download Excel Button */}
          <button
            onClick={handleDownloadExcel}
            disabled={downloadingExcel}
            id="btn-download-excel"
            title="Download full result analysis in Microsoft Excel (.xlsx) format"
            className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 border border-emerald-300 px-3.5 py-2 rounded-lg transition shadow-xs cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>{downloadingExcel ? "Exporting..." : "Download Excel (.xlsx)"}</span>
          </button>

          {/* Print / Save PDF Button */}
          <button
            onClick={handlePrintPDF}
            id="btn-download-pdf"
            title="Print or Save official scorecard as PDF"
            className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 border border-blue-300 px-3.5 py-2 rounded-lg transition shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4 text-blue-700" />
            <span>Print / Save PDF</span>
          </button>

          {result.enableLeaderboard && (
            <button
              onClick={() => onViewLeaderboard(result.testId)}
              id="btn-result-leaderboard"
              className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-3.5 py-2 rounded-lg transition shadow-xs cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-600" />
              <span>Batch Leaderboard</span>
            </button>
          )}
        </div>
      </div>

      {/* Header Test Summary Card */}
      <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <Logo size="sm" showText subtitle="Official CBT Scorecard" />
          <span className="text-xs text-slate-500 font-mono">
            {new Date(result.submittedAt).toLocaleDateString()} at{" "}
            {new Date(result.submittedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">
          {result.testTitle}
        </h1>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="bg-slate-100 text-slate-800 px-2.5 py-1 rounded font-bold border border-slate-300">
            Student: {result.studentName} ({result.studentCustomId})
          </span>
          <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded font-bold border border-blue-200">
            Batch: {result.batchName}
          </span>
          {result.hasSubjective && (
            <span
              className={`px-2.5 py-1 rounded font-bold border flex items-center gap-1 ${
                result.subjectiveEvaluationStatus === "pending"
                  ? "bg-amber-50 text-amber-900 border-amber-300"
                  : "bg-indigo-50 text-indigo-800 border-indigo-200"
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>
                {result.subjectiveEvaluationStatus === "pending"
                  ? "Subjective Evaluation Pending"
                  : "Subjective Evaluated"}
              </span>
            </span>
          )}
          {result.violationCount !== undefined && result.violationCount > 0 && (
            <span className="bg-rose-50 text-rose-800 px-2.5 py-1 rounded font-bold border border-rose-200 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              <span>{result.violationCount} Proctoring Alert{result.violationCount > 1 ? "s" : ""}</span>
            </span>
          )}
        </div>
      </div>

      {/* Pending Subjective Evaluation Banner */}
      {result.hasSubjective && result.subjectiveEvaluationStatus === "pending" && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex items-start gap-3 shadow-xs">
          <Hourglass className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-950 space-y-1">
            <div className="font-black">Subjective Answers Awaiting Teacher Evaluation</div>
            <p className="text-amber-900 font-medium leading-relaxed">
              Your written responses and uploaded answer sheets have been recorded. Objective questions (if any) are scored below, and your final score & rank will automatically update once your teacher checks the subjective answers.
            </p>
          </div>
        </div>
      )}

      {/* Proctoring Auto-Submit Notice */}
      {result.autoSubmittedReason && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-xl p-4 flex items-start gap-3 shadow-xs">
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-rose-950">
            <div className="font-black">Exam Auto-Submitted by Anti-Cheat Proctoring</div>
            <p className="text-rose-800 font-medium mt-0.5">
              Reason: {result.autoSubmittedReason} ({result.violationCount || 0} violation(s) recorded).
            </p>
          </div>
        </div>
      )}

      {/* Primary Score & Rank Cards (Vertical mobile friendly) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Score Card */}
        <div className="bg-white border border-slate-300 rounded-lg p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Total Score
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600">
            {result.score}
            <span className="text-xs sm:text-sm font-normal text-slate-500"> / {result.maxMarks}</span>
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-semibold">
            {result.percentage}% Percentage
          </div>
        </div>

        {/* Accuracy Card */}
        <div className="bg-white border border-slate-300 rounded-lg p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Accuracy
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600">
            {result.accuracy}%
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-semibold">
            {result.correct} of {result.attempted} Attempted
          </div>
        </div>

        {/* Batch Rank Card */}
        <div className="bg-amber-50/50 border border-amber-300 rounded-lg p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold text-amber-900 uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-600" />
            <span>Batch Rank</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-700">
            #{result.rankInBatch}
            <span className="text-xs sm:text-sm font-normal text-slate-500"> / {result.totalStudentsInBatch}</span>
          </div>
          <div className="text-[11px] text-amber-800 mt-1 font-semibold">
            In {result.batchName}
          </div>
        </div>

        {/* Time Taken Card */}
        <div className="bg-white border border-slate-300 rounded-lg p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>Time Taken</span>
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-800">
            {formatTime(result.timeTakenSec)}
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-semibold">
            Total {result.totalQuestions} Questions
          </div>
        </div>
      </div>

      {/* Breakdown Badges Bar */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 text-xs font-bold">
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center justify-between text-emerald-800">
          <div className="flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>Correct ({result.correct})</span>
          </div>
          {!result.hasSubjective && (
            <span className="text-emerald-700 font-mono">+{result.correct * result.positiveMarksPerQ} M</span>
          )}
        </div>

        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center justify-between text-red-800">
          <div className="flex items-center gap-1.5">
            <XCircle className="w-4 h-4 text-red-600" />
            <span>Wrong ({result.wrong})</span>
          </div>
          {!result.hasSubjective && (
            <span className="text-red-700 font-mono">-{result.wrong * result.negativeMarksPerQ} M</span>
          )}
        </div>

        <div className="bg-slate-100 border border-slate-300 rounded-lg p-3 flex items-center justify-between text-slate-700">
          <div className="flex items-center gap-1.5">
            <MinusCircle className="w-4 h-4 text-slate-500" />
            <span>Unattempted ({result.unattempted})</span>
          </div>
          <span className="text-slate-500 font-mono">0 M</span>
        </div>
      </div>

      {/* ==================================================== */}
      {/* SUBJECT-WISE ACCURACY & PERFORMANCE BREAKDOWN */}
      {/* ==================================================== */}
      <SubjectWiseAccuracy result={result} stats={subjectBreakdown} />

      {/* Detailed Question Analysis Section */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-300 pb-3">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            <span>Question-by-Question Analysis</span>
          </h2>

          {/* Filter Controls: Subject filter + Status pills */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Subject Selector (if multiple subjects exist) */}
            {availableSubjects.length > 1 && (
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-slate-500">Subject:</span>
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 outline-none cursor-pointer"
                >
                  <option value="all">All Subjects ({availableSubjects.length})</option>
                  {availableSubjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <button
                onClick={() => setFilter("all")}
                className={`px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                  filter === "all"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                All ({result.totalQuestions})
              </button>
              <button
                onClick={() => setFilter("correct")}
                className={`px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                  filter === "correct"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                Correct ({result.correct})
              </button>
              <button
                onClick={() => setFilter("wrong")}
                className={`px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                  filter === "wrong"
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                Wrong ({result.wrong})
              </button>
              <button
                onClick={() => setFilter("unattempted")}
                className={`px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                  filter === "unattempted"
                    ? "bg-slate-600 text-white border-slate-600"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                Left ({result.unattempted})
              </button>
            </div>
          </div>
        </div>

        {/* Question Cards List */}
        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const isSubjective = q.questionType === "subjective";
            const isPendingSubj = isSubjective && q.evaluationStatus === "pending";
            const qMax = q.maxMarks || result.positiveMarksPerQ || 5;
            const isCorr = q.isCorrect;
            const isAtt = q.isAttempted;
            const hasSolution = Boolean(q.solution && q.solution.trim());
            const isSolExpanded = expandedSolutions[q.questionNumber];

            return (
              <div
                key={q.questionNumber}
                className={`bg-white border rounded-lg p-4 sm:p-5 shadow-xs space-y-3.5 ${
                  isSubjective ? "border-indigo-200" : "border-slate-300"
                }`}
              >
                {/* Header status bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-xs bg-slate-900 px-2.5 py-0.5 rounded text-white">
                      Q {q.questionNumber}
                    </span>
                    {isSubjective && (
                      <span className="text-[11px] font-bold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1">
                        <PenLine className="w-3 h-3 text-indigo-600" />
                        <span>Subjective ({qMax} M)</span>
                      </span>
                    )}
                    {isPendingSubj ? (
                      <span className="text-xs font-bold text-amber-800 flex items-center gap-1 bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
                        <Hourglass className="w-3.5 h-3.5 text-amber-600" /> Pending Evaluation
                      </span>
                    ) : isSubjective ? (
                      isAtt ? (
                        <span className="text-xs font-bold text-indigo-800 flex items-center gap-1 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200">
                          <CheckCircle className="w-3.5 h-3.5 text-indigo-600" /> Evaluated ({q.marksAwarded} / {qMax} M)
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-600 flex items-center gap-1 bg-slate-100 px-2.5 py-0.5 rounded border border-slate-300">
                          <MinusCircle className="w-3.5 h-3.5 text-slate-500" /> Not Attempted
                        </span>
                      )
                    ) : isAtt ? (
                      isCorr ? (
                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> Correct
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-red-800 flex items-center gap-1 bg-red-50 px-2.5 py-0.5 rounded border border-red-200">
                          <XCircle className="w-3.5 h-3.5 text-red-600" /> Wrong
                        </span>
                      )
                    ) : (
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1 bg-slate-100 px-2.5 py-0.5 rounded border border-slate-300">
                        <MinusCircle className="w-3.5 h-3.5 text-slate-500" /> Not Attempted
                      </span>
                    )}
                  </div>

                  <div className="text-xs font-mono font-bold">
                    {isPendingSubj ? (
                      <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Pending / {qMax} M
                      </span>
                    ) : q.marksAwarded > 0 ? (
                      <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        +{q.marksAwarded}{isSubjective ? ` / ${qMax}` : ""} Marks
                      </span>
                    ) : q.marksAwarded < 0 ? (
                      <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">{q.marksAwarded} Marks</span>
                    ) : (
                      <span className="text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        0{isSubjective ? ` / ${qMax}` : ""} Marks
                      </span>
                    )}
                  </div>
                </div>

                {/* Question Text */}
                <div className="text-sm font-medium text-slate-900 whitespace-pre-line leading-relaxed">
                  {q.questionText}
                </div>

                {/* Question Diagram / Image */}
                {q.imageUrl && (
                  <div className="my-2 rounded border border-slate-300 bg-slate-50 p-2 max-w-md">
                    <img
                      src={q.imageUrl}
                      alt={`Q${q.questionNumber} Diagram`}
                      className="max-h-60 object-contain mx-auto"
                    />
                  </div>
                )}

                {/* Subjective Answer View OR MCQ Options OR Integer Display */}
                {isSubjective ? (
                  <div className="p-3.5 bg-indigo-50/50 border-2 border-indigo-200 rounded-lg space-y-3 text-xs sm:text-sm">
                    <div className="bg-white p-3 rounded border border-indigo-200 space-y-1">
                      <div className="text-[11px] font-bold text-indigo-900 uppercase">Your Written Answer:</div>
                      {q.studentAnswer ? (
                        <div className="text-slate-800 whitespace-pre-wrap leading-relaxed">{q.studentAnswer}</div>
                      ) : (
                        <div className="text-slate-400 italic">No written answer submitted</div>
                      )}
                    </div>

                    {q.studentAnswerImages && q.studentAnswerImages.length > 0 && (
                      <div className="bg-white p-3 rounded border border-indigo-200 space-y-2">
                        <div className="text-[11px] font-bold text-indigo-900 uppercase">
                          Uploaded Answer Sheet Photos ({q.studentAnswerImages.length}):
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {q.studentAnswerImages.map((imgUrl, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setZoomedAnswerImg(imgUrl)}
                              className="relative group border border-slate-300 rounded overflow-hidden hover:border-indigo-500 cursor-pointer"
                            >
                              <img src={imgUrl} alt={`Answer Sheet ${idx + 1}`} className="h-24 w-24 object-cover" />
                              <span className="absolute bottom-1 right-1 bg-slate-900/75 text-white p-1 rounded opacity-80 group-hover:opacity-100">
                                <Maximize2 className="w-3 h-3" />
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {q.teacherFeedback && (
                      <div className="bg-emerald-50 p-3 rounded border border-emerald-200 space-y-1">
                        <div className="text-[11px] font-bold text-emerald-900 uppercase">Teacher Feedback / Remarks:</div>
                        <div className="text-emerald-950 font-medium whitespace-pre-wrap">{q.teacherFeedback}</div>
                      </div>
                    )}

                    {q.correctAnswer && (
                      <div className="bg-slate-50 p-3 rounded border border-slate-200 space-y-1">
                        <div className="text-[11px] font-bold text-slate-700 uppercase">Model Answer / Marking Rubric:</div>
                        <div className="text-slate-800 whitespace-pre-wrap">{q.correctAnswer}</div>
                      </div>
                    )}
                  </div>
                ) : q.questionType !== "integer" ? (
                  <div className="grid gap-2 pt-1">
                    {(["A", "B", "C", "D"] as const).map((optKey) => {
                      const optText = q.options?.[optKey];
                      const optImg = q.optionImages?.[optKey];
                      const isCorrectOpt = q.correctAnswer.toUpperCase() === optKey;
                      const isStudentOpt = q.studentAnswer?.toUpperCase() === optKey;

                      let rowStyle = "bg-white border-slate-200 text-slate-700";
                      if (isCorrectOpt) {
                        rowStyle = "bg-emerald-50/70 border-emerald-300 text-slate-900 font-medium";
                      }
                      if (isStudentOpt && !isCorrectOpt) {
                        rowStyle = "bg-red-50/70 border-red-300 text-slate-900";
                      }

                      return (
                        <div
                          key={optKey}
                          className={`p-3 rounded-lg border-2 text-xs sm:text-sm flex flex-col gap-2 ${rowStyle}`}
                        >
                          <div className="flex items-start justify-between gap-3 w-full">
                            <div className="flex items-start gap-2.5 flex-1">
                              <span
                                className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center font-bold text-xs border ${
                                  isCorrectOpt
                                    ? "bg-emerald-600 border-emerald-600 text-white"
                                    : isStudentOpt
                                    ? "bg-red-600 border-red-600 text-white"
                                    : "bg-white border-slate-300 text-slate-700"
                                }`}
                              >
                                {optKey}
                              </span>
                              <span className="leading-snug">{optText || <span className="text-slate-400 italic">Option {optKey}</span>}</span>
                            </div>

                            <div className="shrink-0 flex items-center gap-1 text-[11px] font-bold">
                              {isCorrectOpt && (
                                <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-300">
                                  Correct Answer
                                </span>
                              )}
                              {isStudentOpt && !isCorrectOpt && (
                                <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded border border-red-300">
                                  Your Answer
                                </span>
                              )}
                              {isStudentOpt && isCorrectOpt && (
                                <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-300">
                                  Your Answer ✓
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Option Diagram (if any) */}
                          {optImg && (
                            <div className="ml-8 max-w-xs border border-slate-200 rounded p-1 bg-white">
                              <img
                                src={optImg}
                                alt={`Option ${optKey} Diagram`}
                                className="max-h-28 object-contain"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Numerical / Integer Answer Display */
                  <div className="p-3.5 bg-purple-50/70 border-2 border-purple-200 rounded-lg space-y-2 text-xs sm:text-sm">
                    <div className="font-bold text-purple-950 flex items-center gap-1.5">
                      <span>Type: Numerical / Integer Answer</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="p-2.5 bg-white rounded border border-purple-200">
                        <span className="text-xs text-slate-500 font-medium block mb-0.5">Correct Answer:</span>
                        <span className="font-mono font-black text-emerald-700 text-base">{q.correctAnswer}</span>
                      </div>
                      <div className="p-2.5 bg-white rounded border border-purple-200">
                        <span className="text-xs text-slate-500 font-medium block mb-0.5">Your Submitted Answer:</span>
                        {q.studentAnswer ? (
                          <span
                            className={`font-mono font-black text-base ${
                              q.isCorrect ? "text-emerald-700" : "text-red-700"
                            }`}
                          >
                            {q.studentAnswer} {q.isCorrect ? "✓" : "✗"}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Not Answered</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Solution Dropdown if available */}
                {hasSolution && (
                  <div className="pt-2 border-t border-slate-200">
                    <button
                      onClick={() => toggleSolution(q.questionNumber)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 transition py-1 cursor-pointer"
                    >
                      <span>{isSolExpanded ? "Hide Explanation / Solution" : "View Explanation / Solution"}</span>
                      {isSolExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {isSolExpanded && (
                      <div className="mt-2 p-3.5 bg-blue-50/50 border border-blue-200 rounded text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-1">
                          Solution Explanation:
                        </div>
                        {q.solution}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Answer Photo Lightbox */}
      {zoomedAnswerImg && (
        <div
          onClick={() => setZoomedAnswerImg(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4 cursor-pointer"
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
    </div>
  );
};
