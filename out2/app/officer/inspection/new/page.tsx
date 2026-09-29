"use client";
import React, { useState, useRef } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Camera, Upload, X, Check, Image as ImageIcon, Crosshair, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

type ImageCapture = {
  angle: string;
  label: string;
  file: File | null;
  previewUrl: string | null;
  status: "pending" | "captured" | "uploading";
};

const REQUIRED_ANGLES = [
  { id: "front", label: "Front Panel (Principal Display)" },
  { id: "back", label: "Back Panel (Declarations)" },
  { id: "side", label: "Side Panel / Bottom" },
  { id: "closeup", label: "Close-up (Net Qty / MRP)" }
];

export default function NewInspectionPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [captures, setCaptures] = useState<ImageCapture[]>(
    REQUIRED_ANGLES.map(a => ({ angle: a.id, label: a.label, file: null, previewUrl: null, status: "pending" }))
  );
  const [activeAngleId, setActiveAngleId] = useState<string>("front");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeIndex = captures.findIndex(c => c.angle === activeAngleId);
  const activeCapture = captures[activeIndex];
  const allCaptured = captures.every(c => c.status === "captured");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const previewUrl = URL.createObjectURL(file);
      
      setCaptures(prev => prev.map(c => 
        c.angle === activeAngleId ? { ...c, file, previewUrl, status: "captured" } : c
      ));

      // Auto-advance to next pending angle
      const nextPending = captures.find((c, i) => i > activeIndex && c.status === "pending");
      if (nextPending) {
        setActiveAngleId(nextPending.angle);
      } else {
        const anyPending = captures.find(c => c.status === "pending");
        if (anyPending) setActiveAngleId(anyPending.angle);
      }
    }
  };

  const removeImage = (angleId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCaptures(prev => prev.map(c => 
      c.angle === angleId ? { ...c, file: null, previewUrl: null, status: "pending" } : c
    ));
    setActiveAngleId(angleId);
  };

  const submitInspection = () => {
    setIsSubmitting(true);
    // Simulate upload & processing time
    setTimeout(() => {
      // Navigate to the digital seizure bag / result UI
      router.push("/officer/inspection/INS-V2-NEW");
    }, 1500);
  };

  return (
    <>
      <div className="grain" aria-hidden="true" />
      <Navbar />

      <main style={{ paddingTop: 100, paddingBottom: 80, minHeight: "100vh" }}>
        <div style={{ maxWidth: 900, marginInline: "auto", padding: "0 var(--pad)" }}>
          
          <div style={{ marginBottom: 40, textAlign: "center" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 12px", background: "rgba(255,107,0,0.1)", color: "var(--orange)", borderRadius: 100, fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>
              <Crosshair size={14} /> PackWise V2 Capture
            </div>
            <h1 style={{ fontFamily: "var(--display)", fontSize: "clamp(28px, 4vw, 42px)", fontWeight: 900, margin: "0 0 8px", letterSpacing: "-0.03em" }}>
              Multi-Angle Evidence Collection
            </h1>
            <p style={{ color: "var(--muted)", fontSize: 15, margin: 0 }}>
              Capture all sides of the commodity to ensure accurate OCR and legal compliance evaluation.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 24, alignItems: "start" }}>
            
            {/* Left: Main Capture Area */}
            <div style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 24, padding: 32, boxShadow: "var(--shadow-sm)" }}>
              
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>{activeCapture?.label}</h2>
                <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>Step {activeIndex + 1} of 4</span>
              </div>

              <div 
                onClick={() => fileInputRef.current?.click()}
                style={{
                  width: "100%", height: 360, 
                  border: `2px dashed ${activeCapture?.status === "captured" ? "var(--orange)" : "var(--line)"}`, 
                  borderRadius: 16, 
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  background: activeCapture?.previewUrl ? "#000" : "var(--bg-2)",
                  cursor: "pointer",
                  position: "relative",
                  overflow: "hidden",
                  transition: "all 0.2s"
                }}
              >
                {activeCapture?.previewUrl ? (
                  <>
                    <img src={activeCapture.previewUrl} alt="Preview" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                    <button 
                      onClick={(e) => removeImage(activeCapture.angle, e)}
                      style={{ position: "absolute", top: 16, right: 16, width: 32, height: 32, borderRadius: "50%", background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                    >
                      <X size={16} />
                    </button>
                  </>
                ) : (
                  <div style={{ textAlign: "center", color: "var(--muted)" }}>
                    <Camera size={48} style={{ margin: "0 auto 16px", opacity: 0.5 }} />
                    <p style={{ fontWeight: 600, fontSize: 15, margin: "0 0 8px", color: "var(--ink)" }}>Click to capture or upload</p>
                    <p style={{ fontSize: 13, margin: 0 }}>Ensure text is clear and readable</p>
                  </div>
                )}
              </div>
              <input 
                type="file" 
                accept="image/*" 
                capture="environment" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                style={{ display: "none" }} 
              />
            </div>

            {/* Right: Checklist & Submit */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              
              <div style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20, padding: 24, boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, margin: "0 0 16px", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted)" }}>Capture Checklist</h3>
                
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {captures.map((c, i) => (
                    <div 
                      key={c.angle} 
                      onClick={() => setActiveAngleId(c.angle)}
                      style={{ 
                        display: "flex", alignItems: "center", gap: 12, 
                        padding: "10px 12px", 
                        borderRadius: 12, 
                        cursor: "pointer",
                        background: activeAngleId === c.angle ? "rgba(255,107,0,0.05)" : "transparent",
                        border: activeAngleId === c.angle ? "1px solid rgba(255,107,0,0.2)" : "1px solid transparent",
                        transition: "all 0.2s"
                      }}
                    >
                      <div style={{ 
                        width: 24, height: 24, borderRadius: "50%", 
                        background: c.status === "captured" ? "#16a34a" : "var(--line)", 
                        color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 12
                      }}>
                        {c.status === "captured" ? <Check size={14} /> : i + 1}
                      </div>
                      <span style={{ fontSize: 13, fontWeight: activeAngleId === c.angle ? 700 : 500, color: activeAngleId === c.angle ? "var(--orange)" : "var(--ink)" }}>
                        {c.label.split(" ")[0]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button 
                onClick={submitInspection}
                disabled={!allCaptured || isSubmitting}
                style={{
                  background: allCaptured ? "var(--ink)" : "var(--bg-2)",
                  color: allCaptured ? "var(--bg)" : "var(--muted)",
                  border: "none",
                  borderRadius: 16,
                  padding: "18px 24px",
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: allCaptured && !isSubmitting ? "pointer" : "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                  transition: "all 0.2s",
                  boxShadow: allCaptured ? "var(--shadow-md)" : "none"
                }}
              >
                {isSubmitting ? (
                  "Processing Evidence..."
                ) : (
                  <>Begin AI Analysis <ArrowRight size={18} /></>
                )}
              </button>
            </div>
            
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
