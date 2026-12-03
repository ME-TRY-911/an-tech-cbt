import * as XLSX from "xlsx";
import { TestResult, QuestionResultAnalysis, BrandingSettings } from "../types";
import { getCachedBranding, saveCachedBranding, DEFAULT_BRANDING } from "./api";

export { getCachedBranding, saveCachedBranding, DEFAULT_BRANDING };

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface SubjectAccuracyStats {
  subject: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  score: number;
  maxMarks: number;
  accuracy: number; // % correct of attempted (e.g. 85.7)
  percentage: number; // % score of maxMarks
  rating: "Strong" | "Average" | "Needs Improvement" | "Unattempted";
}

/**
 * Intelligently analyzes questions in a test result and groups them by subject.
 * Handles single subject tests, multi-subject tests (Physics, Chemistry, Maths / Biology),
 * and section-prefixed questions.
 */
export function computeSubjectBreakdown(result: TestResult): SubjectAccuracyStats[] {
  const analysisList = result.questionAnalysis || [];
  if (analysisList.length === 0) {
    const attempted = result.attempted || 0;
    const correct = result.correct || 0;
    const accuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(1)) : 0;
    const percentage = result.percentage || 0;
    return [
      {
        subject: result.subject || "General",
        totalQuestions: result.totalQuestions || 0,
        attempted,
        correct,
        wrong: result.wrong || 0,
        unattempted: result.unattempted || 0,
        score: result.score || 0,
        maxMarks: result.maxMarks || 0,
        accuracy,
        percentage,
        rating: accuracy >= 80 ? "Strong" : accuracy >= 50 ? "Average" : attempted === 0 ? "Unattempted" : "Needs Improvement",
      },
    ];
  }

  // Detect distinct subjects from questions
  // 1. Check if test.subject has comma/slash separated subjects (e.g. "Physics, Chemistry, Mathematics")
  const rawTestSubject = result.subject || "";
  const candidateSubjects = rawTestSubject
    .split(/[,/&|;]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.toLowerCase().includes("mock") && !s.toLowerCase().includes("test"));

  const isMultiSubject = candidateSubjects.length > 1;

  // Map each question to a subject
  const subjectGroups: Record<string, QuestionResultAnalysis[]> = {};

  analysisList.forEach((q, idx) => {
    let qSub = q.subject?.trim();

    if (!qSub) {
      // Try to parse from questionText prefix like [Physics], (Chemistry), "Physics -", "Maths:"
      const prefixMatch = q.questionText.match(/^\[([A-Za-z\s]+)\]|^\(([A-Za-z\s]+)\)|^([A-Za-z\s]{3,15}):|^(Physics|Chemistry|Mathematics|Maths|Biology|Botany|Zoology|Reasoning|Aptitude)\s*[-:]/i);
      if (prefixMatch) {
        qSub = (prefixMatch[1] || prefixMatch[2] || prefixMatch[3] || prefixMatch[4]).trim();
      }
    }

    if (!qSub && isMultiSubject) {
      // Evenly distribute across candidate subjects if count matches
      const countPerSub = Math.ceil(analysisList.length / candidateSubjects.length);
      const subIdx = Math.min(Math.floor(idx / countPerSub), candidateSubjects.length - 1);
      qSub = candidateSubjects[subIdx];
    }

    if (!qSub) {
      qSub = rawTestSubject || "General Assessment";
    }

    // Capitalize nicely
    const cleanSub = qSub.charAt(0).toUpperCase() + qSub.slice(1);
    if (!subjectGroups[cleanSub]) {
      subjectGroups[cleanSub] = [];
    }
    subjectGroups[cleanSub].push(q);
  });

  const posMarks = result.positiveMarksPerQ || 4;

  const breakdown: SubjectAccuracyStats[] = Object.entries(subjectGroups).map(([subjectName, questions]) => {
    const totalQ = questions.length;
    let att = 0;
    let corr = 0;
    let wrg = 0;
    let unatt = 0;
    let pendingCount = 0;
    let subScore = 0;
    let subMaxMarks = 0;

    questions.forEach((q) => {
      const qMax = q.maxMarks || posMarks;
      subMaxMarks += qMax;
      if (q.isAttempted) {
        att++;
        if (q.evaluationStatus === "pending") {
          pendingCount++;
        } else if (q.isCorrect || q.isBonus) {
          corr++;
        } else {
          wrg++;
        }
      } else {
        if (q.isBonus) {
          corr++;
        } else {
          unatt++;
        }
      }
      subScore += q.marksAwarded;
    });

    const evaluatedAtt = Math.max(0, att - pendingCount);
    const accuracy = evaluatedAtt > 0 ? Number(((corr / evaluatedAtt) * 100).toFixed(1)) : 0;
    const percentage = subMaxMarks > 0 ? Number(((subScore / subMaxMarks) * 100).toFixed(1)) : 0;

    let rating: SubjectAccuracyStats["rating"] = "Average";
    if (att === 0) {
      rating = "Unattempted";
    } else if (evaluatedAtt === 0) {
      rating = "Average";
    } else if (accuracy >= 75) {
      rating = "Strong";
    } else if (accuracy >= 45) {
      rating = "Average";
    } else {
      rating = "Needs Improvement";
    }

    return {
      subject: subjectName,
      totalQuestions: totalQ,
      attempted: att,
      correct: corr,
      wrong: wrg,
      unattempted: unatt,
      score: subScore,
      maxMarks: subMaxMarks,
      accuracy,
      percentage,
      rating,
    };
  });

  return breakdown;
}

/**
 * Exports a student's test scorecard and detailed analysis to Microsoft Excel (.xlsx) format
 */
export function exportResultToExcel(result: TestResult, customBranding?: BrandingSettings): void {
  try {
    const branding = customBranding || getCachedBranding();
    const wb = XLSX.utils.book_new();
    const subjectStats = computeSubjectBreakdown(result);

    // -------------------------------------------------------------
    // SHEET 1: SCORECARD SUMMARY & SUBJECT ACCURACY BREAKDOWN
    // -------------------------------------------------------------
    const summaryData = [
      [`${branding.instituteName.toUpperCase()} - ONLINE CBT ASSESSMENT SCORECARD`],
      ["Generated On", new Date().toLocaleString()],
      [],
      ["--- CANDIDATE & TEST DETAILS ---"],
      ["Student Name", result.studentName],
      ["Student ID / Roll No", result.studentCustomId],
      ["Batch", result.batchName],
      ["Test Name", result.testTitle],
      ["Subject", result.subject],
      ["Submitted At", new Date(result.submittedAt).toLocaleString()],
      ["Time Taken", `${Math.floor((result.timeTakenSec || 0) / 60)} mins ${(result.timeTakenSec || 0) % 60} secs`],
      [],
      ["--- OVERALL PERFORMANCE METRICS ---"],
      ["Total Score Obtained", result.score, "out of", result.maxMarks],
      ["Overall Percentage", `${result.percentage}%`],
      ["Overall Accuracy", `${result.accuracy}% (${result.correct} correct out of ${result.attempted} attempted)`],
      ["Batch Rank", `#${result.rankInBatch || 1}`, "out of", `${result.totalStudentsInBatch || 1} students`],
      ["Total Questions", result.totalQuestions],
      ["Questions Attempted", result.attempted],
      ["Correct Answers", result.correct],
      ["Incorrect Answers", result.wrong],
      ["Unattempted Questions", result.unattempted],
      [],
      ["--- SUBJECT-WISE ACCURACY & PERFORMANCE BREAKDOWN ---"],
      [
        "Subject",
        "Total Qs",
        "Attempted",
        "Correct",
        "Wrong",
        "Unattempted",
        "Marks Scored",
        "Max Marks",
        "Accuracy (%)",
        "Score Percentage (%)",
        "Performance Assessment",
      ],
      ...subjectStats.map((s) => [
        s.subject,
        s.totalQuestions,
        s.attempted,
        s.correct,
        s.wrong,
        s.unattempted,
        s.score,
        s.maxMarks,
        `${s.accuracy}%`,
        `${s.percentage}%`,
        s.rating,
      ]),
    ];

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    // Set column widths for readability
    wsSummary["!cols"] = [
      { wch: 28 },
      { wch: 18 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
      { wch: 14 },
      { wch: 12 },
      { wch: 14 },
      { wch: 20 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSummary, "Scorecard Summary");

    // -------------------------------------------------------------
    // SHEET 2: QUESTION-BY-QUESTION ANALYSIS
    // -------------------------------------------------------------
    const qAnalysis = result.questionAnalysis || [];
    if (qAnalysis.length > 0) {
      const qData = [
        ["QUESTION-BY-QUESTION EVALUATION & SOLUTION KEY"],
        ["Student", `${result.studentName} (${result.studentCustomId})`],
        ["Test", result.testTitle],
        [],
        [
          "Q.No",
          "Subject",
          "Question Type",
          "Question Text",
          "Option A",
          "Option B",
          "Option C",
          "Option D",
          "Student Answer",
          "Correct Answer",
          "Status",
          "Marks Awarded",
          "Solution / Explanation",
        ],
        ...qAnalysis.map((q) => {
          const isSubj = q.questionType === "subjective";
          const qMax = q.maxMarks || result.positiveMarksPerQ || 5;
          let statusStr = "UNATTEMPTED";
          if (q.isBonus) {
            statusStr = "BONUS (+Awarded)";
          } else if (isSubj) {
            statusStr =
              q.evaluationStatus === "pending"
                ? "PENDING EVALUATION"
                : q.isAttempted
                ? `EVALUATED (${q.marksAwarded}/${qMax} M)`
                : "UNATTEMPTED";
          } else if (q.isAttempted) {
            statusStr = q.isCorrect ? "CORRECT" : "WRONG";
          }

          const typeLabel = isSubj
            ? "Subjective (Written)"
            : q.questionType === "integer"
            ? "Integer / Numerical"
            : "Multiple Choice (MCQ)";

          const feedbackOrSol = [
            q.teacherFeedback ? `Teacher Feedback: ${q.teacherFeedback}` : "",
            q.solution || "",
          ]
            .filter(Boolean)
            .join(" | ") || "No detailed explanation provided";

          return [
            q.questionNumber,
            q.subject || result.subject || "General",
            typeLabel,
            q.questionText || "",
            q.options?.A || "",
            q.options?.B || "",
            q.options?.C || "",
            q.options?.D || "",
            q.studentAnswer || "Not Answered",
            q.correctAnswer || (isSubj ? "Teacher Evaluated" : ""),
            statusStr,
            q.marksAwarded,
            feedbackOrSol,
          ];
        }),
      ];

      const wsQuestions = XLSX.utils.aoa_to_sheet(qData);
      wsQuestions["!cols"] = [
        { wch: 8 },
        { wch: 18 },
        { wch: 20 },
        { wch: 45 },
        { wch: 20 },
        { wch: 20 },
        { wch: 20 },
        { wch: 20 },
        { wch: 16 },
        { wch: 16 },
        { wch: 18 },
        { wch: 14 },
        { wch: 45 },
      ];
      XLSX.utils.book_append_sheet(wb, wsQuestions, "Question Analysis");
    }

    // Generate Excel file
    const cleanFileName = `Scorecard_${result.studentCustomId || "Student"}_${result.testTitle.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`;
    XLSX.writeFile(wb, cleanFileName);
  } catch (err) {
    console.error("Error generating Excel:", err);
    // Fallback to CSV if xlsx fails
    exportResultToCSV(result);
  }
}

/**
 * Fallback CSV export
 */
export function exportResultToCSV(result: TestResult, customBranding?: BrandingSettings): void {
  const branding = customBranding || getCachedBranding();
  const subjectStats = computeSubjectBreakdown(result);
  const rows: string[] = [];

  rows.push(`"${branding.instituteName.toUpperCase()} CBT SCORECARD"`);
  rows.push(`"Student Name","${result.studentName}"`);
  rows.push(`"Student ID","${result.studentCustomId}"`);
  rows.push(`"Batch","${result.batchName}"`);
  rows.push(`"Test Title","${result.testTitle}"`);
  rows.push(`"Score","${result.score}/${result.maxMarks}"`);
  rows.push(`"Accuracy","${result.accuracy}%"`);
  rows.push(`"Percentage","${result.percentage}%"`);
  rows.push(`"Batch Rank","#${result.rankInBatch} of ${result.totalStudentsInBatch}"`);
  rows.push(``);
  rows.push(`"SUBJECT-WISE ACCURACY BREAKDOWN"`);
  rows.push(`"Subject","Total Qs","Attempted","Correct","Wrong","Unattempted","Score","Max Marks","Accuracy %","Rating"`);

  subjectStats.forEach((s) => {
    rows.push(`"${s.subject}","${s.totalQuestions}","${s.attempted}","${s.correct}","${s.wrong}","${s.unattempted}","${s.score}","${s.maxMarks}","${s.accuracy}%","${s.rating}"`);
  });

  rows.push(``);
  rows.push(`"QUESTION-WISE ANALYSIS"`);
  rows.push(`"Q.No","Question","Student Answer","Correct Answer","Status","Marks"`);

  (result.questionAnalysis || []).forEach((q) => {
    const status = q.isBonus
      ? "BONUS"
      : q.evaluationStatus === "pending"
      ? "PENDING"
      : q.questionType === "subjective" && q.isAttempted
      ? "EVALUATED"
      : q.isAttempted
      ? q.isCorrect
        ? "CORRECT"
        : "WRONG"
      : "UNATTEMPTED";
    const safeQ = (q.questionText || "").replace(/"/g, '""');
    const safeStu = (q.studentAnswer || "Not Answered").replace(/"/g, '""');
    const safeCorr = (q.correctAnswer || "").replace(/"/g, '""');
    rows.push(`"${q.questionNumber}","${safeQ}","${safeStu}","${safeCorr}","${status}","${q.marksAwarded}"`);
  });

  const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + encodeURIComponent(rows.join("\n"));
  const link = document.createElement("a");
  link.setAttribute("href", csvContent);
  link.setAttribute("download", `Scorecard_${result.studentCustomId}_${result.testTitle.replace(/[^a-zA-Z0-9]/g, "_")}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Exports Batch Results to Excel for Admin
 */
export function exportBatchResultsToExcel(testTitle: string, batchName: string, results: TestResult[], customBranding?: BrandingSettings): void {
  const branding = customBranding || getCachedBranding();
  const wb = XLSX.utils.book_new();

  const data = [
    [`${branding.instituteName.toUpperCase()} - BATCH TEST RESULTS & RANK LIST`],
    ["Test Title", testTitle],
    ["Batch", batchName],
    ["Total Submissions", results.length],
    ["Export Date", new Date().toLocaleString()],
    [],
    [
      "Rank",
      "Student ID",
      "Student Name",
      "Batch Name",
      "Score",
      "Max Marks",
      "Percentage (%)",
      "Accuracy (%)",
      "Attempted",
      "Correct",
      "Wrong",
      "Unattempted",
      "Time Taken",
      "Submitted At",
    ],
    ...results.map((r, idx) => [
      r.rankInBatch || idx + 1,
      r.studentCustomId,
      r.studentName,
      r.batchName,
      r.score,
      r.maxMarks,
      `${r.percentage}%`,
      `${r.accuracy}%`,
      r.attempted,
      r.correct,
      r.wrong,
      r.unattempted,
      `${Math.floor((r.timeTakenSec || 0) / 60)}m ${(r.timeTakenSec || 0) % 60}s`,
      new Date(r.submittedAt).toLocaleString(),
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [
    { wch: 8 },
    { wch: 14 },
    { wch: 22 },
    { wch: 18 },
    { wch: 10 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Batch Rank List");
  const fileName = `Batch_Results_${batchName.replace(/[^a-zA-Z0-9]/g, "_")}_${testTitle.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Triggers clean PDF generation / printing formatted for A4 scorecard
 */
export function printScorecardPDF(result: TestResult, customBranding?: BrandingSettings): void {
  const branding = customBranding || getCachedBranding();
  const subjectStats = computeSubjectBreakdown(result);
  const qList = result.questionAnalysis || [];

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    window.print();
    return;
  }

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Scorecard - ${escapeHtml(result.studentName)} (${escapeHtml(result.studentCustomId)}) - ${escapeHtml(result.testTitle)}</title>
  <style>
    @page {
      size: A4;
      margin: 12mm 15mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      background: #fff;
      font-size: 11px;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand-title {
      font-size: 18px;
      font-weight: 900;
      color: #0f172a;
      letter-spacing: -0.5px;
    }
    .brand-sub {
      font-size: 10px;
      font-weight: 700;
      color: #e11d48;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 4px;
      font-weight: 800;
      font-size: 10px;
    }
    .badge-primary {
      background: #0f172a;
      color: #fff;
    }
    .student-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 14px;
      background: #f8fafc;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 8px 16px;
    }
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .metric-box {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px;
      text-align: center;
      background: #fff;
    }
    .metric-label {
      font-size: 9px;
      font-weight: 800;
      color: #64748b;
      text-transform: uppercase;
      margin-bottom: 3px;
    }
    .metric-val {
      font-size: 20px;
      font-weight: 900;
      color: #0f172a;
    }
    .metric-sub {
      font-size: 9px;
      color: #64748b;
      margin-top: 2px;
      font-weight: 600;
    }
    .section-heading {
      font-size: 12px;
      font-weight: 900;
      color: #0f172a;
      border-bottom: 1.5px solid #e2e8f0;
      padding-bottom: 4px;
      margin-top: 14px;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      font-size: 10px;
    }
    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 800;
      text-align: left;
      padding: 6px 8px;
      border: 1px solid #cbd5e1;
    }
    td {
      padding: 6px 8px;
      border: 1px solid #e2e8f0;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .text-success { color: #16a34a; font-weight: bold; }
    .text-danger { color: #dc2626; font-weight: bold; }
    .text-amber { color: #d97706; font-weight: bold; }
    .text-blue { color: #2563eb; font-weight: bold; }
    .q-item {
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 8px 10px;
      margin-bottom: 8px;
      page-break-inside: avoid;
    }
    .q-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
      font-weight: 700;
    }
    .footer {
      border-top: 1px solid #cbd5e1;
      padding-top: 8px;
      margin-top: 20px;
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      color: #94a3b8;
    }
    @media print {
      body {
        margin: 0;
      }
      .no-print {
        display: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="no-print" style="background:#2563eb; color:#fff; padding:10px 16px; margin-bottom:15px; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
    <span style="font-weight:bold;">📄 Ready to Print or Save as PDF. Click the button to download:</span>
    <button onclick="window.print()" style="background:#fff; color:#2563eb; font-weight:bold; padding:6px 14px; border:none; border-radius:4px; cursor:pointer;">Print / Save as PDF</button>
  </div>

  <div class="header">
    <div style="display: flex; align-items: center; gap: 14px;">
      ${
        branding.logoUrl
          ? `<img src="${escapeHtml(branding.logoUrl)}" alt="${escapeHtml(branding.instituteName)}" style="max-height: 50px; max-width: 140px; object-fit: contain; border-radius: 4px; display: block;" />`
          : ""
      }
      <div>
        <div class="brand-title">${escapeHtml(branding.instituteName)}</div>
        <div class="brand-sub">${escapeHtml(branding.subtitle)}${branding.centerName ? ` • ${escapeHtml(branding.centerName)}` : ""}${branding.tagline ? ` • ${escapeHtml(branding.tagline)}` : ""}</div>
      </div>
    </div>
    <div style="text-align: right;">
      <span class="badge badge-primary">OFFICIAL SCORECARD</span>
      <div style="font-size: 9px; color: #64748b; margin-top: 3px;">Date: ${new Date(result.submittedAt).toLocaleDateString()}</div>
      <div style="font-size: 8.5px; color: #94a3b8; margin-top: 2px;">CBT Assessment System</div>
    </div>
  </div>

  <div class="student-card">
    <div><strong>Student:</strong> ${escapeHtml(result.studentName)}</div>
    <div><strong>Roll No / ID:</strong> ${escapeHtml(result.studentCustomId)}</div>
    <div><strong>Batch:</strong> ${escapeHtml(result.batchName)}</div>
    <div><strong>Test:</strong> ${escapeHtml(result.testTitle)}</div>
    <div><strong>Subject:</strong> ${escapeHtml(result.subject)}</div>
    <div><strong>Time Taken:</strong> ${Math.floor((result.timeTakenSec || 0) / 60)}m ${(result.timeTakenSec || 0) % 60}s</div>
    ${result.violationCount ? `<div><strong>Proctoring Alerts:</strong> <span class="text-danger">${result.violationCount} Violation(s)</span></div>` : ""}
    ${result.hasSubjective ? `<div><strong>Subjective Status:</strong> ${result.subjectiveEvaluationStatus === "pending" ? "Pending Checking" : "Evaluated"}</div>` : ""}
  </div>

  <div class="metric-grid">
    <div class="metric-box">
      <div class="metric-label">Total Score</div>
      <div class="metric-val" style="color: #16a34a;">${result.score}<span style="font-size: 11px; color: #64748b; font-weight: normal;"> / ${result.maxMarks}</span></div>
      <div class="metric-sub">${result.percentage}% Percentage</div>
    </div>
    <div class="metric-box">
      <div class="metric-label">Overall Accuracy</div>
      <div class="metric-val" style="color: #2563eb;">${result.accuracy}%</div>
      <div class="metric-sub">${result.correct} Correct / ${result.attempted} Attempted</div>
    </div>
    <div class="metric-box">
      <div class="metric-label">Batch Rank</div>
      <div class="metric-val" style="color: #d97706;">#${result.rankInBatch || 1}</div>
      <div class="metric-sub">Out of ${result.totalStudentsInBatch || 1} in ${result.batchName}</div>
    </div>
    <div class="metric-box">
      <div class="metric-label">Questions Breakdown</div>
      <div class="metric-val" style="font-size: 14px; padding-top: 4px;">
        <span class="text-success">+${result.correct}</span> / 
        <span class="text-danger">-${result.wrong}</span> / 
        <span style="color:#64748b">${result.unattempted}</span>
      </div>
      <div class="metric-sub">Correct / Wrong / Left</div>
    </div>
  </div>

  <div class="section-heading">📊 Subject-Wise Accuracy & Performance Analysis</div>
  <table>
    <thead>
      <tr>
        <th>Subject</th>
        <th class="text-center">Total Qs</th>
        <th class="text-center">Attempted</th>
        <th class="text-center">Correct</th>
        <th class="text-center">Wrong</th>
        <th class="text-center">Unattempted</th>
        <th class="text-center">Score</th>
        <th class="text-center">Max Marks</th>
        <th class="text-center">Accuracy (%)</th>
        <th class="text-center">Performance Rating</th>
      </tr>
    </thead>
    <tbody>
      ${subjectStats
        .map(
          (s) => `
        <tr>
          <td><strong>${s.subject}</strong></td>
          <td class="text-center">${s.totalQuestions}</td>
          <td class="text-center font-bold">${s.attempted}</td>
          <td class="text-center text-success">${s.correct}</td>
          <td class="text-center text-danger">${s.wrong}</td>
          <td class="text-center">${s.unattempted}</td>
          <td class="text-center font-bold">${s.score}</td>
          <td class="text-center">${s.maxMarks}</td>
          <td class="text-center font-bold ${s.accuracy >= 75 ? "text-success" : s.accuracy >= 50 ? "text-blue" : "text-danger"}">${s.accuracy}%</td>
          <td class="text-center font-bold ${s.rating === "Strong" ? "text-success" : s.rating === "Average" ? "text-amber" : "text-danger"}">${s.rating}</td>
        </tr>
      `
        )
        .join("")}
    </tbody>
  </table>

  <div class="section-heading">📝 Detailed Question Evaluation & Solution Key</div>
  <div style="margin-top: 8px;">
    ${qList
      .map((q) => {
        const isSubj = q.questionType === "subjective";
        const qMax = q.maxMarks || result.positiveMarksPerQ || 5;
        let statusBadge = `<span class="text-danger">✗ WRONG (${q.marksAwarded} M)</span>`;
        if (q.isBonus) {
          statusBadge = `<span class="text-amber">★ BONUS (+${q.marksAwarded} M)</span>`;
        } else if (q.evaluationStatus === "pending") {
          statusBadge = `<span class="text-amber">⏳ PENDING EVALUATION (${qMax} M)</span>`;
        } else if (isSubj) {
          statusBadge = q.isAttempted
            ? `<span class="text-blue">✓ EVALUATED (${q.marksAwarded} / ${qMax} M)</span>`
            : `<span style="color:#64748b">○ NOT ATTEMPTED (0 / ${qMax} M)</span>`;
        } else if (!q.isAttempted) {
          statusBadge = `<span style="color:#64748b">○ NOT ATTEMPTED (0 M)</span>`;
        } else if (q.isCorrect) {
          statusBadge = `<span class="text-success">✓ CORRECT (+${q.marksAwarded} M)</span>`;
        }

        return `
        <div class="q-item">
          <div class="q-header">
            <div>
              <span style="background:#0f172a; color:#fff; padding:1px 6px; border-radius:3px; font-size:9px; margin-right:6px;">Q${q.questionNumber}</span>
              ${isSubj ? `<span style="background:#e0e7ff; color:#3730a3; padding:1px 5px; border-radius:3px; font-size:8.5px; margin-right:6px;">SUBJECTIVE</span>` : ""}
              <span>${q.subject ? `<strong style="color:#2563eb">[${escapeHtml(q.subject)}]</strong> ` : ""}${escapeHtml(q.questionText || "")}</span>
            </div>
            <div style="font-size:10px; white-space:nowrap;">${statusBadge}</div>
          </div>
          
          ${
            isSubj
              ? `<div style="font-size:9.5px; color:#334155; margin: 4px 0; background:#f8fafc; border:1px solid #e2e8f0; padding:6px; border-radius:3px;">
                  <div><strong>Your Written Answer:</strong></div>
                  <div style="white-space:pre-wrap; margin-top:2px;">${escapeHtml(q.studentAnswer || "—")}</div>
                  ${
                    q.teacherFeedback
                      ? `<div style="margin-top:4px; color:#15803d;"><strong>Teacher Remarks:</strong> ${escapeHtml(q.teacherFeedback)}</div>`
                      : ""
                  }
                  ${
                    q.correctAnswer
                      ? `<div style="margin-top:4px; color:#475569;"><strong>Model Answer:</strong> ${escapeHtml(q.correctAnswer)}</div>`
                      : ""
                  }
                </div>`
              : `<div style="font-size:9.5px; color:#475569; margin: 4px 0 2px 0; display:flex; gap:16px;">
                  <span>Your Answer: <strong style="color:#0f172a">${escapeHtml(q.studentAnswer || "—")}</strong></span>
                  <span>Correct Answer: <strong style="color:#16a34a">${escapeHtml(q.correctAnswer)}</strong></span>
                </div>`
          }

          ${
            q.solution
              ? `<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:3px; padding:4px 6px; font-size:9px; color:#334155; margin-top:4px;">
                  <strong>Solution:</strong> ${escapeHtml(q.solution)}
                </div>`
              : ""
          }
        </div>
      `;
      })
      .join("")}
  </div>

  <div class="footer">
    <span>${escapeHtml(branding.instituteName)} • ${escapeHtml(branding.centerName || "Examination Centre")} • CBT Automated Evaluation</span>
    <span>Generated for Candidate ${escapeHtml(result.studentName)} (${escapeHtml(result.studentCustomId)})</span>
  </div>

  <script>
    window.onload = function() {
      // Auto open print dialog if user opened in new window
      setTimeout(function() {
        window.print();
      }, 500);
    };
  </script>
</body>
</html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}
