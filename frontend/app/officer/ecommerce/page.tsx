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
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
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
    setSelectedImageIndex(0);

    const stepInterval = setInterval(() => {
      setScrapingStep((prev) => (prev < scrapingStepsText.length - 1 ? prev + 1 : prev));
    }, 450);

    try {
      const result = await api.auditEcommerceListing(params);
      setAuditReport(result);
      setSelectedImageIndex(0);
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
    <div className="flex flex-col gap-6 max-w-[1400px] mx-auto w-full">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[rgba(255,37,0,0.1)] text-[var(--orange)] text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider">
              <Globe size={13} /> Digital Surveillance & E-Commerce Cell
            </span>
            <span className="text-[11px] sm:text-xs text-[var(--muted)] font-semibold">
              PCR Rule 6(10)/(11) & Rule 6(1A)
            </span>
          </div>
          <h1 className="font-[family-name:var(--display)] text-2xl sm:text-3xl lg:text-4xl font-black text-[var(--ink)] tracking-tight m-0">
            E-Commerce Listing Auditor
          </h1>
          <p className="text-[var(--muted)] text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
            Audit digital product listings across Amazon, Blinkit, Zepto, and Flipkart for mandatory Legal Metrology declarations, Unit Sale Price (USP), and Country of Origin.
          </p>
        </div>

        {/* Action Status Summary */}
        {auditReport && (
          <div className="flex items-center gap-3 sm:gap-5 bg-[var(--bg)] p-3 sm:p-4 rounded-2xl border border-[var(--line)] w-full sm:w-auto justify-between sm:justify-start">
            <div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[var(--muted)] uppercase">Compliance</div>
              <div className={`font-[family-name:var(--display)] text-xl sm:text-2xl font-black ${
                auditReport.compliance_score >= 80 ? "text-emerald-500" : (auditReport.compliance_score >= 50 ? "text-amber-500" : "text-[var(--orange)]")
              }`}>
                {auditReport.compliance_score}%
              </div>
            </div>
            <div className="w-[1px] h-8 bg-[var(--line)]" />
            <div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[var(--muted)] uppercase">Violations</div>
              <div className={`font-[family-name:var(--display)] text-xl sm:text-2xl font-black ${
                auditReport.violations_count > 0 ? "text-[var(--orange)]" : "text-emerald-500"
              }`}>
                {auditReport.violations_count}
              </div>
            </div>
            <div className="w-[1px] h-8 bg-[var(--line)]" />
            <div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[var(--muted)] uppercase">Penalty</div>
              <div className="font-[family-name:var(--display)] text-lg sm:text-xl font-black text-[var(--ink)]">
                ₹{auditReport.potential_penalty_inr.toLocaleString("en-IN")}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* URL Input Bar & Presets */}
      <div className="bg-[var(--bg)] rounded-3xl border border-[var(--line)] p-4 sm:p-6 shadow-sm">
        {/* URL Input Form */}
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            if (urlInput.trim()) {
              setSelectedPresetId(null);
              handleRunAudit({ url: urlInput.trim() });
            }
          }}
          className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center mb-4"
        >
          <div className="flex-1 flex items-center gap-2.5 bg-[var(--card)] px-4 py-3 rounded-2xl border border-[var(--line)] focus-within:border-[var(--orange)] transition-colors">
            <Search size={17} className="text-[var(--muted)] shrink-0" />
            <input 
              type="url" 
              placeholder="Paste product listing URL (Amazon, Blinkit, Zepto, Flipkart)..." 
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="flex-1 border-none bg-transparent outline-none text-xs sm:text-sm text-[var(--ink)] font-medium placeholder:text-[var(--muted)]"
            />
          </div>

          <button 
            type="submit"
            disabled={loading || !urlInput.trim()}
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl border-none bg-[var(--ink)] text-[var(--bg)] text-xs sm:text-sm font-bold cursor-pointer hover:opacity-90 disabled:opacity-50 transition-all shadow-sm shrink-0"
          >
            {loading ? <RefreshCw size={15} className="animate-spin" /> : <Sparkles size={15} />}
            <span>{loading ? "Auditing Listing..." : "Audit Listing"}</span>
          </button>
        </form>

        {/* Preset Selector Chips */}
        <div>
          <div className="text-[11px] font-bold text-[var(--muted)] uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <ShoppingBag size={12} /> Quick Test Demo Presets:
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar scroll-touch pb-1">
            {presets.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    setSelectedPresetId(preset.id);
                    handleRunAudit({ preset_id: preset.id });
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
                    isSelected 
                      ? "bg-[rgba(255,37,0,0.1)] text-[var(--orange)] border border-[var(--orange)]" 
                      : "bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] hover:border-[var(--muted)]"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${
                    preset.marketplace === "Amazon.in" ? "bg-[#ff9900]" : (preset.marketplace === "Blinkit" ? "bg-[#facc15]" : (preset.marketplace === "Zepto" ? "bg-[#8b5cf6]" : "bg-[#2874f0]"))
                  }`} />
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Scraped Listing Metadata (5 Cols) */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Listing Summary Card */}
            <div className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-5 sm:p-6 shadow-sm">
              <div className="flex justify-between items-start mb-4 flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]">
                    <ShoppingBag size={13} /> {auditReport.scraped_listing.marketplace}
                  </span>

                  {auditReport.scraped_listing.extraction_source && (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      auditReport.scraped_listing.extraction_source.includes("Live") 
                        ? "bg-emerald-500/10 text-emerald-600" 
                        : "bg-indigo-500/10 text-indigo-600"
                    }`}>
                      <Sparkles size={11} /> {auditReport.scraped_listing.extraction_source}
                    </span>
                  )}
                </div>

                <a 
                  href={auditReport.scraped_listing.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] transition-colors text-decoration-none"
                >
                  Visit Listing <ExternalLink size={12} />
                </a>
              </div>

              {/* Product Gallery & Title */}
              <div className="flex gap-4 mb-4 items-start">
                {auditReport.scraped_listing.images && auditReport.scraped_listing.images.length > 0 ? (
                  <div className="flex flex-col gap-2 shrink-0">
                    <div className="relative">
                      <img 
                        src={auditReport.scraped_listing.images[selectedImageIndex] || auditReport.scraped_listing.images[0]} 
                        alt={auditReport.scraped_listing.title}
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                        }}
                        className="w-[90px] h-[90px] sm:w-[110px] sm:h-[110px] rounded-2xl object-contain border border-[var(--line)] bg-white shadow-xs p-1"
                      />
                      {auditReport.scraped_listing.images.length > 1 && (
                        <span className="absolute bottom-1 right-1 bg-black/75 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full backdrop-blur-xs">
                          {selectedImageIndex + 1}/{auditReport.scraped_listing.images.length}
                        </span>
                      )}
                    </div>

                    {/* Thumbnail Selector Strip */}
                    {auditReport.scraped_listing.images.length > 1 && (
                      <div className="flex gap-1 max-w-[90px] sm:max-w-[110px] overflow-x-auto no-scrollbar scroll-touch pb-0.5">
                        {auditReport.scraped_listing.images.slice(0, 5).map((imgUrl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedImageIndex(idx)}
                            className={`p-0 rounded-md w-6 h-6 overflow-hidden cursor-pointer bg-white shrink-0 ${
                              idx === selectedImageIndex ? "border-2 border-[var(--orange)]" : "border border-[var(--line)]"
                            }`}
                          >
                            <img src={imgUrl} alt="" className="w-full h-full object-contain" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center shrink-0">
                    <ShoppingBag size={28} className="text-[var(--muted)]" />
                  </div>
                )}
                
                <div className="flex-1 min-w-0">
                  {auditReport.scraped_listing.brand && (
                    <div className="text-[10px] sm:text-[11px] font-black text-[var(--orange)] uppercase tracking-wider">
                      {auditReport.scraped_listing.brand}
                    </div>
                  )}
                  <h3 className="font-[family-name:var(--display)] text-xs sm:text-sm font-bold text-[var(--ink)] my-1 leading-snug break-words">
                    {auditReport.scraped_listing.title}
                  </h3>
                  {auditReport.scraped_listing.seller_name && (
                    <div className="text-[11px] text-[var(--muted)] mt-1 truncate">
                      Seller: <strong className="text-[var(--ink)]">{auditReport.scraped_listing.seller_name}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Key Declarations Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[var(--bg)] p-3 rounded-xl border border-[var(--line)]">
                  <div className="text-[10px] text-[var(--muted)] font-bold">MRP (Taxes Incl.)</div>
                  <div className="text-xs sm:text-sm font-black text-[var(--ink)] mt-0.5">
                    {auditReport.scraped_listing.mrp || "Not Declared"}
                  </div>
                </div>

                <div className="bg-[var(--bg)] p-3 rounded-xl border border-[var(--line)]">
                  <div className="text-[10px] text-[var(--muted)] font-bold">Unit Sale Price (USP)</div>
                  <div className={`text-xs sm:text-sm font-black mt-0.5 ${
                    auditReport.scraped_listing.unit_sale_price ? "text-[var(--ink)]" : "text-[var(--orange)]"
                  }`}>
                    {auditReport.scraped_listing.unit_sale_price || "Missing (Rule 6(1A))"}
                  </div>
                </div>

                <div className="bg-[var(--bg)] p-3 rounded-xl border border-[var(--line)]">
                  <div className="text-[10px] text-[var(--muted)] font-bold">Net Quantity</div>
                  <div className="text-xs sm:text-sm font-black text-[var(--ink)] mt-0.5">
                    {auditReport.scraped_listing.net_quantity || "Missing"}
                  </div>
                </div>

                <div className="bg-[var(--bg)] p-3 rounded-xl border border-[var(--line)]">
                  <div className="text-[10px] text-[var(--muted)] font-bold">Country of Origin</div>
                  <div className="text-xs sm:text-sm font-black text-[var(--ink)] mt-0.5">
                    {auditReport.scraped_listing.country_of_origin || "Missing"} {auditReport.scraped_listing.is_imported && "🌍"}
                  </div>
                </div>
              </div>

              {/* Manufacturer / Importer Address */}
              <div className="mt-3.5 bg-[var(--bg)] p-3.5 rounded-xl border border-[var(--line)]">
                <div className="text-[10px] text-[var(--muted)] font-bold mb-1">
                  {auditReport.scraped_listing.is_imported ? "Importer & Foreign Manufacturer Address" : "Manufacturer / Packer Address"}
                </div>
                <div className="text-xs text-[var(--ink)] leading-relaxed">
                  {auditReport.scraped_listing.is_imported ? (
                    auditReport.scraped_listing.importer_details ? (
                      <>
                        <strong>Importer:</strong> {auditReport.scraped_listing.importer_details}<br />
                        {auditReport.scraped_listing.manufacturer_details && <><strong>Mfg:</strong> {auditReport.scraped_listing.manufacturer_details}</>}
                      </>
                    ) : (
                      <span className="text-[var(--orange)] font-bold">⚠️ Missing Indian Importer Details on Listing</span>
                    )
                  ) : (
                    auditReport.scraped_listing.manufacturer_details || auditReport.scraped_listing.packer_details || "Missing complete address"
                  )}
                </div>
              </div>

              {/* Consumer Care */}
              <div className="mt-2.5 bg-[var(--bg)] p-3.5 rounded-xl border border-[var(--line)]">
                <div className="text-[10px] text-[var(--muted)] font-bold mb-1">
                  Consumer Care & Grievance Contact
                </div>
                <div className={`text-xs ${auditReport.scraped_listing.consumer_care ? "text-[var(--ink)]" : "text-[var(--orange)]"}`}>
                  {auditReport.scraped_listing.consumer_care || "⚠️ No consumer helpline or grievance email found"}
                </div>
              </div>
            </div>

            {/* Statutory Exemption Callout */}
            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-emerald-600 font-extrabold text-xs sm:text-sm mb-1">
                <CheckCircle2 size={15} /> Rule 6(10) Proviso Exemption Active
              </div>
              <p className="text-xs text-[var(--ink)] m-0 leading-relaxed">
                Digital e-commerce listings are legally exempt from displaying the month & year of manufacture, as per the 2021 Legal Metrology Amendment Rules.
              </p>
            </div>
          </div>

          {/* Right Column: Rule 6(10)/(11) Compliance Matrix & Notice Tabs (7 Cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* View Selector Tabs */}
            <div className="flex bg-[var(--bg)] p-1 rounded-full border border-[var(--line)] w-full sm:w-fit overflow-x-auto no-scrollbar scroll-touch">
              <button
                onClick={() => setActiveTab("audit")}
                className={`px-4 py-2 rounded-full border-none text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${
                  activeTab === "audit" ? "bg-[var(--ink)] text-[var(--bg)] shadow-xs" : "bg-transparent text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                Rule 6 Checklist ({auditReport.statutory_checks.length})
              </button>

              <button
                onClick={() => setActiveTab("notice")}
                className={`px-4 py-2 rounded-full border-none text-xs font-bold cursor-pointer whitespace-nowrap flex items-center gap-1.5 transition-all ${
                  activeTab === "notice" ? "bg-[var(--ink)] text-[var(--bg)] shadow-xs" : "bg-transparent text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                <FileText size={13} /> Statutory Notice
                {auditReport.violations_count > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[var(--orange)] text-white text-[9px] font-black">
                    {auditReport.violations_count}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("specs")}
                className={`px-4 py-2 rounded-full border-none text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${
                  activeTab === "specs" ? "bg-[var(--ink)] text-[var(--bg)] shadow-xs" : "bg-transparent text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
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
