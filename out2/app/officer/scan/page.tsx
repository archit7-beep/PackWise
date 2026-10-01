"use client";
import React, { useState, useRef } from "react";
import { 
  Camera, Plus, X, ArrowRight, Layers, Grid,
  Scan, CheckCircle2, AlertCircle, RefreshCw, Zap
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

type ScanMode = "MULTI_ANGLE" | "SHELF";

export default function CleanStudioScanPage() {
  const router = useRouter();
  const [scanMode, setScanMode] = useState<ScanMode>("MULTI_ANGLE");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState("Preparing inspection...");
  const [scanProgress, setScanProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAddFiles = (incoming: FileList | File[]) => {
    const valid = Array.from(incoming).filter(f => f.type.startsWith("image/"));
    if (valid.length === 0) return;

    if (scanMode === "SHELF") {
      setFiles([valid[0]]);
      setPreviews([URL.createObjectURL(valid[0])]);
      setActiveIdx(0);
    } else {
      const merged = [...files, ...valid].slice(0, 8);
      setFiles(merged);
      const urls = merged.map(f => URL.createObjectURL(f));
      setPreviews(urls);
      setActiveIdx(Math.max(0, urls.length - 1));
    }
  };

  const handleRemove = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextFiles = files.filter((_, i) => i !== idx);
    const nextPreviews = previews.filter((_, i) => i !== idx);
    setFiles(nextFiles);
    setPreviews(nextPreviews);
    setActiveIdx(Math.max(0, nextPreviews.length - 1));
  };

  const startInspection = async () => {
    if (files.length === 0) return;

    setIsScanning(true);
    setScanProgress(15);
    setScanStep("Uploading photos...");
    setElapsedSeconds(0);
    const startTs = Date.now();

    const elapsedTimer = setInterval(() => {
      setElapsedSeconds((Date.now() - startTs) / 1000);
    }, 100);

    try {
      const res = await api.uploadInspection(files);
      const id = res.id;

      const timer = setInterval(() => {
        setScanProgress(p => (p < 85 ? p + 10 : p));
      }, 700);

      const poll = async () => {
        try {
          const inspection = await api.getInspection(id);
          const status = inspection?.status;

          if (inspection?.ocr_result) {
            setScanStep("Reading text & declarations...");
            setScanProgress(50);
          }
          if (inspection?.product_data) {
            setScanStep("Extracting product information...");
            setScanProgress(75);
          }
          if (inspection?.compliance_result) {
            setScanStep("Checking legal compliance...");
            setScanProgress(95);
          }

          if (status === "COMPLETED" || status === "FAILED") {
            clearInterval(timer);
            clearInterval(elapsedTimer);
            const totalSec = ((Date.now() - startTs) / 1000).toFixed(1);
            setScanProgress(100);
            setScanStep(`Audit Complete in ${totalSec}s! Opening case...`);
            setTimeout(() => router.push(`/officer/cases/${id}?time=${totalSec}s`), 600);
            return;
          }
          setTimeout(poll, 800);
        } catch {
          setTimeout(poll, 800);
        }
      };

      setTimeout(poll, 800);
    } catch (err: any) {
      clearInterval(elapsedTimer);
      let msg = err.message || "Failed to start inspection.";
      if (msg.includes("Upload failed:")) {
        try {
          const parsed = JSON.parse(msg.replace("Upload failed: ", ""));
          if (parsed.error?.message) msg = parsed.error.message;
        } catch {}
      }
      setError(msg);
      setIsScanning(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6 py-2 select-none">
      <style>{`#nav { display: none !important; }`}</style>

      {/* Hidden File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple={scanMode === "MULTI_ANGLE"}
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files && handleAddFiles(e.target.files)}
      />

      {/* ── Header & Mode Switch ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[var(--ink)]">
            New Inspection
          </h1>
          <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
            Upload product photos (Front, Back, Nutrition, etc.) to run compliance audit.
          </p>
        </div>

        {/* Mode Selector */}
        <div className="flex items-center p-1 rounded-2xl bg-[var(--bg-2)] border border-[var(--line)]">
          <button
            type="button"
            onClick={() => { setScanMode("MULTI_ANGLE"); setFiles([]); setPreviews([]); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              scanMode === "MULTI_ANGLE"
                ? "bg-[var(--card)] text-[var(--ink)] shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <Layers size={14} className={scanMode === "MULTI_ANGLE" ? "text-[var(--orange)]" : ""} />
            <span>Product Photos</span>
          </button>

          <button
            type="button"
            onClick={() => { setScanMode("SHELF"); setFiles([]); setPreviews([]); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              scanMode === "SHELF"
                ? "bg-[var(--card)] text-[var(--ink)] shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <Grid size={14} className={scanMode === "SHELF" ? "text-[var(--orange)]" : ""} />
            <span>Shelf Overview</span>
          </button>
        </div>
      </div>

      {/* ── Main Split View ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[520px]">
        
        {/* ── LEFT: Photo Viewport (7 Cols) ─────────────────────────── */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) handleAddFiles(e.dataTransfer.files);
            }}
            onClick={() => files.length === 0 && fileInputRef.current?.click()}
            className={`relative flex-1 rounded-3xl overflow-hidden border-2 transition-all flex flex-col items-center justify-center p-6 min-h-[400px] ${
              isDragging
                ? "border-[var(--orange)] bg-[var(--orange)]/5 scale-[1.005]"
                : files.length > 0
                  ? "bg-[#101216] border-[#222834] shadow-md"
                  : "bg-[var(--card)] border-dashed border-[var(--line)] hover:border-[var(--orange)]/50 cursor-pointer"
            }`}
          >
            {files.length > 0 && previews[activeIdx] ? (
              /* Active Photo Display */
              <div className="relative w-full h-full flex items-center justify-center py-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previews[activeIdx]}
                  alt={`Photo ${activeIdx + 1}`}
                  className="max-h-[340px] w-auto max-w-full object-contain rounded-2xl drop-shadow-xl"
                />

                {/* Badge & Quick Controls */}
                <div className="absolute top-2 left-2 px-3 py-1 rounded-full bg-black/60 text-white text-[11px] font-bold">
                  Photo {activeIdx + 1} of {files.length}
                </div>

                <div className="absolute top-2 right-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                    className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white hover:bg-white hover:text-black transition-all text-xs font-bold flex items-center gap-1"
                  >
                    <Plus size={12} /> Add More
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleRemove(activeIdx, e)}
                    className="p-1.5 rounded-full bg-red-500/80 hover:bg-red-500 text-white transition-all shadow-md"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ) : (
              /* Empty State */
              <div className="flex flex-col items-center text-center py-8">
                <div className="w-16 h-16 rounded-3xl bg-[var(--bg-2)] flex items-center justify-center text-[var(--orange)] mb-4 shadow-inner">
                  <Camera size={32} />
                </div>
                <h3 className="text-lg font-bold text-[var(--ink)] mb-1">
                  {scanMode === "MULTI_ANGLE" ? "Drop Product Photos Here" : "Drop Shelf Photo Here"}
                </h3>
                <p className="text-xs text-[var(--muted)] max-w-xs mb-5 leading-relaxed">
                  {scanMode === "MULTI_ANGLE"
                    ? "Drag multiple angles together (Front, Back, Nutrition, Dates, Barcode) or click to browse."
                    : "Select a photo of multiple products on the shelf."}
                </p>
                <span className="px-5 py-2.5 rounded-full bg-[var(--ink)] text-[var(--bg)] text-xs font-bold shadow-md hover:bg-black transition-all">
                  Choose Photos
                </span>
              </div>
            )}
          </div>

          {/* Simple Multi-Photo Thumbnail Strip */}
          {files.length > 0 && (
            <div className="flex items-center gap-3 overflow-x-auto p-2">
              {previews.map((url, idx) => {
                const isActive = activeIdx === idx;
                return (
                  <div
                    key={idx}
                    onClick={() => setActiveIdx(idx)}
                    className={`relative w-16 h-16 rounded-2xl overflow-hidden cursor-pointer border-2 transition-all shrink-0 p-1 bg-[var(--card)] ${
                      isActive
                        ? "border-[var(--orange)] shadow-md scale-105"
                        : "border-[var(--line)] opacity-70 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover rounded-xl" />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded bg-black/70 text-white text-[9px] font-bold">
                      #{idx + 1}
                    </span>
                  </div>
                );
              })}

              {scanMode === "MULTI_ANGLE" && files.length < 8 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-16 h-16 rounded-2xl border-2 border-dashed border-[var(--line)] hover:border-[var(--orange)] bg-[var(--card)] flex flex-col items-center justify-center text-[var(--muted)] hover:text-[var(--orange)] transition-all shrink-0 cursor-pointer"
                >
                  <Plus size={18} />
                  <span className="text-[9px] font-bold mt-0.5">Add</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── RIGHT: Audit Information & Launch Button (5 Cols) ─────── */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-6 bg-[var(--card)] rounded-3xl p-6 border border-[var(--line)] shadow-sm">
          
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)] mb-0.5">
                Audit Checklist
              </h2>
              <p className="text-xs text-[var(--muted)]">
                The pipeline will automatically audit all uploaded photos for:
              </p>
            </div>

            {/* Clean Working Checklist */}
            <div className="flex flex-col gap-2.5">
              <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[var(--card)] flex items-center justify-center text-[var(--orange)] shrink-0 shadow-2xs">
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--ink)]">LMPC Mandatory Declarations (Rule 6)</div>
                  <div className="text-[10px] text-[var(--muted)]">MRP (incl. of taxes), Net Qty in SI units, Mfg/Expiry Date</div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[var(--card)] flex items-center justify-center text-[var(--orange)] shrink-0 shadow-2xs">
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--ink)]">Origin & Traceability Details</div>
                  <div className="text-[10px] text-[var(--muted)]">Manufacturer name & address, Country of Origin, Consumer care</div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl bg-[var(--card)] flex items-center justify-center text-[var(--orange)] shrink-0 shadow-2xs">
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--ink)]">FSSAI & Commodity Identification</div>
                  <div className="text-[10px] text-[var(--muted)]">Common generic commodity name, 14-digit FSSAI License</div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Section */}
          <div className="pt-4 border-t border-[var(--line)] flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[var(--ink)]">
                {files.length === 0 ? "No photos selected" : `${files.length} ${files.length === 1 ? "Photo" : "Photos"} Ready`}
              </span>
              <span className={`text-[11px] ${files.length > 0 ? "text-emerald-600" : "text-[var(--muted)]"}`}>
                {files.length > 0 ? "Ready to audit" : "Awaiting upload"}
              </span>
            </div>

            {/* Inline Error Notice */}
            {error && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-semibold flex items-start gap-2.5">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-500" />
                <div className="flex-1">
                  <p className="font-bold mb-0.5">Audit Request Failed</p>
                  <p className="text-[11px] opacity-90 leading-tight">{error}</p>
                </div>
                <button 
                  type="button" 
                  onClick={() => setError(null)} 
                  className="p-1 rounded hover:bg-red-500/20 text-current"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={files.length === 0 || isScanning}
              onClick={startInspection}
              className={`w-full py-3.5 rounded-2xl font-bold text-xs tracking-wide flex items-center justify-center gap-2 transition-all ${
                files.length > 0 && !isScanning
                  ? "bg-[var(--orange)] hover:bg-[#e02000] text-white shadow-lg shadow-[var(--orange)]/25 hover:scale-[1.01] active:scale-95 cursor-pointer"
                  : "bg-[var(--bg-2)] text-[var(--muted)] opacity-50 cursor-not-allowed"
              }`}
            >
              <Zap size={15} className="fill-current" />
              <span>Start Compliance Audit ({files.length} Photos)</span>
              <ArrowRight size={15} />
            </button>
          </div>

        </div>
      </div>

      {/* ── Scanning Modal ────────────────────────────────────────────── */}
      <AnimatePresence>
        {isScanning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-white"
          >
            <div className="w-full max-w-sm flex flex-col items-center text-center">
              <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 rounded-full border-2 border-dashed border-[var(--orange)]"
                />
                <div className="w-12 h-12 rounded-full bg-[var(--orange)]/20 flex items-center justify-center text-[var(--orange)]">
                  <Scan size={24} className="animate-pulse" />
                </div>
              </div>

              <h2 className="text-xl font-bold mb-1 tracking-tight">
                Auditing Package Compliance
              </h2>
              <p className="text-xs text-stone-300 mb-6 h-5">
                {scanStep}
              </p>

              {/* Progress Bar */}
              <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden mb-2">
                <motion.div
                  className="h-full bg-[var(--orange)]"
                  initial={{ width: "10%" }}
                  animate={{ width: `${scanProgress}%` }}
                  transition={{ ease: "easeInOut" }}
                />
              </div>

              <span className="text-[11px] text-stone-400 font-mono">
                {scanProgress}% Processed
              </span>
            </div>
          </motion.div>
        )}

        {/* Error Toast */}
        {error && (
          <div className="fixed bottom-6 right-6 p-4 rounded-2xl bg-red-600 text-white text-xs font-bold shadow-2xl flex items-center gap-2 z-50">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2 hover:opacity-75">
              <X size={14} />
            </button>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
