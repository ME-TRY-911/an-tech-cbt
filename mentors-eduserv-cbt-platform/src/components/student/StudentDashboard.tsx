import React, { useEffect, useState } from "react";
import {
  Clock,
  HelpCircle,
  Award,
  CheckCircle2,
  ChevronRight,
  PlayCircle,
  Trophy,
  BarChart3,
  BookOpen,
  FileText,
  Download,
  Eye,
  Search,
  Image as ImageIcon,
  File,
  ExternalLink,
  Sparkles,
  RefreshCw,
  Lock,
  Hourglass,
  FileSpreadsheet,
  PenLine,
  ShieldAlert,
} from "lucide-react";
import { api } from "../../lib/api";
import { AuthSession, StudyMaterial } from "../../types";
import { DocumentViewerModal } from "../common/DocumentViewerModal";
import { exportResultToExcel } from "../../lib/exportUtils";

interface StudentDashboardProps {
  session: AuthSession;
  onStartTest: (testId: string) => void;
  onViewResult: (resultId: string) => void;
  onViewLeaderboard: (testId: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  session,
  onStartTest,
  onViewResult,
  onViewLeaderboard,
}) => {
  const [activeTab, setActiveTab] = useState<"tests" | "materials">("tests");
  const [tests, setTests] = useState<any[]>([]);
  const [myResults, setMyResults] = useState<any[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Materials filter & preview state
  const [searchMat, setSearchMat] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [testsData, resultsData, materialsData] = await Promise.all([
        api.getStudentTests(),
        api.getMyResults(),
        api.getStudentMaterials().catch(() => []),
      ]);
      setTests(testsData);
      setMyResults(resultsData);
      setMaterials(materialsData || []);
    } catch (err: any) {
      setError(err.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const availableTests = tests.filter((t) => !t.isCompleted);
  const completedTests = tests.filter((t) => t.isCompleted);

  // Filtered materials
  const filteredMaterials = materials.filter((m) => {
    if (selectedCategory !== "ALL" && m.category !== selectedCategory) return false;
    if (searchMat.trim()) {
      const q = searchMat.toLowerCase();
      const matchTitle = m.title.toLowerCase().includes(q);
      const matchDesc = (m.description || "").toLowerCase().includes(q);
      const matchFile = (m.fileName || "").toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchFile) return false;
    }
    return true;
  });

  const handleDownloadFile = (m: StudyMaterial, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const link = document.createElement("a");
      link.href = m.fileUrl;
      link.download = m.fileName || (m.fileType === "pdf" ? "Document.pdf" : "Material.png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Failed to download file:", err);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Student Welcome Header Banner */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
              <span>Student CBT & Study Portal</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span className="text-emerald-700 font-semibold lowercase">online</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-sans">
              Welcome, <span className="text-blue-700">{session.user.name}</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 mt-2.5 text-xs">
              <span className="bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md border border-slate-300 font-mono font-bold">
                ID: {session.user.studentId}
              </span>
              <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-md border border-blue-200 font-bold">
                Batch: {session.user.batchName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 px-4 py-3 rounded-lg self-start sm:self-auto shadow-2xs">
            <div className="text-center pr-3 border-r border-slate-200">
              <div className="text-xl font-black text-emerald-600 font-mono">
                {availableTests.length}
              </div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Tests</div>
            </div>
            <div className="text-center pr-3 border-r border-slate-200">
              <div className="text-xl font-black text-rose-600 font-mono">
                {materials.length}
              </div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">PDFs/Notes</div>
            </div>
            <div className="text-center pl-1">
              <div className="text-xl font-black text-blue-600 font-mono">
                {myResults.length}
              </div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Completed</div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={fetchData}
            className="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-900 font-bold text-xs rounded transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab("tests")}
          className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer transition ${
            activeTab === "tests"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <PlayCircle className="w-4 h-4 text-blue-400" />
          <span>Tests & Exams ({availableTests.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("materials")}
          className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer transition ${
            activeTab === "materials"
              ? "bg-rose-600 text-white shadow-xs"
              : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
          }`}
        >
          <BookOpen className="w-4 h-4 text-rose-300" />
          <span>Study Materials & PDFs ({materials.length})</span>
          {materials.length > 0 && (
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTab === "materials" ? "bg-white text-rose-700" : "bg-rose-100 text-rose-800"
              }`}
            >
              {materials.length}
            </span>
          )}
        </button>
      </div>

      {/* ==================================================== */}
      {/* TAB 1: TESTS & QUICK STUDY MATERIAL PREVIEW */}
      {/* ==================================================== */}
      {activeTab === "tests" && (
        <div className="space-y-6">
          {/* Quick Study Materials Highlight Banner (if materials exist) */}
          {materials.length > 0 && (
            <div className="bg-gradient-to-r from-rose-50 to-amber-50 border-2 border-rose-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-2xs">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                      Batch Study Materials & Notes Available
                    </h3>
                    <p className="text-xs text-slate-600 font-medium">
                      Your teacher shared {materials.length} study document(s) & PDFs for {session.user.batchName}.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab("materials")}
                  className="self-start sm:self-auto px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer transition"
                >
                  <span>View All ({materials.length}) Materials</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Quick horizontal scroll of recent 3 materials */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {materials.slice(0, 3).map((m) => {
                  const isPdf =
                    m.fileType === "pdf" ||
                    m.fileName.toLowerCase().endsWith(".pdf") ||
                    m.fileUrl.startsWith("data:application/pdf");
                  return (
                    <div
                      key={m.id}
                      onClick={() => setPreviewMaterial(m)}
                      className="p-3 bg-white border border-rose-200 hover:border-rose-400 rounded-lg shadow-2xs cursor-pointer transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded flex items-center justify-center shrink-0 text-xs font-bold ${
                            isPdf
                              ? "bg-rose-100 text-rose-700"
                              : m.fileType === "image"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {isPdf ? <FileText className="w-4 h-4" /> : <File className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-slate-900 truncate">
                            {m.title}
                          </h4>
                          <p className="text-[10px] text-slate-500 truncate">
                            {m.category} • {m.fileSize || "PDF"}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleDownloadFile(m, e)}
                        className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded cursor-pointer shrink-0"
                        title="Quick Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Available Tests Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <PlayCircle className="w-5 h-5 text-blue-600" />
                <span>Available Tests</span>
              </h2>
              <span className="text-xs text-slate-500 font-semibold">
                Assigned to {session.user.batchName}
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-center bg-white border border-slate-300 rounded-xl text-slate-500 text-sm font-semibold flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                <span>Loading assigned tests...</span>
              </div>
            ) : availableTests.length === 0 ? (
              <div className="p-8 text-center bg-white border border-slate-300 rounded-xl shadow-xs">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2 opacity-80" />
                <p className="text-sm font-bold text-slate-900">No pending tests</p>
                <p className="text-xs text-slate-500 mt-1">
                  You have completed all tests currently assigned to your batch.
                </p>
              </div>
            ) : (
              <div className="grid gap-3">
                {availableTests.map((test) => (
                  <div
                    key={test.id}
                    className="bg-white border-2 border-slate-200 hover:border-blue-500 rounded-xl p-4 sm:p-5 transition shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                          {test.subject}
                        </span>
                        {test.hasSubjective && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 flex items-center gap-1">
                            <PenLine className="w-3 h-3 text-indigo-600" />
                            <span>Subjective Test</span>
                          </span>
                        )}
                        {test.strictFullscreen !== false && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3 text-rose-600" />
                            <span>Full-Screen Anti-Cheat</span>
                          </span>
                        )}
                        <span className="text-xs text-slate-500 font-medium">
                          Marking: <strong className="text-emerald-600 font-bold">+{test.positiveMarks}</strong> / <strong className="text-red-600 font-bold">-{test.negativeMarks}</strong>
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                        {test.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-semibold">
                        <span className="flex items-center gap-1.5">
                          <HelpCircle className="w-4 h-4 text-slate-400" />
                          {test.totalQuestions} Questions
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-slate-400" />
                          {test.durationMinutes} Minutes
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Award className="w-4 h-4 text-slate-400" />
                          Max {test.totalMarks} Marks
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 sm:pt-0 shrink-0">
                      <button
                        onClick={() => onStartTest(test.id)}
                        id={`btn-start-test-${test.id}`}
                        className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-lg shadow-xs flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
                      >
                        <span>{test.hasActiveAttempt ? "Resume Test" : "Start Test"}</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Completed Tests Section */}
          {myResults.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-600" />
                <span>Completed Tests & Results</span>
              </h2>

              <div className="grid gap-3">
                {myResults.map((res) => {
                  const isLocked = res.isLocked === true;
                  const releaseTimeFormatted = res.resultReleaseTime
                    ? new Date(res.resultReleaseTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                    : null;

                  return (
                    <div
                      key={res.id}
                      className={`bg-white border rounded-xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isLocked ? "border-amber-300 bg-amber-50/20" : "border-slate-300"
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {isLocked ? (
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                              <Hourglass className="w-3 h-3 text-amber-700 animate-pulse" />
                              <span>Result Pending</span>
                            </span>
                          ) : (
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                              Completed
                            </span>
                          )}
                          {!isLocked && res.hasSubjective && res.subjectiveEvaluationStatus === "pending" && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 flex items-center gap-1">
                              <PenLine className="w-3 h-3 text-indigo-600" />
                              <span>Pending Teacher Checking</span>
                            </span>
                          )}
                          {!isLocked && res.hasSubjective && res.subjectiveEvaluationStatus === "evaluated" && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ✅ Checked
                            </span>
                          )}
                          {!isLocked && res.violationCount > 0 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 text-rose-600" />
                              <span>{res.violationCount} Violation{res.violationCount > 1 ? "s" : ""}</span>
                            </span>
                          )}
                          <span className="text-xs font-medium text-slate-500">{res.subject}</span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          {res.testTitle}
                        </h3>

                        {isLocked ? (
                          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                            <span className="text-amber-800 font-semibold flex items-center gap-1">
                              <Lock className="w-3.5 h-3.5" /> Result unlocks after test time concludes
                              {releaseTimeFormatted ? ` (at ~${releaseTimeFormatted})` : ""}
                            </span>
                            <span>•</span>
                            <span className="text-slate-500">
                              {res.attempted} Questions Attempted
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                            <span>
                              Score: <strong className="text-emerald-700 font-bold text-sm font-mono">{res.score}</strong> / {res.maxMarks}
                            </span>
                            <span>
                              Accuracy: <strong className="text-blue-700 font-bold">{res.accuracy}%</strong>
                            </span>
                            <span>
                              Percentage: <strong className="font-bold">{res.percentage}%</strong>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isLocked && (
                          <button
                            onClick={() => exportResultToExcel(res)}
                            title="Download Scorecard (.xlsx)"
                            className="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-lg border border-emerald-300 transition flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="hidden sm:inline">Excel</span>
                          </button>
                        )}
                        <button
                          onClick={() => onViewResult(res.id)}
                          id={`btn-view-result-${res.id}`}
                          className={`flex-1 sm:flex-none px-3.5 py-2 font-bold text-xs rounded-lg border transition cursor-pointer shadow-xs ${
                            isLocked
                              ? "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 flex items-center justify-center gap-1.5"
                              : "bg-white hover:bg-slate-100 text-slate-800 border-slate-300"
                          }`}
                        >
                          {isLocked ? (
                            <>
                              <Hourglass className="w-3.5 h-3.5 text-amber-700" />
                              <span>Check Status</span>
                            </>
                          ) : (
                            <span>View Result</span>
                          )}
                        </button>
                        <button
                          onClick={() => onViewLeaderboard(res.testId)}
                          id={`btn-view-leaderboard-${res.testId}`}
                          className="flex-1 sm:flex-none px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs rounded-lg border border-amber-300 transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Trophy className="w-3.5 h-3.5 text-amber-600" />
                          <span>Batch Rank</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 2: BATCH STUDY MATERIALS & FULL PDF REPOSITORY */}
      {/* ==================================================== */}
      {activeTab === "materials" && (
        <div className="space-y-4">
          {/* Header & Filters */}
          <div className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-rose-600" />
                  <span>Batch Study Materials & Documents</span>
                </h2>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  PDFs, study notes, DPPs, and formula sheets shared for {session.user.batchName}.
                </p>
              </div>

              {/* Search & Category Filter */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={searchMat}
                    onChange={(e) => setSearchMat(e.target.value)}
                    placeholder="Search notes / PDFs..."
                    className="pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs outline-none focus:border-rose-500"
                  />
                </div>

                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 outline-none cursor-pointer focus:border-rose-500"
                >
                  <option value="ALL">All Categories</option>
                  <option value="Notes">Study Notes</option>
                  <option value="Assignment">Assignments / DPP</option>
                  <option value="Formula Sheet">Formula Sheets</option>
                  <option value="Question Paper PDF">Question Papers</option>
                  <option value="Solution PDF">Solutions / Keys</option>
                  <option value="Diagram / Image">Diagrams / Images</option>
                </select>
              </div>
            </div>
          </div>

          {/* Material Cards Grid */}
          {loading ? (
            <div className="p-8 text-center bg-white border border-slate-300 rounded-xl text-slate-500 text-sm font-semibold flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-rose-600" />
              <span>Loading study materials & documents...</span>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="p-10 text-center bg-white border border-slate-300 rounded-xl shadow-xs space-y-2">
              <BookOpen className="w-10 h-10 text-slate-400 mx-auto opacity-70" />
              <p className="text-sm font-bold text-slate-900">No study materials found</p>
              <p className="text-xs text-slate-500">
                Any PDF, notes, or assignments shared by your teacher for {session.user.batchName} will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredMaterials.map((m) => {
                const isPdf =
                  m.fileType === "pdf" ||
                  m.fileName.toLowerCase().endsWith(".pdf") ||
                  m.fileUrl.startsWith("data:application/pdf");

                return (
                  <div
                    key={m.id}
                    className="bg-white border-2 border-slate-200 hover:border-rose-400 rounded-xl p-4 sm:p-5 transition shadow-xs flex flex-col justify-between space-y-3"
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
                          {m.batchName || "Universal"}
                        </span>
                      </div>

                      <div className="flex items-start gap-3 pt-1">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isPdf
                              ? "bg-rose-100 text-rose-700"
                              : m.fileType === "image"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {isPdf ? (
                            <FileText className="w-5 h-5" />
                          ) : m.fileType === "image" ? (
                            <ImageIcon className="w-5 h-5" />
                          ) : (
                            <File className="w-5 h-5" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
                            {m.title}
                          </h3>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium pt-0.5">
                            <span className="truncate max-w-[150px]">{m.fileName}</span>
                            <span>•</span>
                            <span>{m.fileSize || (isPdf ? "PDF Document" : "Image")}</span>
                          </div>
                        </div>
                      </div>

                      {m.description && (
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 bg-slate-50 p-2.5 rounded-lg border border-slate-100 mt-2">
                          <strong className="text-slate-800">Topic: </strong>
                          {m.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setPreviewMaterial(m)}
                        className="flex-1 px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition active:scale-[0.98]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View / Read PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleDownloadFile(m, e)}
                        className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-[0.98]"
                      >
                        <Download className="w-3.5 h-3.5 text-rose-600" />
                        <span>Download</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
