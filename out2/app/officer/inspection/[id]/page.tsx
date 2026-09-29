"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, CheckCircle, AlertTriangle, XCircle, Search, ShieldAlert, CheckSquare, Scan } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

// Pipeline stages as requested by user
const PIPELINE_STAGES = [
  "Inspection", "Products/Samples", "Images", "Observations", 
  "Extracted Fields", "Measurements", "Rules", "Findings", 
  "Evidence", "Review", "Final Result"
];

const MOCK_OBSERVATIONS = [
  { id: 1, field: "Brand Name", raw: "AMUL", nlp_clean: "Amul", confidence: 0.99, bbox: [100, 50, 200, 80] },
  { id: 2, field: "Generic Name", raw: "TAAZA TONED MILK", nlp_clean: "Toned Milk", confidence: 0.95, bbox: [100, 90, 250, 110] },
  { id: 3, field: "Net Quantity", raw: "1L", nlp_clean: "1 L", confidence: 0.98, bbox: [50, 300, 90, 320] },
  { id: 4, field: "MRP", raw: "Rs. 68", nlp_clean: "68.00", confidence: 0.97, bbox: [50, 330, 100, 350] },
];

const MOCK_RULES = [
  { id: "LMPC-R6-1A", title: "Manufacturer Details", status: "Pass", evidence: "Found 'GCMMF Ltd, Anand' on Back Panel (Conf: 96%)" },
  { id: "LMPC-R6-NETQTY", title: "Standard Units", status: "Pass", evidence: "Parsed '1L' as '1 L' standard volume." },
  { id: "LMPC-LANG", title: "Declaration Language", status: "Flagged", evidence: "Required English/Hindi. Detected regional language only." },
];



export default function DigitalSeizureBag() {
  const [activeStage, setActiveStage] = useState(6); // Default to 'Rules'

  return (
    <>
      <div className="grain" aria-hidden="true" />
      <Navbar />

      <main style={{ paddingTop: 90, minHeight: "100vh", background: "var(--bg)" }}>
        
        {/* Top bar */}
        <div style={{ borderBottom: "1px solid var(--line)", background: "var(--card)" }}>
          <div style={{ maxWidth: 1200, marginInline: "auto", padding: "16px var(--pad)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ padding: "6px 12px", background: "var(--peri)", color: "var(--peri-ink)", borderRadius: 6, fontSize: 12, fontWeight: 800, fontFamily: "var(--mono)" }}>
                INS-V2-NEW
              </div>
              <h1 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--ink)" }}>Digital Seizure Bag</h1>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={{ padding: "8px 16px", borderRadius: 8, background: "transparent", border: "1px solid var(--line)", fontSize: 13, fontWeight: 600, color: "var(--ink)", cursor: "pointer" }}>Export JSON</button>
              <button style={{ padding: "8px 16px", borderRadius: 8, background: "#dc2626", color: "#fff", border: "none", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Issue Notice</button>
            </div>
          </div>
        </div>

        <div style={{ maxWidth: 1200, marginInline: "auto", padding: "24px var(--pad)", display: "grid", gridTemplateColumns: "240px 1fr", gap: 32 }}>
          
          {/* Sidebar Pipeline Navigation */}
          <aside>
            <h3 style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--muted)", marginBottom: 16 }}>Inspection Pipeline</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {PIPELINE_STAGES.map((stage, idx) => (
                <div 
                  key={stage}
                  onClick={() => setActiveStage(idx)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: activeStage === idx ? 700 : 500,
                    color: activeStage === idx ? "var(--orange)" : "var(--muted)",
                    background: activeStage === idx ? "rgba(255, 107, 0, 0.08)" : "transparent",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    borderLeft: activeStage === idx ? "2px solid var(--orange)" : "2px solid transparent",
                    transition: "all 0.2s"
                  }}
                >
                  <span style={{ fontSize: 10, fontFamily: "var(--mono)", opacity: 0.5 }}>{(idx + 1).toString().padStart(2, '0')}</span>
                  {stage}
                </div>
              ))}
            </div>
          </aside>

          {/* Main Content Area */}
          <div style={{ background: "var(--card)", borderRadius: 16, border: "1px solid var(--line)", padding: 32, minHeight: 600 }}>
            
            <h2 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 24px", color: "var(--ink)", borderBottom: "1px solid var(--line)", paddingBottom: 16 }}>
              {PIPELINE_STAGES[activeStage]}
            </h2>

            {/* STAGE 4: Extracted Fields (NLP) */}
            {activeStage === 4 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <p style={{ fontSize: 14, color: "var(--muted)" }}>Review Google GenAI extracted fields mapped to EasyOCR bounding boxes.</p>
                <div style={{ display: "grid", gap: 12 }}>
                  {MOCK_OBSERVATIONS.map(obs => (
                    <div key={obs.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: 16, padding: "12px 16px", background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 8, alignItems: "center" }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>{obs.field}</span>
                      <span style={{ fontSize: 13, fontFamily: "var(--mono)", color: "var(--muted)" }}>RAW: "{obs.raw}"</span>
                      <span style={{ fontSize: 13, color: "#16a34a", fontWeight: 600 }}>CLEAN: {obs.nlp_clean}</span>
                      <span style={{ fontSize: 12, padding: "2px 6px", background: "var(--line)", borderRadius: 4 }}>Conf: {Math.round(obs.confidence * 100)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STAGE 6: Rules Engine */}
            {activeStage === 6 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <p style={{ fontSize: 14, color: "var(--muted)" }}>Deterministic rule engine evaluating extracted measurements against Legal Metrology Rules, 2011.</p>
                <div style={{ display: "grid", gap: 16 }}>
                  {MOCK_RULES.map(rule => (
                    <div key={rule.id} style={{ padding: "16px", border: `1px solid ${rule.status === 'Pass' ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`, background: rule.status === 'Pass' ? 'rgba(34, 197, 94, 0.05)' : 'rgba(239, 68, 68, 0.05)', borderRadius: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <span style={{ fontSize: 12, fontFamily: "var(--mono)", fontWeight: 700, color: "var(--muted)" }}>{rule.id}</span>
                          <span style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)" }}>{rule.title}</span>
                        </div>
                        <span style={{ padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 800, textTransform: "uppercase", background: rule.status === 'Pass' ? '#16a34a' : '#dc2626', color: "#fff" }}>
                          {rule.status}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>{rule.evidence}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Placeholder for other stages */}
            {activeStage !== 4 && activeStage !== 6 && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 400, color: "var(--muted)" }}>
                <Scan size={48} style={{ opacity: 0.2, marginBottom: 16 }} />
                <p>Data visualization for {PIPELINE_STAGES[activeStage]} is active.</p>
              </div>
            )}

          </div>
        </div>
      </main>
      
      <Footer />
    </>
  );
}
