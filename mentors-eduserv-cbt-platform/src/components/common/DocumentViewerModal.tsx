import React, { useState } from "react";
import {
  X,
  Download,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  FileText,
  Image as ImageIcon,
  File,
  AlertCircle,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { StudyMaterial } from "../../types";

interface DocumentViewerModalProps {
  material: StudyMaterial | null;
  onClose: () => void;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  material,
  onClose,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [iframeError, setIframeError] = useState<boolean>(false);

  if (!material) return null;

  const isPdf =
    material.fileType === "pdf" ||
    material.fileName.toLowerCase().endsWith(".pdf") ||
    material.fileUrl.startsWith("data:application/pdf");

  const isImage =
    material.fileType === "image" ||
    material.fileName.toLowerCase().match(/\.(png|jpg|jpeg|webp|svg|gif)$/i) ||
    material.fileUrl.startsWith("data:image/");

  // Convert Base64 data URL to Blob URL to bypass browser sandbox iframe limits
  const handleOpenNewTab = () => {
    try {
      if (material.fileUrl.startsWith("data:")) {
        const parts = material.fileUrl.split(",");
        const mime = parts[0].match(/:(.*?);/)?.[1] || (isPdf ? "application/pdf" : "image/png");
        const binary = atob(parts[1]);
        const array = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          array[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([array], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        const win = window.open(blobUrl, "_blank");
        if (!win) {
          // If popup is blocked, download directly
          handleDownload();
        }
      } else {
        window.open(material.fileUrl, "_blank");
      }
    } catch (e) {
      console.warn("Failed to open blob in new tab:", e);
      handleDownload();
    }
  };

  const handleDownload = () => {
    try {
      const link = document.createElement("a");
      link.href = material.fileUrl;
      link.download = material.fileName || (isPdf ? "Document.pdf" : "Study_Material.png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Download error:", e);
    }
  };

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 25, 250));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 25, 50));
  const handleResetZoom = () => {
    setZoomLevel(100);
    setRotation(0);
  };
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-150">
      <div className="w-full max-w-5xl bg-white border border-slate-300 rounded-xl shadow-2xl flex flex-col h-[92vh] max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3 min-w-0 pr-2">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-xs ${
                isPdf
                  ? "bg-rose-100 text-rose-700 border border-rose-200"
                  : isImage
                  ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                  : "bg-blue-100 text-blue-700 border border-blue-200"
              }`}
            >
              {isPdf ? (
                <FileText className="w-5 h-5" />
              ) : isImage ? (
                <ImageIcon className="w-5 h-5" />
              ) : (
                <File className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  {material.title}
                </h3>
                <span className="hidden sm:inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                  {material.category || "Study Material"}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium truncate flex items-center gap-2">
                <span>{material.fileName}</span>
                {material.fileSize && <span>• {material.fileSize}</span>}
                {material.batchName && (
                  <span className="bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded text-[10px] font-bold">
                    {material.batchName}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 shrink-0">
            {isImage && (
              <div className="hidden sm:flex items-center gap-1 bg-slate-200/80 p-1 rounded-lg border border-slate-300">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  className="p-1 text-slate-700 hover:text-slate-950 hover:bg-white rounded transition cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-bold text-slate-700 px-1 font-mono min-w-[40px] text-center">
                  {zoomLevel}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  className="p-1 text-slate-700 hover:text-slate-950 hover:bg-white rounded transition cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRotate}
                  className="p-1 text-slate-700 hover:text-slate-950 hover:bg-white rounded transition cursor-pointer"
                  title="Rotate Image"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenNewTab}
              className="px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded flex items-center gap-1.5 shadow-xs cursor-pointer transition"
              title="Open in Fullscreen New Window"
            >
              <ExternalLink className="w-3.5 h-3.5 text-blue-300" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="px-2.5 sm:px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded flex items-center gap-1.5 shadow-xs cursor-pointer transition"
              title="Download File"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200 cursor-pointer transition ml-1"
              title="Close Viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Viewer Body */}
        <div className="flex-1 bg-slate-950/95 overflow-auto relative flex items-center justify-center p-2 sm:p-4">
          {isImage ? (
            <div className="w-full h-full overflow-auto flex items-center justify-center">
              <img
                src={material.fileUrl}
                alt={material.title}
                style={{
                  transform: `scale(${zoomLevel / 100}) rotate(${rotation}deg)`,
                  transition: "transform 0.15s ease-out",
                }}
                className="max-h-[78vh] max-w-full object-contain rounded shadow-2xl select-none"
              />
            </div>
          ) : isPdf ? (
            <div className="w-full h-full flex flex-col relative rounded-lg overflow-hidden bg-white shadow-xl">
              {/* PDF Container with <object> and <iframe> fallback */}
              {!iframeError ? (
                <object
                  data={material.fileUrl}
                  type="application/pdf"
                  className="w-full h-full border-0 min-h-[65vh]"
                  onError={() => setIframeError(true)}
                >
                  <iframe
                    src={material.fileUrl}
                    title={material.title}
                    className="w-full h-full border-0"
                    onError={() => setIframeError(true)}
                  >
                    {/* Fallback for browsers blocking iframe */}
                    <div className="p-8 text-center bg-slate-50 h-full flex flex-col items-center justify-center space-y-4">
                      <FileText className="w-16 h-16 text-rose-600 animate-pulse" />
                      <div className="max-w-md space-y-1">
                        <h4 className="text-base font-black text-slate-900">
                          {material.title} (PDF Document)
                        </h4>
                        <p className="text-xs text-slate-600">
                          Click below to open the PDF in fullscreen reader or download it directly to your device.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={handleOpenNewTab}
                          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-md flex items-center gap-2 cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Open in Fullscreen PDF Viewer</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownload}
                          className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg shadow-md flex items-center gap-2 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download PDF ({material.fileSize || "File"})</span>
                        </button>
                      </div>
                    </div>
                  </iframe>
                </object>
              ) : (
                <div className="p-8 text-center bg-slate-50 h-full flex flex-col items-center justify-center space-y-4">
                  <FileText className="w-16 h-16 text-rose-600" />
                  <div className="max-w-md space-y-1">
                    <h4 className="text-base font-black text-slate-900">
                      {material.title} (PDF Document)
                    </h4>
                    <p className="text-xs text-slate-600">
                      Your browser requested native PDF viewing. Click below to view in full resolution or save locally.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleOpenNewTab}
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-md flex items-center gap-2 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Open in Fullscreen PDF Viewer</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg shadow-md flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Document / Text File Preview */
            <div className="p-8 text-center bg-white rounded-xl shadow-2xl max-w-lg w-full space-y-4">
              <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center mx-auto border border-blue-200">
                <File className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-lg font-black text-slate-900">{material.title}</h4>
                <p className="text-xs text-slate-500 font-mono">
                  {material.fileName} ({material.fileSize})
                </p>
                <p className="text-xs text-slate-600 pt-2">
                  This document can be downloaded and opened with your device's default reader app.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-lg shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download & Open Document</span>
              </button>
            </div>
          )}
        </div>

        {/* Notes / Description Footer */}
        {material.description && (
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-800 font-medium flex items-start gap-2 shrink-0">
            <BookOpen className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <strong className="text-slate-900 font-bold">Teacher's Note / Topic: </strong>
              <span>{material.description}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
