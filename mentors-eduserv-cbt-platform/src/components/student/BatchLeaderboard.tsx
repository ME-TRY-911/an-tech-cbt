import React, { useEffect, useState } from "react";
import { Trophy, Medal, ArrowLeft, Clock, Target, AlertCircle, Lock, Hourglass, RefreshCw } from "lucide-react";
import { api } from "../../lib/api";
import { LeaderboardEntry } from "../../types";

interface BatchLeaderboardProps {
  testId: string;
  onBack: () => void;
}

export const BatchLeaderboard: React.FC<BatchLeaderboardProps> = ({ testId, onBack }) => {
  const [data, setData] = useState<{
    testTitle: string;
    batchName: string;
    totalStudents: number;
    isLocked?: boolean;
    resultReleaseTime?: string;
    remainingReleaseSeconds?: number;
    message?: string;
    leaderboard: LeaderboardEntry[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  const loadLeaderboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getLeaderboard(testId);
      setData(res);
      if (res.isLocked && res.resultReleaseTime) {
        const diff = Math.ceil((new Date(res.resultReleaseTime).getTime() - Date.now()) / 1000);
        setRemainingSec(Math.max(0, diff));
      }
    } catch (err: any) {
      setError(err.message || "Failed to load batch leaderboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, [testId]);

  useEffect(() => {
    if (!data?.isLocked) return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          loadLeaderboard();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [data?.isLocked]);

  const formatCountdown = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins}m ${remSecs}s`;
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="w-8 h-8 rounded-full bg-amber-400 text-slate-900 font-black text-xs flex items-center justify-center shadow-xs border border-amber-500">
          <Medal className="w-4 h-4 text-slate-900" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-800 font-black text-xs flex items-center justify-center border border-slate-300">
          2
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-900 font-black text-xs flex items-center justify-center border border-amber-300">
          3
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 font-bold text-xs flex items-center justify-center border border-slate-300">
        #{rank}
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Back Button */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          id="btn-leaderboard-back"
          className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100 bg-white border border-slate-300 px-3.5 py-2 rounded shadow-xs transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {data?.isLocked && (
          <button
            onClick={loadLeaderboard}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-white border border-blue-200 px-3 py-1.5 rounded shadow-xs transition hover:bg-blue-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Check Release</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white border border-slate-300 rounded-lg text-slate-500 text-sm font-semibold">
          Loading Batch Leaderboard...
        </div>
      ) : error ? (
        <div className="p-6 bg-white border border-slate-300 rounded-lg text-center shadow-xs">
          <AlertCircle className="w-10 h-10 text-red-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-900">Leaderboard Unavailable</p>
          <p className="text-xs text-slate-500 mt-1">{error}</p>
        </div>
      ) : data?.isLocked ? (
        <div className="p-8 bg-white border-2 border-slate-300 rounded-xl text-center shadow-xs space-y-4">
          <div className="w-14 h-14 bg-amber-50 border border-amber-300 rounded-full flex items-center justify-center mx-auto text-amber-600">
            <Hourglass className="w-7 h-7 animate-pulse" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-xs uppercase border border-amber-300 mb-2">
              <Lock className="w-3 h-3" /> Batch Rank Hidden
            </span>
            <h2 className="text-lg font-black text-slate-900">{data.testTitle}</h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto mt-1">
              Batch Leaderboard and rankings will be declared automatically once the test duration concludes.
            </p>
          </div>

          <div className="bg-slate-900 text-white p-4 rounded-lg max-w-xs mx-auto">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
              Unlocks in
            </div>
            <div className="text-2xl font-mono font-black text-amber-400">
              {remainingSec > 0 ? formatCountdown(remainingSec) : "Unlocking..."}
            </div>
          </div>
        </div>
      ) : data ? (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 shadow-xs">
            <div className="flex items-center gap-2 text-amber-700 text-xs font-black uppercase tracking-wider mb-1">
              <Trophy className="w-4 h-4 text-amber-600" />
              <span>Batch Leaderboard</span>
            </div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900">
              {data.testTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
              <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded font-bold border border-blue-200">
                Batch: {data.batchName}
              </span>
              <span className="text-slate-600 font-semibold">
                Total Submissions: <strong className="text-slate-900 font-bold">{data.totalStudents}</strong>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-2 font-medium">
              Note: Rankings are strictly computed among students enrolled in this batch.
            </p>
          </div>

          {/* Ranking List (Mobile First Vertical Cards) */}
          <div className="space-y-2.5">
            {data.leaderboard.map((item) => {
              const isMe = item.isCurrentStudent;

              return (
                <div
                  key={item.studentId}
                  className={`p-3.5 sm:p-4 rounded-lg border-2 transition shadow-xs flex items-center justify-between gap-3 ${
                    isMe
                      ? "bg-blue-50/70 border-blue-500 text-slate-900"
                      : "bg-white border-slate-200 hover:border-slate-300 text-slate-800"
                  }`}
                >
                  {/* Left: Rank Badge & Student Details */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="shrink-0">{getRankBadge(item.rank)}</div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm sm:text-base text-slate-900 truncate">
                          {item.studentName}
                        </span>
                        {isMe && (
                          <span className="bg-blue-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded shrink-0">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {item.studentCustomId}
                      </div>
                    </div>
                  </div>

                  {/* Right: Score, Accuracy, Time */}
                  <div className="text-right shrink-0">
                    <div className="text-base sm:text-lg font-black text-emerald-600 font-mono">
                      {item.score} <span className="text-xs text-slate-500 font-normal">/ {item.maxMarks}</span>
                    </div>
                    <div className="flex items-center justify-end gap-2 text-[11px] text-slate-500 font-medium">
                      <span className="flex items-center gap-1">
                        <Target className="w-3 h-3 text-blue-600" />
                        {item.accuracy}%
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {formatTime(item.timeTakenSec)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
};
