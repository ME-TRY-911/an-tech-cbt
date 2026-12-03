import React from "react";
import {
  Target,
  Atom,
  FlaskConical,
  Calculator,
  Dna,
  BookOpen,
  CheckCircle2,
  XCircle,
  HelpCircle,
  TrendingUp,
  Award,
  Zap,
} from "lucide-react";
import { SubjectAccuracyStats, computeSubjectBreakdown } from "../../lib/exportUtils";
import { TestResult } from "../../types";

interface SubjectWiseAccuracyProps {
  result: TestResult;
  stats?: SubjectAccuracyStats[];
  showTitle?: boolean;
}

export const SubjectWiseAccuracy: React.FC<SubjectWiseAccuracyProps> = ({
  result,
  stats: providedStats,
  showTitle = true,
}) => {
  const stats = providedStats || computeSubjectBreakdown(result);

  const getSubjectIcon = (subjectName: string) => {
    const s = subjectName.toLowerCase();
    if (s.includes("physic")) return <Atom className="w-4 h-4 text-blue-600" />;
    if (s.includes("chem")) return <FlaskConical className="w-4 h-4 text-emerald-600" />;
    if (s.includes("math")) return <Calculator className="w-4 h-4 text-purple-600" />;
    if (s.includes("bio") || s.includes("botan") || s.includes("zool")) return <Dna className="w-4 h-4 text-rose-600" />;
    return <BookOpen className="w-4 h-4 text-amber-600" />;
  };

  const getRatingBadge = (rating: SubjectAccuracyStats["rating"], accuracy: number) => {
    if (rating === "Strong" || accuracy >= 75) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
          <TrendingUp className="w-3 h-3 text-emerald-600" />
          <span>Strong Area (सटीक)</span>
        </span>
      );
    }
    if (rating === "Average" || accuracy >= 45) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
          <Zap className="w-3 h-3 text-amber-600" />
          <span>Moderate (मध्यम)</span>
        </span>
      );
    }
    if (rating === "Unattempted") {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
          Unattempted
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
        Needs Practice (सुधार आवश्यक)
      </span>
    );
  };

  return (
    <div className="space-y-3">
      {showTitle && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-slate-200 pb-2">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <Target className="w-5 h-5 text-blue-600" />
            <span>Subject-Wise Accuracy & Performance (विषयवार सटीकता)</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">
            Accuracy = (Correct / Attempted) × 100
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {stats.map((s, idx) => {
          const accuracyColor =
            s.accuracy >= 75
              ? "text-emerald-600"
              : s.accuracy >= 50
              ? "text-blue-600"
              : s.attempted === 0
              ? "text-slate-400"
              : "text-rose-600";

          const progressBg =
            s.accuracy >= 75
              ? "bg-emerald-500"
              : s.accuracy >= 50
              ? "bg-blue-500"
              : "bg-rose-500";

          return (
            <div
              key={idx}
              className="bg-white border-2 border-slate-200 rounded-xl p-4 shadow-xs space-y-3 hover:border-slate-300 transition"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    {getSubjectIcon(s.subject)}
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900 leading-tight">
                      {s.subject}
                    </h4>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {s.totalQuestions} Questions • Max {s.maxMarks} M
                    </span>
                  </div>
                </div>

                <div>{getRatingBadge(s.rating, s.accuracy)}</div>
              </div>

              {/* Accuracy & Score Display */}
              <div className="grid grid-cols-2 gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-center">
                <div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Accuracy
                  </div>
                  <div className={`text-xl font-black ${accuracyColor}`}>
                    {s.attempted > 0 ? `${s.accuracy}%` : "—"}
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                    {s.correct}/{s.attempted} Attempted
                  </div>
                </div>

                <div className="border-l border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Subject Score
                  </div>
                  <div className="text-xl font-black text-slate-900">
                    {s.score}
                    <span className="text-[11px] font-normal text-slate-500"> / {s.maxMarks}</span>
                  </div>
                  <div className="text-[10px] text-slate-600 font-bold mt-0.5">
                    {s.percentage}% Marks
                  </div>
                </div>
              </div>

              {/* Accuracy Visual Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                  <span>Accuracy Gauge</span>
                  <span className={accuracyColor}>{s.accuracy}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${progressBg}`}
                    style={{ width: `${Math.min(100, Math.max(s.accuracy, s.attempted > 0 ? 5 : 0))}%` }}
                  />
                </div>
              </div>

              {/* Detailed Counts Breakdown */}
              <div className="grid grid-cols-3 gap-1.5 pt-1 text-center text-[11px]">
                <div className="bg-emerald-50 text-emerald-800 border border-emerald-200 rounded py-1 px-1">
                  <div className="font-black text-xs">{s.correct}</div>
                  <div className="text-[10px] text-emerald-700 font-medium">Correct</div>
                </div>
                <div className="bg-rose-50 text-rose-800 border border-rose-200 rounded py-1 px-1">
                  <div className="font-black text-xs">{s.wrong}</div>
                  <div className="text-[10px] text-rose-700 font-medium">Wrong</div>
                </div>
                <div className="bg-slate-100 text-slate-700 border border-slate-200 rounded py-1 px-1">
                  <div className="font-black text-xs">{s.unattempted}</div>
                  <div className="text-[10px] text-slate-500 font-medium">Left</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
