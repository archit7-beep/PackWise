"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { api } from "@/lib/api";

const EASE = [0.16, 1, 0.3, 1] as const;

const DEMO_SCANS = [
  { id: "dummy-123", brand: "Amul", product: "Taaza Homogenised Toned Milk", date: "Oct 24, 2026", status: "Compliant", score: 97, colors: ["#fff7ed", "#fdba74"] },
  { id: "dummy-124", brand: "Kurkure", product: "Masala Munch", date: "Oct 21, 2026", status: "Flagged", score: 68, colors: ["#fee2e2", "#fca5a5"] },
  { id: "dummy-125", brand: "Tata", product: "Premium Tea", date: "Oct 20, 2026", status: "Compliant", score: 100, colors: ["#dcfce7", "#86efac"] },
];

export default function MyScansPage() {
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getInspections()
      .then((data) => {
        if (data && data.length > 0) {
          const colorPairs = [
            ["#fff7ed", "#fdba74"],
            ["#fee2e2", "#fca5a5"],
            ["#dcfce7", "#86efac"],
            ["#bfdbfe", "#60a5fa"],
            ["#fef08a", "#f87171"],
            ["#fed7aa", "#f97316"],
          ];

          const mapped = data.map((item: any, i: number) => {
            const m = item.product_data?.metrology;
            const bName = typeof m?.brand_name === 'object' && m?.brand_name !== null ? m.brand_name.value : m?.brand_name;
            const gName = typeof m?.generic_name_of_commodity === 'object' && m?.generic_name_of_commodity !== null ? m.generic_name_of_commodity.value : m?.generic_name_of_commodity;
            
            const brand = bName || "Product";
            const product = gName ? (bName ? `${bName} ${gName}` : gName) : (bName || "Scanned Label");
            
            let status = "Compliant";
            if (item.compliance_result?.status === "non_compliant" || (item.compliance_result as any)?.verdict === "non_compliant") {
              status = "Flagged";
            } else if (item.status === "PROCESSING" || item.status === "CREATED") {
              status = "Pending";
            }

            const score = item.compliance_result?.score != null ? Math.round(item.compliance_result.score) : null;
            const date = item.created_at ? new Date(item.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Recent";

            return {
              id: item.id,
              brand,
              product,
              date,
              status,
              score,
              colors: colorPairs[i % colorPairs.length]
            };
          });
          setScans(mapped);
        } else {
          setScans(DEMO_SCANS);
        }
      })
      .catch(() => setScans(DEMO_SCANS))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="grain" aria-hidden="true" />
      <Navbar />
      <main style={{ paddingTop: 120, paddingBottom: 80, minHeight: "100vh", background: "var(--bg)" }}>
        <div style={{ maxWidth: "var(--wrap)", margin: "0 auto", padding: "0 var(--pad)" }}>
          
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 48 }}>
            <div>
              <h1 style={{ fontFamily: "var(--display)", fontSize: "clamp(36px, 5vw, 56px)", fontWeight: 900, color: "var(--ink)", letterSpacing: "-0.04em", margin: "0 0 12px", lineHeight: 1.1 }}>
                Scan History
              </h1>
              <p style={{ color: "var(--muted)", fontSize: 16, margin: 0, fontWeight: 500 }}>Review your past product compliance scans.</p>
            </div>
            <a href="/" style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 24px", background: "var(--ink)", color: "var(--bg)", borderRadius: 100, fontWeight: 700, fontSize: 14, textDecoration: "none", boxShadow: "0 10px 30px rgba(0,0,0,0.15)", transition: "transform 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.05)"} onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}>
              <span style={{ fontSize: 18, fontWeight: 400 }}>+</span> New Scan
            </a>
          </div>

          {loading ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 200 }}>
              <div className="spinner"></div>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 32 }}>
              {scans.map((scan, i) => (
                <motion.a 
                  href={`/dashboard?id=${scan.id}`}
                  key={scan.id}
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1, duration: 0.7, ease: EASE }}
                  whileHover={{ y: -12, scale: 1.02 }}
                  className="group"
                  style={{ 
                    display: "flex",
                    flexDirection: "column",
                    textDecoration: "none",
                    background: "rgba(255, 255, 255, 0.02)", 
                    borderRadius: 36, 
                    border: "1px solid rgba(255, 255, 255, 0.08)", 
                    overflow: "hidden",
                    boxShadow: "0 20px 40px -10px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.1)",
                    backdropFilter: "blur(20px)",
                    transition: "all 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  <div style={{ height: 220, width: "100%", position: "relative", background: `linear-gradient(145deg, ${scan.colors[0]} 0%, ${scan.colors[1]} 100%)`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                    <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.5) 0%, transparent 60%)", mixBlendMode: "overlay" }} />
                    <div style={{ position: "absolute", inset: 0, opacity: 0.15, backgroundImage: "url('data:image/svg+xml,%3Csvg width=%2224%22 height=%2224%22 viewBox=%220 0 24 24%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22%23ffffff%22 fill-opacity=%221%22 fill-rule=%22evenodd%22%3E%3Ccircle cx=%223%22 cy=%223%22 r=%223%22/%3E%3Cg/%3E%3C/svg%3E')", backgroundSize: "24px 24px" }} />
                    
                    <div style={{ position: "absolute", width: 150, height: 150, background: "#ffffff", filter: "blur(60px)", opacity: 0.3, borderRadius: "50%" }} />

                    <motion.span 
                      style={{ position: "relative", fontFamily: "var(--display)", fontSize: "clamp(32px, 3.5vw, 56px)", fontWeight: 900, color: "#ffffff", textShadow: "0 20px 40px rgba(0,0,0,0.3)", letterSpacing: "-0.05em", zIndex: 1, textAlign: "center", padding: "0 20px", lineHeight: 1 }}
                      whileHover={{ scale: 1.05 }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                    >
                      {scan.brand}
                    </motion.span>

                    <div style={{ position: "absolute", top: 20, right: 20, padding: "8px 18px", borderRadius: 100, fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.15em", background: "rgba(0,0,0,0.4)", backdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.1)", color: scan.status === "Compliant" ? "#4ade80" : scan.status === "Flagged" ? "#f87171" : "#fbbf24", zIndex: 2, boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
                      {scan.status}
                    </div>
                  </div>

                  <div style={{ padding: "32px", display: "flex", flexDirection: "column", flexGrow: 1, position: "relative", background: "var(--card)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
                      <div style={{ paddingRight: 20 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 10 }}>{scan.brand}</div>
                        <div style={{ fontSize: 20, fontFamily: "var(--font)", fontWeight: 800, color: "var(--ink)", lineHeight: 1.3, letterSpacing: "-0.02em" }}>{scan.product}</div>
                      </div>
                      {scan.score !== null && (
                        <div style={{ width: 56, height: 56, borderRadius: "50%", background: scan.score >= 80 ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)", border: `2px solid ${scan.score >= 80 ? "#10b981" : "#ef4444"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 900, color: scan.score >= 80 ? "#10b981" : "#ef4444", flexShrink: 0, boxShadow: `0 0 30px ${scan.score >= 80 ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)"}` }}>
                          {scan.score}%
                        </div>
                      )}
                    </div>
                    
                    <div style={{ marginTop: "auto", paddingTop: 20, borderTop: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", display: "flex", alignItems: "center", gap: 8 }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                        {scan.date}
                      </div>
                      
                      <div className="text-[var(--orange)] font-bold text-sm tracking-wide opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center gap-1">
                        View Report <span style={{ fontSize: 16 }}>→</span>
                      </div>
                    </div>
                  </div>
                </motion.a>
              ))}
            </div>
          )}

        </div>
      </main>
      <Footer />
    </>
  );
}
