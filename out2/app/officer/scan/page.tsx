"use client";
import React, { useState } from "react";
import { 
  UploadCloud, CheckCircle, ScanLine, BrainCircuit, ShieldAlert, Eye, FileText,
  Layers, Camera, Plus, X, Sparkles, Grid, ArrowRight, ShieldCheck
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

type ScanMode = "MULTI_ANGLE" | "SHELF_MULTI_PRODUCT";

const getStages = (mode: ScanMode) => [
  { 
    id: 1, 
    name: mode === "SHELF_MULTI_PRODUCT" ? "YOLO Package Detection & Crop" : "Multi-Angle Stitching & Pre-processing", 
    desc: mode === "SHELF_MULTI_PRODUCT" ? "YOLOv8 segmenting distinct products & NMS filtering" : "Perspective correction & multi-panel alignment", 
    icon: <ScanLine size={18} /> 
  },
  { id: 2, name: "PaddleOCR Extraction", desc: "Extracting raw text & bounding boxes at 960px", icon: <FileText size={18} /> },
  { id: 3, name: "VLM Metrology Structuring", desc: "Extracting statutory entities (MRP, Net Qty, Dates, FSSAI)", icon: <BrainCircuit size={18} /> },
  { id: 4, name: "Rule Engine Validation", desc: "Executing Legal Metrology Act & LMPC Rule checks", icon: <ShieldAlert size={18} /> },
];

export default function ScannerPipeline() {
  const router = useRouter();
  const [scanMode, setScanMode] = useState<ScanMode>("MULTI_ANGLE");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pipelineState, setPipelineState] = useState<"IDLE" | "PROCESSING" | "COMPLETE" | "ERROR">("IDLE");
  const [currentStage, setCurrentStage] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const stages = getStages(scanMode);

  const handleFilesAdded = (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter(f => f.type.startsWith("image/"));
    if (fileArray.length === 0) return;

    if (scanMode === "SHELF_MULTI_PRODUCT") {
      // In shelf mode, take 1 group photo
      const file = fileArray[0];
      setSelectedFiles([file]);
      setPreviewUrls([URL.createObjectURL(file)]);
    } else {
      // In multi-angle mode, append up to 6 angles
      const newFiles = [...selectedFiles, ...fileArray].slice(0, 6);
      setSelectedFiles(newFiles);
      setPreviewUrls(newFiles.map(f => URL.createObjectURL(f)));
    }
  };

  const handleRemoveFile = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(newFiles);
    setPreviewUrls(newFiles.map(f => URL.createObjectURL(f)));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const executePipeline = async () => {
    if (selectedFiles.length === 0) return;

    setPipelineState("PROCESSING");
    setCurrentStage(1);

    try {
      const res = await api.uploadInspection(selectedFiles);
      const inspectionId = res.id;

      // Poll real backend status to drive the live timeline animation
      const pollStatus = async () => {
        try {
          const inspection = await api.getInspection(inspectionId);
          const status = inspection?.status;
          const hasOCR = inspection?.ocr_result != null;
          const hasProduct = inspection?.product_data != null;
          const hasCompliance = inspection?.compliance_result != null;

          if (hasOCR) setCurrentStage(2);
          if (hasProduct) setCurrentStage(3);
          if (hasCompliance) setCurrentStage(4);

          if (status === "COMPLETED" || status === "FAILED") {
            setPipelineState("COMPLETE");
            setTimeout(() => router.push(`/officer/cases/${inspectionId}`), 1000);
            return;
          }
          setTimeout(pollStatus, 1800);
        } catch (e) {
          setTimeout(pollStatus, 1800);
        }
      };

      setTimeout(pollStatus, 1200);

    } catch (err: any) {
      console.warn("Backend API upload error:", err);
      let errMsg = err.message || "An unknown error occurred during upload.";
      if (errMsg.includes("Upload failed:")) {
        try {
          const jsonStr = errMsg.replace("Upload failed: ", "");
          const parsed = JSON.parse(jsonStr);
          if (parsed.error && parsed.error.message) errMsg = parsed.error.message;
        } catch (e) {}
      }
      setUploadError(errMsg);
      setPipelineState("ERROR");
    }
  };

  const panelLabels = ["Front Panel", "Back Panel", "Side Panel / Nutrition", "Base / Top Panel", "Angle 5", "Angle 6"];

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh", padding: "40px 24px", display: "flex", flexDirection: "column", alignItems: "center", fontFamily: "var(--font)", color: "var(--ink)" }}>
      
      <style>{`#nav { display: none !important; }`}</style>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{ textAlign: "center", marginBottom: "32px", maxWidth: "680px" }}>
        <h1 style={{ fontSize: 32, fontFamily: "var(--display)", fontWeight: 800, margin: "0 0 10px 0", letterSpacing: "-0.02em" }}>
          New Inspection Scan
        </h1>
        <p style={{ fontSize: 15, color: "var(--muted)", margin: 0, lineHeight: 1.5 }}>
          Deploy raw package images to the PackWise AI pipeline for automated OCR, entity extraction, and statutory compliance auditing.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {pipelineState === "IDLE" && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            style={{ width: "100%", maxWidth: "860px", display: "flex", flexDirection: "column", gap: "20px" }}
          >
            {/* ── Mode Switcher Card ─────────────────────────────────────────── */}
            <div style={{ background: "var(--card)", padding: "8px", borderRadius: "24px", border: "1px solid var(--line)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", boxShadow: "var(--shadow-sm)" }}>
              <button
                type="button"
                onClick={() => {
                  setScanMode("MULTI_ANGLE");
                  setSelectedFiles([]);
                  setPreviewUrls([]);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  padding: "16px 20px",
                  borderRadius: "18px",
                  border: "none",
                  background: scanMode === "MULTI_ANGLE" ? "var(--ink)" : "transparent",
                  color: scanMode === "MULTI_ANGLE" ? "var(--bg)" : "var(--muted)",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
              >
                <Layers size={18} color={scanMode === "MULTI_ANGLE" ? "var(--orange)" : "currentColor"} />
                <div style={{ textAlign: "left" }}>
                  <div>Multi-Angle Product</div>
                  <div style={{ fontSize: 11, fontWeight: 500, opacity: 0.75 }}>Front, Back, Side panels of 1 product</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setScanMode("SHELF_MULTI_PRODUCT");
                  setSelectedFiles([]);
                  setPreviewUrls([]);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  padding: "16px 20px",
                  borderRadius: "18px",
                  border: "none",
                  background: scanMode === "SHELF_MULTI_PRODUCT" ? "var(--ink)" : "transparent",
                  color: scanMode === "SHELF_MULTI_PRODUCT" ? "var(--bg)" : "var(--muted)",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
              >
                <Grid size={18} color={scanMode === "SHELF_MULTI_PRODUCT" ? "var(--orange)" : "currentColor"} />
                <div style={{ textAlign: "left" }}>
                  <div>Shelf / Group Photo</div>
                  <div style={{ fontSize: 11, fontWeight: 500, opacity: 0.75 }}>Auto-crop multi-products via YOLOv8</div>
                </div>
              </button>
            </div>

            {/* ── Dropzone Container ────────────────────────────────────────── */}
            <div 
              style={{ 
                position: "relative", 
                width: "100%", 
                minHeight: "320px", 
                background: "var(--card)", 
                borderRadius: "32px", 
                border: `2px dashed ${isDragging ? "var(--orange)" : "var(--line)"}`, 
                display: "flex", 
                flexDirection: "column", 
                alignItems: "center", 
                justifyContent: "center", 
                padding: "36px 24px",
                overflow: "hidden", 
                transition: "all 0.3s", 
                boxShadow: isDragging ? "0 12px 40px rgba(255,87,34,0.15)" : "var(--shadow-sm)" 
              }}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <input 
                type="file" 
                multiple={scanMode === "MULTI_ANGLE"}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", zIndex: selectedFiles.length > 0 ? 0 : 10 }} 
                accept="image/*" 
                onChange={(e) => e.target.files && handleFilesAdded(e.target.files)}
              />

              {selectedFiles.length === 0 ? (
                <>
                  <div style={{ width: 76, height: 76, borderRadius: "24px", background: isDragging ? "var(--orange)" : "var(--bg)", color: isDragging ? "#fff" : "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "20px", transition: "all 0.3s", boxShadow: "var(--shadow-sm)" }}>
                    {scanMode === "MULTI_ANGLE" ? <Layers size={36} /> : <Camera size={36} />}
                  </div>
                  
                  <h3 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 8px 0", color: isDragging ? "var(--orange)" : "var(--ink)" }}>
                    {scanMode === "MULTI_ANGLE" ? "Upload Product Angles" : "Upload Shelf / Group Photo"}
                  </h3>
                  
                  <p style={{ fontSize: 14, color: "var(--muted)", margin: "0 0 24px 0", maxWidth: "440px", textAlign: "center", lineHeight: 1.5 }}>
                    {scanMode === "MULTI_ANGLE" 
                      ? "Drop multiple photos (Front label, Back declarations, Nutrition side). We will merge them into a single evaluation."
                      : "Drop a group photo containing multiple pre-packaged commodities. YOLOv8 will automatically detect and crop each item."}
                  </p>
                  
                  <div style={{ padding: "12px 32px", background: "var(--ink)", color: "var(--bg)", borderRadius: "100px", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: "8px", boxShadow: "0 4px 15px rgba(0,0,0,0.1)", pointerEvents: "none" }}>
                    <Plus size={16} />
                    {scanMode === "MULTI_ANGLE" ? "Select Photos (Front, Back, etc.)" : "Select Group Photo"}
                  </div>
                </>
              ) : (
                /* ── Uploaded Images Grid Preview ── */
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "24px", zIndex: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: 14, fontWeight: 800, color: "var(--ink)" }}>
                        {selectedFiles.length} {selectedFiles.length === 1 ? "Image" : "Images"} Ready
                      </span>
                      <span style={{ padding: "3px 8px", borderRadius: "100px", background: "rgba(16,185,129,0.1)", color: "#10b981", fontSize: 11, fontWeight: 800 }}>
                        {scanMode === "MULTI_ANGLE" ? "Multi-Angle Mode" : "YOLO Auto-Crop Mode"}
                      </span>
                    </div>

                    {scanMode === "MULTI_ANGLE" && selectedFiles.length < 6 && (
                      <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: 12, fontWeight: 700, color: "var(--orange)", cursor: "pointer", background: "rgba(255,87,34,0.08)", padding: "6px 14px", borderRadius: "100px" }}>
                        <Plus size={14} /> Add Another Angle
                        <input 
                          type="file" 
                          multiple 
                          accept="image/*" 
                          style={{ display: "none" }} 
                          onChange={(e) => e.target.files && handleFilesAdded(e.target.files)} 
                        />
                      </label>
                    )}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: selectedFiles.length === 1 ? "1fr" : "repeat(auto-fit, minmax(180px, 1fr))", gap: "16px" }}>
                    {previewUrls.map((url, idx) => (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        style={{ position: "relative", aspectRatio: selectedFiles.length === 1 ? "16/9" : "3/4", maxHeight: selectedFiles.length === 1 ? "240px" : "auto", borderRadius: "20px", overflow: "hidden", border: "1px solid var(--line)", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`Upload ${idx + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        
                        {/* Panel Tag */}
                        <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(6px)", color: "#fff", padding: "4px 10px", borderRadius: "8px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: "5px" }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--orange)" }} />
                          {scanMode === "MULTI_ANGLE" ? `Photo ${idx + 1} • Auto-Classify Panel` : "Group Photo"}
                        </div>

                        {/* Remove button */}
                        <button
                          type="button"
                          onClick={(e) => handleRemoveFile(idx, e)}
                          style={{ position: "absolute", top: 8, right: 8, width: 28, height: 28, borderRadius: "50%", background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}
                        >
                          <X size={14} />
                        </button>
                      </motion.div>
                    ))}
                  </div>

                  {/* Submit CTA */}
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "8px" }}>
                    <button
                      type="button"
                      onClick={() => { setSelectedFiles([]); setPreviewUrls([]); }}
                      style={{ padding: "14px 24px", borderRadius: "100px", border: "1px solid var(--line)", background: "transparent", color: "var(--muted)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={executePipeline}
                      style={{ padding: "14px 36px", borderRadius: "100px", border: "none", background: "var(--orange)", color: "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", gap: "8px", boxShadow: "0 4px 20px rgba(255,87,34,0.3)" }}
                    >
                      <Sparkles size={16} />
                      {scanMode === "MULTI_ANGLE" ? "Run Multi-Angle Audit" : "Run YOLO Group Audit"}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* ── Processing & Status Visualizer ───────────────────────────────── */}
        {pipelineState !== "IDLE" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ width: "100%", maxWidth: "1000px", background: "var(--card)", borderRadius: "32px", border: "1px solid var(--line)", display: "flex", overflow: "hidden", minHeight: "520px", boxShadow: "var(--shadow-sm)" }}
          >
            {/* Left: Images Preview Strip */}
            <div style={{ width: "50%", borderRight: "1px solid var(--line)", background: "var(--bg)", padding: "32px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative" }}>
              {pipelineState === "PROCESSING" && (
                <motion.div 
                  animate={{ top: ["0%", "100%", "0%"] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  style={{ position: "absolute", left: 0, width: "100%", height: "2px", background: "var(--orange)", zIndex: 20, boxShadow: "0 0 15px var(--orange)" }} 
                />
              )}
              
              <div style={{ position: "relative", width: "100%", maxWidth: "320px", aspectRatio: "3/4", borderRadius: "20px", overflow: "hidden", border: "1px solid var(--line)", boxShadow: "0 10px 30px rgba(0,0,0,0.1)", background: "var(--card)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrls[0] || ""} alt="Scanned Evidence" style={{ width: "100%", height: "100%", objectFit: "contain", padding: 8 }} />
                {pipelineState === "PROCESSING" && (
                  <div style={{ position: "absolute", inset: 0, background: "var(--orange)", mixBlendMode: "color", opacity: 0.15 }} className="animate-pulse" />
                )}
              </div>

              {previewUrls.length > 1 && (
                <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
                  {previewUrls.slice(1, 4).map((url, i) => (
                    <div key={i} style={{ width: 44, height: 44, borderRadius: 10, overflow: "hidden", border: "1px solid var(--line)" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="angle" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                  ))}
                  {previewUrls.length > 4 && (
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: "var(--card)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "var(--muted)" }}>
                      +{previewUrls.length - 4}
                    </div>
                  )}
                </div>
              )}

              <div style={{ marginTop: "20px", display: "flex", alignItems: "center", gap: "8px", fontSize: 11, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                <Eye size={14} /> Evidence Payload ({selectedFiles.length} {selectedFiles.length === 1 ? "Image" : "Images"})
              </div>
            </div>

            {/* Right: Pipeline Steps / Error */}
            <div style={{ width: "50%", padding: "40px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
              {pipelineState === "ERROR" ? (
                <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(239, 68, 68, 0.1)", color: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 24 }}>
                    <ShieldAlert size={32} />
                  </div>
                  <h3 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 12px 0", color: "#ef4444" }}>Scan Rejected</h3>
                  <p style={{ fontSize: 15, color: "var(--muted)", margin: "0 0 32px 0", lineHeight: 1.5 }}>
                    {uploadError}
                  </p>
                  <button 
                    type="button"
                    onClick={() => { setPipelineState("IDLE"); setSelectedFiles([]); setPreviewUrls([]); }}
                    style={{ padding: "12px 32px", background: "var(--ink)", color: "var(--bg)", borderRadius: "100px", fontWeight: 700, fontSize: 14, cursor: "pointer", border: "none" }}
                    className="hover:scale-105 transition-transform"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <>
                  <h3 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 32px 0", display: "flex", alignItems: "center", gap: "12px" }}>
                    {pipelineState === "PROCESSING" ? (
                      <><div style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--orange)", boxShadow: "0 0 10px var(--orange)" }} className="animate-pulse" /> Processing Analysis</>
                    ) : (
                      <><div style={{ width: 12, height: 12, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 10px #10b981" }} /> Analysis Complete</>
                    )}
                  </h3>

                  <div style={{ display: "flex", flexDirection: "column", gap: "24px", position: "relative" }}>
                    <div style={{ position: "absolute", left: 24, top: 24, bottom: 24, width: 2, background: "var(--line)", zIndex: 0 }} />
                    
                    {stages.map((stage) => {
                      const isActive = currentStage === stage.id;
                      const isDone = currentStage > stage.id || pipelineState === "COMPLETE";

                      return (
                        <div key={stage.id} style={{ position: "relative", zIndex: 10, display: "flex", gap: "16px", alignItems: "flex-start" }}>
                          <div style={{ 
                            width: 48, height: 48, borderRadius: "16px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all 0.3s",
                            background: isDone ? "rgba(16, 185, 129, 0.1)" : isActive ? "var(--orange)" : "var(--bg)",
                            color: isDone ? "#10b981" : isActive ? "#fff" : "var(--muted)",
                            border: isDone ? "1px solid rgba(16, 185, 129, 0.2)" : isActive ? "none" : "1px solid var(--line)",
                            boxShadow: isActive ? "0 4px 15px rgba(255,87,34,0.3)" : "none"
                          }}>
                            {isDone ? <CheckCircle size={20} /> : stage.icon}
                          </div>
                          <div style={{ paddingTop: 4 }}>
                            <h4 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 4px 0", color: isActive ? "var(--orange)" : isDone ? "var(--ink)" : "var(--muted)" }}>
                              {stage.name}
                            </h4>
                            <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>{stage.desc}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
