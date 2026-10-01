"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Globe, Search, ExternalLink, ShieldCheck, AlertTriangle, XCircle, 
  CheckCircle2, Sparkles, FileText, Copy, Download, RefreshCw, 
  Building2, Layers, DollarSign, Scale, HelpCircle, ArrowRight,
  ShoppingBag, Check, CornerDownRight
} from "lucide-react";
import { api } from "@/lib/api";

interface PresetItem {
  id: string;
  name: string;
  marketplace: string;
  url: string;
}

interface RuleCheck {
  rule_id: string;
  rule_ref: string;
  title: string;
  status: "PASS" | "FAIL" | "EXEMPT" | "WARNING";
  severity: "CRITICAL" | "MAJOR" | "MINOR" | "INFO";
  statutory_mandate: string;
  observed_value?: string;
  remediation?: string;
  penalty_basis?: string;
}

interface ScrapedListing {
  url: string;
  marketplace: string;
  title: string;
  brand?: string;
  generic_name?: string;
  mrp?: string;
  selling_price?: string;
  unit_sale_price?: string;
  net_quantity?: string;
  country_of_origin?: string;
  is_imported: boolean;
  manufacturer_details?: string;
  packer_details?: string;
  importer_details?: string;
  consumer_care?: string;
  fssai_license?: string;
  best_before?: string;
  seller_name?: string;
  images: string[];
  specifications_table: Record<string, string>;
  extraction_source?: string;
  scraped_at: string;
}

interface AuditReport {
  audit_id: string;
  scraped_listing: ScrapedListing;
  overall_status: "COMPLIANT" | "NON_COMPLIANT" | "PARTIAL";
  compliance_score: number;
  statutory_checks: RuleCheck[];
  violations_count: number;
  potential_penalty_inr: number;
  notice_draft: string;
  audit_timestamp: string;
}

export default function EcommerceAuditPage() {
  const [urlInput, setUrlInput] = useState("");
  const [presets, setPresets] = useState<PresetItem[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [scrapingStep, setScrapingStep] = useState(0);
  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [activeTab, setActiveTab] = useState<"audit" | "specs" | "notice">("audit");

  const scrapingStepsText = [
    "Connecting to marketplace endpoint...",
    "Extracting DOM structures & JSON-LD metadata...",
    "Resolving Rule 6(10) mandatory declarations...",
    "Validating Unit Sale Price (USP) under Rule 6(1A)...",
    "Generating statutory compliance report & notice..."
  ];

  useEffect(() => {
    api.getEcommercePresets()
      .then((data) => {
        setPresets(data);
        // Automatically run first preset on load
        if (data.length > 0) {
          handleRunAudit({ preset_id: data[0].id });
          setSelectedPresetId(data[0].id);
        }
      })
      .catch((err) => console.error("Error loading presets:", err));
  }, []);

  const handleRunAudit = async (params: { url?: string; preset_id?: string }) => {
    setLoading(true);
    setScrapingStep(0);

    const stepInterval = setInterval(() => {
      setScrapingStep((prev) => (prev < scrapingStepsText.length - 1 ? prev + 1 : prev));
    }, 450);

    try {
      const result = await api.auditEcommerceListing(params);
      setAuditReport(result);
      if (params.url) setUrlInput(params.url);
    } catch (err) {
      console.error("Audit failed:", err);
      alert("Failed to analyze URL. Please check the URL or try a demo preset.");
    } finally {
      clearInterval(stepInterval);
      setLoading(false);
    }
  };

  const handleCopyNotice = () => {
    if (auditReport?.notice_draft) {
      navigator.clipboard.writeText(auditReport.notice_draft);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    }
  };

  const handleDownloadNotice = () => {
    if (!auditReport) return;
    
    // Create an official printable legal PDF document window
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Please allow popups to download and print the official statutory notice.");
      return;
    }

    const listing = auditReport.scraped_listing;
    const violations = auditReport.statutory_checks.filter(c => c.status === "FAIL");
    const today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
    const noticeRef = `LMO/ECOM/${auditReport.audit_id.slice(0, 8).toUpperCase()}/${new Date().getFullYear()}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Statutory Notice - ${noticeRef}</title>
        <style>
          @page { size: A4; margin: 20mm; }
          body { font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif; color: #0f172a; line-height: 1.5; font-size: 13px; margin: 0; padding: 24px; }
          .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
          .header h2 { margin: 0; font-size: 16px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; }
          .header h1 { margin: 4px 0; font-size: 20px; font-weight: 900; color: #b91c1c; }
          .header p { margin: 0; font-size: 11px; color: #64748b; font-weight: 600; }
          .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 18px; font-size: 12px; }
          .meta-item { display: flex; flex-direction: column; }
          .meta-label { font-weight: 700; color: #64748b; font-size: 10px; text-transform: uppercase; }
          .meta-val { font-weight: 700; color: #0f172a; }
          .section-title { font-size: 13px; font-weight: 800; text-transform: uppercase; color: #0f172a; border-left: 3px solid #b91c1c; padding-left: 8px; margin: 16px 0 8px 0; }
          .notice-body { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-family: monospace; font-size: 11px; line-height: 1.6; white-space: pre-wrap; background: #fafafa; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
          th { background: #0f172a; color: #fff; font-weight: 700; font-size: 11px; text-transform: uppercase; }
          .status-fail { color: #dc2626; font-weight: 800; }
          .footer { margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 12px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11px; }
          .stamp { border: 2px dashed #b91c1c; color: #b91c1c; padding: 8px 14px; font-weight: 900; text-align: center; border-radius: 6px; font-size: 10px; text-transform: uppercase; }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="background: #0f172a; color: white; padding: 10px 16px; border-radius: 8px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
          <span>Official Legal Metrology E-Commerce Surveillance Notice</span>
          <button onclick="window.print()" style="background: #ef4444; color: white; border: none; padding: 6px 16px; border-radius: 6px; font-weight: 700; cursor: pointer;">Print / Save as PDF</button>
        </div>

        <div class="header">
          <h2>Government of India &bull; Ministry of Consumer Affairs</h2>
          <h1>Department of Legal Metrology</h1>
          <p>E-Commerce Digital Surveillance & Statutory Compliance Directorate</p>
        </div>

        <div class="meta-grid">
          <div class="meta-item"><span class="meta-label">Notice Reference No.</span><span class="meta-val">${noticeRef}</span></div>
          <div class="meta-item"><span class="meta-label">Date of Issuance</span><span class="meta-val">${today}</span></div>
          <div class="meta-item"><span class="meta-label">Target E-Commerce Entity</span><span class="meta-val">${listing.marketplace}</span></div>
          <div class="meta-item"><span class="meta-label">Seller / Packer Entity</span><span class="meta-val">${listing.seller_name || "Third-party Marketplace Seller"}</span></div>
          <div class="meta-item" style="grid-column: span 2;"><span class="meta-label">Product Under Inspection</span><span class="meta-val">${listing.title}</span></div>
          <div class="meta-item" style="grid-column: span 2;"><span class="meta-label">URL Listing</span><span class="meta-val" style="word-break: break-all; font-family: monospace; font-size: 11px;">${listing.url}</span></div>
        </div>

        <div class="section-title">Summary of Statutory Violations Detected</div>
        <table>
          <thead>
            <tr>
              <th>Legal Provision</th>
              <th>Rule Requirement</th>
              <th>Observed Evidence</th>
              <th>Verdict</th>
            </tr>
          </thead>
          <tbody>
            ${auditReport.statutory_checks.map(c => `
              <tr>
                <td><b>${c.rule_ref}</b></td>
                <td>${c.statutory_mandate}</td>
                <td>${c.observed_value || "Missing / Not Declared"}</td>
                <td class="${c.status === 'FAIL' ? 'status-fail' : ''}">${c.status}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>

        <div class="section-title">Official Show Cause Notice Text</div>
        <div class="notice-body">${auditReport.notice_draft}</div>

        <div class="footer">
          <div>
            <p style="margin: 0; font-weight: 700;">Authorized Digital Surveillance Officer</p>
            <p style="margin: 2px 0 0 0; color: #64748b;">Legal Metrology Enforcement Directorate</p>
          </div>
          <div class="stamp">
            NIYAMAK VERIFIED<br/>SECTION 36(1) ISSUANCE
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 500);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };


  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px", maxWidth: "1400px", margin: "0 auto", width: "100%" }}>
      {/* Header Banner */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <span style={{ 
              display: "inline-flex", alignItems: "center", gap: "6px", 
              padding: "4px 10px", borderRadius: "100px", 
              background: "rgba(255,37,0,0.1)", color: "var(--orange)", 
              fontSize: "11px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" 
            }}>
              <Globe size={13} /> Digital Surveillance & E-Commerce Cell
            </span>
            <span style={{ fontSize: "12px", color: "var(--muted)", fontWeight: 600 }}>
              PCR Rule 6(10)/(11) & Rule 6(1A)
            </span>
          </div>
          <h1 style={{ fontFamily: "var(--display)", fontSize: "clamp(26px, 3vw, 34px)", fontWeight: 900, color: "var(--ink)", margin: 0, letterSpacing: "-0.03em" }}>
            E-Commerce Listing Compliance Auditor
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "14px", margin: "6px 0 0 0", maxWidth: "700px", lineHeight: 1.5 }}>
            Audit digital product listings across Amazon, Blinkit, Zepto, and Flipkart for mandatory Legal Metrology declarations, Unit Sale Price (USP), and Country of Origin enforcement.
          </p>
        </div>

        {/* Action Status Summary */}
        {auditReport && (
          <div style={{ 
            display: "flex", alignItems: "center", gap: "16px", 
            background: "var(--bg)", padding: "12px 20px", borderRadius: "16px", border: "1px solid var(--line)" 
          }}>
            <div>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase" }}>Compliance Score</div>
              <div style={{ 
                fontFamily: "var(--display)", fontSize: "24px", fontWeight: 900, 
                color: auditReport.compliance_score >= 80 ? "#10b981" : (auditReport.compliance_score >= 50 ? "#f59e0b" : "var(--orange)") 
              }}>
                {auditReport.compliance_score}%
              </div>
            </div>
            <div style={{ width: "1px", height: "32px", background: "var(--line)" }} />
            <div>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase" }}>Contraventions</div>
              <div style={{ 
                fontFamily: "var(--display)", fontSize: "24px", fontWeight: 900, 
                color: auditReport.violations_count > 0 ? "var(--orange)" : "#10b981" 
              }}>
                {auditReport.violations_count}
              </div>
            </div>
            <div style={{ width: "1px", height: "32px", background: "var(--line)" }} />
            <div>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase" }}>Sec. 36(1) Penalty</div>
              <div style={{ fontFamily: "var(--display)", fontSize: "20px", fontWeight: 900, color: "var(--ink)" }}>
                ₹{auditReport.potential_penalty_inr.toLocaleString("en-IN")}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* URL Input Bar & Presets */}
      <div style={{ 
        background: "var(--bg)", 
        borderRadius: "20px", 
        border: "1px solid var(--line)", 
        padding: "20px 24px",
        boxShadow: "var(--shadow-sm)"
      }}>
        {/* URL Input Form */}
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            if (urlInput.trim()) {
              setSelectedPresetId(null);
              handleRunAudit({ url: urlInput.trim() });
            }
          }}
          style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "16px" }}
        >
          <div style={{ 
            flex: 1, display: "flex", alignItems: "center", gap: "10px", 
            background: "var(--card)", padding: "12px 18px", borderRadius: "100px", 
            border: "1px solid var(--line)" 
          }}>
            <Search size={18} color="var(--muted)" />
            <input 
              type="url" 
              placeholder="Paste product listing URL (e.g., https://www.amazon.in/dp/... or https://blinkit.com/prn/...)" 
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              style={{ 
                flex: 1, border: "none", background: "transparent", 
                outline: "none", fontSize: "14px", color: "var(--ink)", fontWeight: 500 
              }} 
            />
          </div>

          <button 
            type="submit"
            disabled={loading || !urlInput.trim()}
            style={{ 
              display: "flex", alignItems: "center", gap: "8px", 
              padding: "14px 28px", borderRadius: "100px", border: "none", 
              background: "var(--ink)", color: "var(--bg)", 
              fontSize: "14px", fontWeight: 700, cursor: loading ? "not-allowed" : "pointer",
              boxShadow: "0 4px 14px rgba(0,0,0,0.12)", transition: "all 0.2s" 
            }}
          >
            {loading ? <RefreshCw size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {loading ? "Auditing Listing..." : "Audit Listing"}
          </button>
        </form>

        {/* Preset Selector Chips */}
        <div>
          <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
            <ShoppingBag size={13} /> Quick Test Demo Presets:
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {presets.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    setSelectedPresetId(preset.id);
                    handleRunAudit({ preset_id: preset.id });
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "100px",
                    border: isSelected ? "1.5px solid var(--orange)" : "1px solid var(--line)",
                    background: isSelected ? "rgba(255,37,0,0.08)" : "var(--card)",
                    color: isSelected ? "var(--orange)" : "var(--ink)",
                    fontSize: "12px",
                    fontWeight: isSelected ? 700 : 500,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    transition: "all 0.2s"
                  }}
                >
                  <span style={{ 
                    width: 6, height: 6, borderRadius: "50%", 
                    background: preset.marketplace === "Amazon.in" ? "#ff9900" : (preset.marketplace === "Blinkit" ? "#facc15" : (preset.marketplace === "Zepto" ? "#8b5cf6" : "#2874f0")) 
                  }} />
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Loading HUD */}
      <AnimatePresence>
        {loading && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            style={{ 
              background: "var(--card)", 
              border: "1px solid var(--line)", 
              borderRadius: "16px", 
              padding: "20px 24px",
              boxShadow: "var(--shadow)",
              display: "flex",
              alignItems: "center",
              gap: "16px"
            }}
          >
            <div style={{ 
              width: "42px", height: "42px", borderRadius: "12px", 
              background: "rgba(255,37,0,0.1)", display: "flex", alignItems: "center", justifyContent: "center" 
            }}>
              <RefreshCw size={20} color="var(--orange)" className="animate-spin" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--ink)", marginBottom: "4px" }}>
                {scrapingStepsText[scrapingStep]}
              </div>
              <div style={{ height: "4px", background: "var(--bg-2)", borderRadius: "100px", overflow: "hidden" }}>
                <motion.div 
                  initial={{ width: "10%" }}
                  animate={{ width: `${((scrapingStep + 1) / scrapingStepsText.length) * 100}%` }}
                  transition={{ duration: 0.3 }}
                  style={{ height: "100%", background: "var(--orange)" }}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Audit Workspace */}
      {auditReport && !loading && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr", gap: "28px" }} className="ecom-grid">
          {/* Left Column: Scraped Listing Metadata */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Listing Summary Card */}
            <div style={{ 
              background: "var(--card)", 
              border: "1px solid var(--line)", 
              borderRadius: "24px", 
              padding: "24px",
              boxShadow: "var(--shadow-sm)"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ 
                    display: "inline-flex", alignItems: "center", gap: "6px", 
                    padding: "4px 12px", borderRadius: "100px", 
                    background: "var(--bg)", border: "1px solid var(--line)", 
                    fontSize: "12px", fontWeight: 700, color: "var(--ink)" 
                  }}>
                    <ShoppingBag size={13} /> {auditReport.scraped_listing.marketplace}
                  </span>

                  {auditReport.scraped_listing.extraction_source && (
                    <span style={{
                      display: "inline-flex", alignItems: "center", gap: "5px",
                      padding: "4px 10px", borderRadius: "100px",
                      background: auditReport.scraped_listing.extraction_source.includes("Live") ? "rgba(16,185,129,0.1)" : "rgba(99,102,241,0.1)",
                      color: auditReport.scraped_listing.extraction_source.includes("Live") ? "#10b981" : "#6366f1",
                      fontSize: "11px", fontWeight: 700
                    }}>
                      <Sparkles size={11} /> {auditReport.scraped_listing.extraction_source}
                    </span>
                  )}
                </div>

                <a 
                  href={auditReport.scraped_listing.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  style={{ 
                    display: "flex", alignItems: "center", gap: "4px", 
                    fontSize: "12px", fontWeight: 600, color: "var(--muted)", textDecoration: "none" 
                  }}
                >
                  Visit Listing <ExternalLink size={12} />
                </a>
              </div>

              {/* Product Thumbnail & Title */}
              <div style={{ display: "flex", gap: "16px", marginBottom: "20px" }}>
                {auditReport.scraped_listing.images.length > 0 ? (
                  <img 
                    src={auditReport.scraped_listing.images[0]} 
                    alt={auditReport.scraped_listing.title}
                    style={{ 
                      width: "80px", height: "80px", borderRadius: "14px", 
                      objectFit: "cover", border: "1px solid var(--line)", background: "#fff" 
                    }} 
                  />
                ) : (
                  <div style={{ 
                    width: "80px", height: "80px", borderRadius: "14px", 
                    background: "var(--bg)", border: "1px solid var(--line)", 
                    display: "flex", alignItems: "center", justifyContent: "center" 
                  }}>
                    <ShoppingBag size={28} color="var(--muted)" />
                  </div>
                )}
                <div>
                  {auditReport.scraped_listing.brand && (
                    <div style={{ fontSize: "11px", fontWeight: 800, color: "var(--orange)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      {auditReport.scraped_listing.brand}
                    </div>
                  )}
                  <h3 style={{ fontFamily: "var(--display)", fontSize: "16px", fontWeight: 800, color: "var(--ink)", margin: "4px 0", lineHeight: 1.3 }}>
                    {auditReport.scraped_listing.title}
                  </h3>
                  {auditReport.scraped_listing.seller_name && (
                    <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                      Seller: <strong>{auditReport.scraped_listing.seller_name}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Key Declarations Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div style={{ background: "var(--bg)", padding: "12px", borderRadius: "12px", border: "1px solid var(--line)" }}>
                  <div style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>MRP (Taxes Incl.)</div>
                  <div style={{ fontSize: "14px", fontWeight: 800, color: "var(--ink)", marginTop: "2px" }}>
                    {auditReport.scraped_listing.mrp || "Not Declared"}
                  </div>
                </div>

                <div style={{ background: "var(--bg)", padding: "12px", borderRadius: "12px", border: "1px solid var(--line)" }}>
                  <div style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>Unit Sale Price (USP)</div>
                  <div style={{ 
                    fontSize: "14px", fontWeight: 800, 
                    color: auditReport.scraped_listing.unit_sale_price ? "var(--ink)" : "var(--orange)", marginTop: "2px" 
                  }}>
                    {auditReport.scraped_listing.unit_sale_price || "Missing (Rule 6(1A))"}
                  </div>
                </div>

                <div style={{ background: "var(--bg)", padding: "12px", borderRadius: "12px", border: "1px solid var(--line)" }}>
                  <div style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>Net Quantity</div>
                  <div style={{ fontSize: "14px", fontWeight: 800, color: "var(--ink)", marginTop: "2px" }}>
                    {auditReport.scraped_listing.net_quantity || "Missing"}
                  </div>
                </div>

                <div style={{ background: "var(--bg)", padding: "12px", borderRadius: "12px", border: "1px solid var(--line)" }}>
                  <div style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700 }}>Country of Origin</div>
                  <div style={{ fontSize: "14px", fontWeight: 800, color: "var(--ink)", marginTop: "2px" }}>
                    {auditReport.scraped_listing.country_of_origin || "Missing"} {auditReport.scraped_listing.is_imported && "🌍"}
                  </div>
                </div>
              </div>

              {/* Manufacturer / Importer Address */}
              <div style={{ marginTop: "14px", background: "var(--bg)", padding: "14px", borderRadius: "12px", border: "1px solid var(--line)" }}>
                <div style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700, marginBottom: "4px" }}>
                  {auditReport.scraped_listing.is_imported ? "Importer & Foreign Manufacturer Address" : "Manufacturer / Packer Address"}
                </div>
                <div style={{ fontSize: "12px", color: "var(--ink)", lineHeight: 1.4 }}>
                  {auditReport.scraped_listing.is_imported ? (
                    auditReport.scraped_listing.importer_details ? (
                      <>
                        <strong>Importer:</strong> {auditReport.scraped_listing.importer_details}<br />
                        {auditReport.scraped_listing.manufacturer_details && <><strong>Mfg:</strong> {auditReport.scraped_listing.manufacturer_details}</>}
                      </>
                    ) : (
                      <span style={{ color: "var(--orange)", fontWeight: 700 }}>⚠️ Missing Indian Importer Details on Listing</span>
                    )
                  ) : (
                    auditReport.scraped_listing.manufacturer_details || auditReport.scraped_listing.packer_details || "Missing complete address"
                  )}
                </div>
              </div>

              {/* Consumer Care */}
              <div style={{ marginTop: "10px", background: "var(--bg)", padding: "14px", borderRadius: "12px", border: "1px solid var(--line)" }}>
                <div style={{ fontSize: "11px", color: "var(--muted)", fontWeight: 700, marginBottom: "4px" }}>
                  Consumer Care & Grievance Contact
                </div>
                <div style={{ fontSize: "12px", color: auditReport.scraped_listing.consumer_care ? "var(--ink)" : "var(--orange)" }}>
                  {auditReport.scraped_listing.consumer_care || "⚠️ No consumer helpline or grievance email found"}
                </div>
              </div>
            </div>

            {/* Statutory Exemption Callout */}
            <div style={{ 
              background: "rgba(16, 185, 129, 0.06)", 
              border: "1px solid rgba(16, 185, 129, 0.2)", 
              borderRadius: "18px", 
              padding: "16px 20px" 
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#10b981", fontWeight: 800, fontSize: "13px", marginBottom: "4px" }}>
                <CheckCircle2 size={16} /> Rule 6(10) Proviso Exemption Active
              </div>
              <p style={{ fontSize: "12px", color: "var(--ink)", margin: 0, lineHeight: 1.5 }}>
                Digital e-commerce listings are legally exempt from displaying the month & year of manufacture, as per the 2021 Legal Metrology Amendment Rules.
              </p>
            </div>
          </div>

          {/* Right Column: Rule 6(10)/(11) Compliance Matrix & Notice Tabs */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* View Selector Tabs */}
            <div style={{ 
              display: "flex", background: "var(--bg)", padding: "4px", 
              borderRadius: "100px", border: "1px solid var(--line)", width: "fit-content" 
            }}>
              <button
                onClick={() => setActiveTab("audit")}
                style={{
                  padding: "8px 20px", borderRadius: "100px", border: "none",
                  background: activeTab === "audit" ? "var(--ink)" : "transparent",
                  color: activeTab === "audit" ? "var(--bg)" : "var(--muted)",
                  fontSize: "13px", fontWeight: 700, cursor: "pointer"
                }}
              >
                Rule 6 Checklist ({auditReport.statutory_checks.length})
              </button>

              <button
                onClick={() => setActiveTab("notice")}
                style={{
                  padding: "8px 20px", borderRadius: "100px", border: "none",
                  background: activeTab === "notice" ? "var(--ink)" : "transparent",
                  color: activeTab === "notice" ? "var(--bg)" : "var(--muted)",
                  fontSize: "13px", fontWeight: 700, cursor: "pointer",
                  display: "flex", alignItems: "center", gap: "6px"
                }}
              >
                <FileText size={14} /> Statutory Notice
                {auditReport.violations_count > 0 && (
                  <span style={{ 
                    padding: "2px 6px", borderRadius: "100px", 
                    background: "var(--orange)", color: "#fff", fontSize: "10px", fontWeight: 900 
                  }}>
                    {auditReport.violations_count}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("specs")}
                style={{
                  padding: "8px 20px", borderRadius: "100px", border: "none",
                  background: activeTab === "specs" ? "var(--ink)" : "transparent",
                  color: activeTab === "specs" ? "var(--bg)" : "var(--muted)",
                  fontSize: "13px", fontWeight: 700, cursor: "pointer"
                }}
              >
                Raw Specs Table
              </button>
            </div>

            {/* Tab 1: Rule Checklist */}
            {activeTab === "audit" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {auditReport.statutory_checks.map((check) => {
                  const isPass = check.status === "PASS";
                  const isExempt = check.status === "EXEMPT";
                  const isFail = check.status === "FAIL";

                  return (
                    <div 
                      key={check.rule_id}
                      style={{
                        background: "var(--card)",
                        border: isFail ? "1.5px solid var(--orange)" : "1px solid var(--line)",
                        borderRadius: "16px",
                        padding: "16px 20px",
                        boxShadow: "var(--shadow-sm)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          {isPass && <CheckCircle2 size={18} color="#10b981" />}
                          {isFail && <XCircle size={18} color="var(--orange)" />}
                          {isExempt && <ShieldCheck size={18} color="#6366f1" />}
                          <div>
                            <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--ink)" }}>
                              {check.title}
                            </span>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted)", marginLeft: "8px" }}>
                              {check.rule_ref}
                            </span>
                          </div>
                        </div>

                        <span style={{
                          padding: "3px 10px", borderRadius: "100px",
                          fontSize: "11px", fontWeight: 800, textTransform: "uppercase",
                          background: isPass ? "rgba(16,185,129,0.1)" : (isFail ? "rgba(255,37,0,0.1)" : "rgba(99,102,241,0.1)"),
                          color: isPass ? "#10b981" : (isFail ? "var(--orange)" : "#6366f1")
                        }}>
                          {check.status}
                        </span>
                      </div>

                      <p style={{ fontSize: "12px", color: "var(--muted)", margin: 0 }}>
                        {check.statutory_mandate}
                      </p>

                      <div style={{ 
                        display: "flex", alignItems: "center", gap: "8px", 
                        background: "var(--bg)", padding: "8px 12px", borderRadius: "8px", fontSize: "12px" 
                      }}>
                        <span style={{ fontWeight: 700, color: "var(--muted)" }}>Observed:</span>
                        <span style={{ color: isFail ? "var(--orange)" : "var(--ink)", fontWeight: 600 }}>
                          {check.observed_value || "None"}
                        </span>
                      </div>

                      {isFail && check.remediation && (
                        <div style={{ fontSize: "12px", color: "var(--orange)", fontWeight: 600, display: "flex", alignItems: "center", gap: "6px" }}>
                          <CornerDownRight size={13} /> {check.remediation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 2: Statutory Notice */}
            {activeTab === "notice" && (
              <div style={{ 
                background: "var(--card)", 
                border: "1px solid var(--line)", 
                borderRadius: "20px", 
                padding: "24px",
                boxShadow: "var(--shadow-sm)"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <div>
                    <h3 style={{ fontFamily: "var(--display)", fontSize: "16px", fontWeight: 800, margin: 0 }}>
                      Official Statutory Notice under Section 36(1)
                    </h3>
                    <p style={{ fontSize: "12px", color: "var(--muted)", margin: 0 }}>
                      Formatted for dispatch to {auditReport.scraped_listing.marketplace} & seller.
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      onClick={handleCopyNotice}
                      style={{
                        display: "flex", alignItems: "center", gap: "6px",
                        padding: "8px 16px", borderRadius: "100px",
                        border: "1px solid var(--line)", background: "var(--bg)",
                        fontSize: "12px", fontWeight: 700, cursor: "pointer", color: "var(--ink)"
                      }}
                    >
                      {copiedNotice ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                      {copiedNotice ? "Copied!" : "Copy Text"}
                    </button>

                    <button
                      onClick={handleDownloadNotice}
                      style={{
                        display: "flex", alignItems: "center", gap: "6px",
                        padding: "8px 16px", borderRadius: "100px",
                        border: "none", background: "var(--ink)",
                        fontSize: "12px", fontWeight: 700, cursor: "pointer", color: "var(--bg)"
                      }}
                    >
                      <Download size={14} /> Download Notice
                    </button>
                  </div>
                </div>

                {/* Monospace Notice View */}
                <pre style={{
                  background: "var(--bg)",
                  border: "1px solid var(--line)",
                  borderRadius: "14px",
                  padding: "20px",
                  fontFamily: "monospace",
                  fontSize: "12px",
                  lineHeight: 1.6,
                  color: "var(--ink)",
                  overflowX: "auto",
                  whiteSpace: "pre-wrap",
                  margin: 0
                }}>
                  {auditReport.notice_draft}
                </pre>
              </div>
            )}

            {/* Tab 3: Raw Specs Table */}
            {activeTab === "specs" && (
              <div style={{ 
                background: "var(--card)", 
                border: "1px solid var(--line)", 
                borderRadius: "20px", 
                padding: "24px",
                boxShadow: "var(--shadow-sm)"
              }}>
                <h3 style={{ fontFamily: "var(--display)", fontSize: "16px", fontWeight: 800, margin: "0 0 16px 0" }}>
                  Extracted Specifications & DOM Key-Values
                </h3>

                {Object.keys(auditReport.scraped_listing.specifications_table).length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "8px" }}>
                    {Object.entries(auditReport.scraped_listing.specifications_table).map(([k, v]) => (
                      <div 
                        key={k} 
                        style={{ 
                          display: "flex", justifyContent: "space-between", 
                          padding: "10px 14px", background: "var(--bg)", borderRadius: "8px", border: "1px solid var(--line)", fontSize: "13px" 
                        }}
                      >
                        <span style={{ fontWeight: 700, color: "var(--muted)" }}>{k}</span>
                        <span style={{ fontWeight: 600, color: "var(--ink)", maxWidth: "60%", textAlign: "right" }}>{v}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: "var(--muted)", fontSize: "13px", margin: 0 }}>
                    No raw HTML table elements found on this page. All fields extracted from structured JSON-LD & meta tags.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
