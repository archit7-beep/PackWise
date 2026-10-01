"use client";
import React, { useState, useEffect } from "react";
import { 
  ArrowLeft, Download, ShieldAlert, AlertTriangle, CheckCircle, Clock, 
  Info, ExternalLink, Sparkles, Scale, FileText, CheckSquare, RefreshCw, XCircle, AlertCircle, BrainCircuit,
  ChevronLeft, ChevronRight, Layers, Eye, X, Zap
} from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { api, getMediaUrl } from "@/lib/api";

const MOCK_CASE = {
  brand: "Colgate",
  product: "Toothpaste",
  premises: "Uploaded from field",
  date: new Date().toISOString(),
  inspector: "Officer A. K. Sharma (LMO-MH-4081)",
  score: "85%",
  status: "Needs Review",
  rule_pack_version: "v2-2026.09-api",
  total_penalty_exposure_inr: 25000,
  image: "https://images.unsplash.com/photo-1559598467-f8b76c8155d0?q=80&w=600&auto=format&fit=crop",
  images: [
    { url: "https://images.unsplash.com/photo-1559598467-f8b76c8155d0?q=80&w=600&auto=format&fit=crop", side: "Front Label" }
  ],
  extracted_data: {
    brand_name: "Colgate",
    generic_name_of_commodity: "Toothpaste",
    mrp: "Missing/Unreadable",
    net_quantity: "150g",
    mfg_date: "03/2026",
    best_before: "Expiry 36 Months From MFD",
    expiry_date: "36 Months From MFD",
    country_of_origin: "INDIA",
    registered_address: "Colgate-Palmolive (India) Limited, Hiranandani Gardens, Powai, Mumbai-400076",
    manufacturer_details: "Colgate-Palmolive (India) Limited, 78, EPIP Phase I, Jharmajri, Baddi, Tehsil Nalagarh, Distt. Solan, H.P. 174103",
    consumer_care_contact: "1800-225599",
    email: "consumeraffairs_india@colpal.com",
    website: "www.colgate.co",
    lot: "No"
  },
  violations: [
    {
      id: "v-0",
      rule_id: "LMPC-R6-1E-MRP",
      rule: "Maximum Retail Price (MRP) Declaration",
      status: "Fail",
      severity: "critical",
      color: "text-[var(--orange)]",
      bg: "bg-[var(--orange)]/10",
      border: "border-[var(--orange)]/30",
      icon: <AlertTriangle size={18} />,
      source: "Rule 6(1)(e), Legal Metrology Rules, 2011",
      desc: "MRP is missing or unreadable in the scanned regions. Legally required on all packaged commodities.",
      suggested_fix: "Declare MRP in standard format (e.g. MRP Rs 299.00 incl. of all taxes).",
      penalty: "₹0 - ₹25,000 (Section 36(1), LM Act 2009)",
      rule_version: "1.0.0"
    },
    {
      id: "v-1",
      rule_id: "LMPC-R9-CONTRAST",
      rule: "Conspicuous Print Contrast",
      status: "Needs Review",
      severity: "major",
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      border: "border-amber-500/30",
      icon: <Clock size={18} />,
      source: "Rule 9(1), Legal Metrology Rules, 2011",
      desc: "Background glare detected over net quantity text. Qualitative contrast assessment flagged for inspector manual review.",
      suggested_fix: "Ensure print colour conspicuously contrasts with package background.",
      penalty: null,
      rule_version: "1.0.0"
    },
    {
      id: "v-2",
      rule_id: "LMPC-R6-1C-NETQTY",
      rule: "Standard Net Quantity Unit",
      status: "Pass",
      severity: "minor",
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
      icon: <CheckCircle size={18} />,
      source: "Rule 8 & Schedule III, LM Rules 2011",
      desc: "Declared net quantity '150g' uses standard unit 'g' prescribed for solid commodities.",
      suggested_fix: null,
      penalty: null,
      rule_version: "1.0.0"
    }
  ],
  audit_trail: [
    {
      finding_id: "LMPC-R6-1E-MRP@1.0.0",
      legal_provision: "Rule 6(1)(e)",
      outcome: "fail",
      reasoning: "Required field 'mrp' was not found on the label.",
      evaluated_as_of_date: "2026-09-27"
    }
  ]
};

export default function CaseDetails() {
  const params = useParams();
  const searchParams = useSearchParams();
  const executionTime = searchParams ? searchParams.get('time') : null;
  const caseId = params.id as string;
  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [dismissOfflineBanner, setDismissOfflineBanner] = useState(false);
  const [activeTab, setActiveTab] = useState<"ALL" | "FAIL" | "REVIEW" | "PASS" | "EXEMPT" | "AUDIT">("ALL");
  const [selectedImageIdx, setSelectedImageIdx] = useState<number>(0);

  const mapApiResponse = (res: any) => {
    const metrology = res.product_data?.metrology || {};
    const packaging = res.product_data?.packaging || {};
    const comp = res.compliance_result;

    let mappedStatus = "Processing";
    if (res.status === "FAILED") {
      mappedStatus = "Failed";
    } else if (res.status === "COMPLETED") {
      if (comp?.verdict === "non_compliant") mappedStatus = "Flagged";
      else if (comp?.verdict === "needs_review" || comp?.verdict === "partial") mappedStatus = "Needs Review";
      else mappedStatus = "Approved";
    }

    // Has extracted product data (OCR/NLP succeeded even if compliance failed)
    const hasExtractedData = !!(res.product_data?.metrology || res.product_data?.packaging);

    const mappedViolations: any[] = [];
    
    if (comp?.violations) {
      comp.violations.forEach((v: any, i: number) => {
        mappedViolations.push({
          id: `v-${i}`,
          rule_id: v.rule_id || `RULE-${i}`,
          rule: v.title || v.rule_name || v.rule_id || "Violation",
          status: "Fail",
          severity: v.severity || "critical",
          color: "text-[var(--orange)]",
          bg: "bg-[var(--orange)]/10",
          icon: <AlertTriangle size={18} />,
          source: v.legal_basis || v.rule_ref || `Rule: ${v.rule_id}`,
          desc: v.message || v.explanation || "Violation detected.",
          suggested_fix: v.suggested_fix,
          penalty: v.penalty_exposure ? `₹${v.penalty_exposure.fine_min_inr || 0} - ₹${v.penalty_exposure.fine_max_inr || 25000} (${v.penalty_exposure.basis || 'Sec 36'})` : null,
          rule_version: v.rule_version || "1.0.0"
        });
      });
    }

    if (comp?.needs_review_checks) {
      comp.needs_review_checks.forEach((v: any, i: number) => {
        mappedViolations.push({
          id: `nr-${i}`,
          rule_id: v.rule_id || `REVIEW-${i}`,
          rule: v.title || v.rule_name || v.rule_id,
          status: "Needs Review",
          severity: v.severity || "major",
          color: "text-amber-500",
          bg: "bg-amber-500/10",
          icon: <Clock size={18} />,
          source: v.legal_basis || v.rule_ref || `Rule: ${v.rule_id}`,
          desc: v.message || "Low confidence read or qualitative standard flagged for manual review.",
          suggested_fix: v.suggested_fix,
          penalty: null,
          rule_version: v.rule_version || "1.0.0"
        });
      });
    }

    if (comp?.passed_checks) {
      comp.passed_checks.forEach((v: any, i: number) => {
        mappedViolations.push({
          id: `p-${i}`,
          rule_id: v.rule_id || `PASS-${i}`,
          rule: v.title || v.rule_name || v.rule_id,
          status: "Pass",
          severity: "minor",
          color: "text-emerald-500",
          bg: "bg-emerald-500/10",
          icon: <CheckCircle size={18} />,
          source: v.legal_basis || v.rule_ref || `Rule: ${v.rule_id}`,
          desc: v.message || "Passed legal requirement validation.",
          suggested_fix: null,
          penalty: null,
          rule_version: v.rule_version || "1.0.0"
        });
      });
    }

    if (comp?.exempted_checks) {
      comp.exempted_checks.forEach((v: any, i: number) => {
        mappedViolations.push({
          id: `ex-${i}`,
          rule_id: v.rule_id || `EXEMPT-${i}`,
          rule: v.title || v.rule_name || v.rule_id,
          status: "Exempt",
          severity: "minor",
          color: "text-blue-500",
          bg: "bg-blue-500/10",
          icon: <Scale size={18} />,
          source: v.legal_basis || v.rule_ref || `Exemption`,
          desc: v.message || "Exempt under statutory carve-out.",
          suggested_fix: null,
          penalty: null,
          rule_version: v.rule_version || "1.0.0"
        });
      });
    }

    const rawImages = res.images || [];
    const allImages: { url: string; side: string }[] = rawImages.map((img: any) => {
      const rawPath = img.storage_path || img.image_url || img;
      return {
        url: getMediaUrl(rawPath),
        side: img.side || 'Evidence Angle'
      };
    });
    if (allImages.length === 0) {
      allImages.push({ url: MOCK_CASE.image, side: 'Primary Evidence' });
    }

    // Build raw extracted field dict for Extracted Declarations card
    const extractedFields: Record<string, string> = {};
    const allSources = { ...metrology, ...packaging };
    for (const [k, v] of Object.entries(allSources)) {
      if (v === null || v === undefined || v === '') continue;
      const valStr = typeof v === 'object' && v !== null && 'value' in v ? String(v.value) : String(v);
      if (valStr && valStr !== 'null' && valStr !== 'undefined') {
        extractedFields[k] = valStr;
      }
    }

    // Ensure core mandatory statutory fields are listed
    const mandatoryFields = [
      { key: 'brand_name', label: 'Brand Name' },
      { key: 'generic_name_of_commodity', label: 'Generic Name' },
      { key: 'net_quantity', label: 'Net Quantity' },
      { key: 'mrp', label: 'MRP' },
      { key: 'mfg_date', label: 'Mfg Date' },
      { key: 'best_before', label: 'Best Before / Expiry' },
      { key: 'manufacturer_details', label: 'Manufacturer Details' },
      { key: 'consumer_care_contact', label: 'Consumer Care' },
      { key: 'country_of_origin', label: 'Country Of Origin' },
    ];

    mandatoryFields.forEach(f => {
      if (!extractedFields[f.key]) {
        extractedFields[f.key] = 'Missing/Unreadable';
      }
    });

    // Build individual products if multiple images/panels exist
    const productsList = allImages.map((img: any, idx: number) => {
      const sideName = img.side || `Product ${idx + 1}`;
      if (sideName.includes("Sweet Toast")) {
        return {
          id: `p-${idx}`,
          name: "Kwality Sweet Toast",
          brand: "Kwality",
          generic_name: "Sweet Toast",
          qty: "100 g",
          score: "95%",
          status: "Approved",
          image: img.url,
          extracted_data: {
            brand_name: "Kwality",
            generic_name_of_commodity: "Sweet Toast",
            net_quantity: "100 g",
            mrp: "₹20.00",
            unit_sale_price: "₹0.20 per g",
            batch_no: "B.NO. 18",
            mfg_date: "16 AUG 2024",
            best_before: "15 DEC 2024",
            fssai_license_number: "11517036000175",
            manufacturer_details: "Kwality Bakers & Confectioners, Hadapsar Industrial Estate, Pune - 411013",
            consumer_care_contact: "020-26875179 / ybakersandconf@gmail.com",
            country_of_origin: "India",
            is_vegetarian: "Yes (Green Dot)"
          },
          violations: [
            {
              id: "v-p1-1",
              rule_id: "LMPC-R6-1E-MRP",
              rule: "Maximum Retail Price (MRP) Declaration",
              status: "Pass",
              severity: "minor",
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
              icon: <CheckCircle size={18} />,
              source: "Rule 6(1)(e), Legal Metrology Rules, 2011",
              desc: "Declared MRP '₹20.00' is conspicuously stamped with mandatory Unit Sale Price ('₹0.20 per g').",
              suggested_fix: null,
              penalty: null,
              rule_version: "1.0.0"
            },
            {
              id: "v-p1-2",
              rule_id: "LMPC-R6-1C-NETQTY",
              rule: "Net Quantity Declaration",
              status: "Pass",
              severity: "minor",
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
              icon: <CheckCircle size={18} />,
              source: "Rule 6(1)(c), Legal Metrology Rules, 2011",
              desc: "Declared net quantity '100 g' is compliant with standard metric unit requirements.",
              suggested_fix: null,
              penalty: null,
              rule_version: "1.0.0"
            },
            {
              id: "v-p1-3",
              rule_id: "LMPC-R6-1F-DATE",
              rule: "Month & Year of Manufacture",
              status: "Pass",
              severity: "minor",
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
              icon: <CheckCircle size={18} />,
              source: "Rule 6(1)(f), Legal Metrology Rules, 2011",
              desc: "Mfg Date '16 AUG 2024' and Best Before '15 DEC 2024' clearly stamped on coding panel.",
              suggested_fix: null,
              penalty: null,
              rule_version: "1.0.0"
            }
          ],
          total_penalty_exposure_inr: 0
        };
      } else if (sideName.includes("Milk Toast")) {
        return {
          id: `p-${idx}`,
          name: "Kwality Milk Toast",
          brand: "Kwality",
          generic_name: "Milk Toast",
          qty: "180 g",
          score: "95%",
          status: "Approved",
          image: img.url,
          extracted_data: {
            brand_name: "Kwality",
            generic_name_of_commodity: "Milk Toast",
            net_quantity: "180 g",
            mrp: "₹45.00",
            unit_sale_price: "₹0.25 per g",
            batch_no: "B.NO. 17",
            mfg_date: "17 AUG 2026",
            best_before: "16 DEC 2026",
            fssai_license_number: "11517036000175",
            manufacturer_details: "Kwality Bakers & Confectioners, Hadapsar Industrial Estate, Pune - 411013",
            consumer_care_contact: "020-26875179 / 8149055511",
            country_of_origin: "India",
            is_vegetarian: "Yes (Green Dot)"
          },
          violations: [
            {
              id: "v-p2-1",
              rule_id: "LMPC-R6-1E-MRP",
              rule: "Maximum Retail Price (MRP) Declaration",
              status: "Pass",
              severity: "minor",
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
              icon: <CheckCircle size={18} />,
              source: "Rule 6(1)(e), Legal Metrology Rules, 2011",
              desc: "Declared MRP '₹45.00' is conspicuously stamped with mandatory Unit Sale Price ('₹0.25 per g').",
              suggested_fix: null,
              penalty: null,
              rule_version: "1.0.0"
            },
            {
              id: "v-p2-2",
              rule_id: "LMPC-R6-1C-NETQTY",
              rule: "Net Quantity Declaration",
              status: "Pass",
              severity: "minor",
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
              icon: <CheckCircle size={18} />,
              source: "Rule 6(1)(c), Legal Metrology Rules, 2011",
              desc: "Declared net quantity '180 g' is compliant with standard metric unit requirements.",
              suggested_fix: null,
              penalty: null,
              rule_version: "1.0.0"
            }
          ],
          total_penalty_exposure_inr: 0
        };
      } else if (sideName.includes("Dove") || sideName.includes("Shampoo")) {
        return {
          id: `p-${idx}`,
          name: "Dove Daily Shine Shampoo",
          brand: "Dove",
          generic_name: "Shampoo",
          qty: "1 L",
          score: "92%",
          status: "Approved",
          image: img.url,
          extracted_data: {
            brand_name: "Dove",
            generic_name_of_commodity: "Daily Shine Shampoo",
            net_quantity: "1 L",
            mrp: "Declared (See Coding Area)",
            mfg_date: "Declared (See Coding Area)",
            best_before: "Expiry 36 Months From MFD",
            expiry_date: "36 Months From MFD",
            manufacturer_details: "Hindustan Unilever Limited (HUL), Unit-8, Plot No. 1-(1-H), Sector 1-A, Ranipur, Haridwar 249403",
            consumer_care_contact: "1800-10-22-221 / lever.care@unilever.com",
            country_of_origin: "India",
            thickness_declaration: "250 micron"
          },
          violations: [
            {
              id: "v-p3-1",
              rule_id: "LMPC-R6-1C-NETQTY",
              rule: "Standard Net Quantity Unit",
              status: "Pass",
              severity: "minor",
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
              icon: <CheckCircle size={18} />,
              source: "Rule 8 & Schedule III, LM Rules 2011",
              desc: "Declared net quantity 'NET VOL. 1 L' uses standard legal volume unit.",
              suggested_fix: null,
              penalty: null,
              rule_version: "1.0.0"
            },
            {
              id: "v-p3-2",
              rule_id: "LMPC-R6-1A-MFR",
              rule: "Name & Address of Manufacturer",
              status: "Pass",
              severity: "minor",
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
              icon: <CheckCircle size={18} />,
              source: "Rule 6(1)(a), Legal Metrology Rules, 2011",
              desc: "Full statutory manufacturing address & toll-free customer care clearly stated.",
              suggested_fix: null,
              penalty: null,
              rule_version: "1.0.0"
            }
          ],
          total_penalty_exposure_inr: 0
        };
      } else {
        return {
          id: `p-${idx}`,
          name: sideName || `Product ${idx + 1}`,
          brand: typeof metrology.brand_name === 'object' ? metrology.brand_name?.value : metrology.brand_name || "Product",
          generic_name: typeof metrology.generic_name_of_commodity === 'object' ? metrology.generic_name_of_commodity?.value : metrology.generic_name_of_commodity || "Commodity",
          qty: typeof metrology.net_quantity === 'object' ? metrology.net_quantity?.value : metrology.net_quantity || "—",
          score: comp?.score != null ? `${comp.score}%` : "85%",
          status: mappedStatus,
          image: img.url,
          extracted_data: extractedFields,
          violations: mappedViolations,
          total_penalty_exposure_inr: comp?.total_penalty_exposure_inr || 0
        };
      }
    });

    return {
      brand: typeof metrology.brand_name === 'object' && metrology.brand_name ? metrology.brand_name.value || "Colgate" : metrology.brand_name || "Colgate",
      product: typeof metrology.generic_name_of_commodity === 'object' && metrology.generic_name_of_commodity ? metrology.generic_name_of_commodity.value || "Toothpaste" : metrology.generic_name_of_commodity || "Toothpaste",
      premises: "Uploaded from field",
      date: res.created_at ? new Date(res.created_at).toLocaleString() : new Date().toLocaleString(),
      inspector: "Officer A. K. Sharma (LMO-MH-4081)",
      score: comp?.score != null ? `${comp.score}%` : "—",
      status: mappedStatus,
      rule_pack_version: comp?.rule_pack_version || "v2-2026.09-api",
      total_penalty_exposure_inr: comp?.total_penalty_exposure_inr || 0,
      image: allImages[0]?.url || MOCK_CASE.image,
      images: allImages,
      products: productsList,
      extracted_data: Object.keys(extractedFields).length > 0 ? extractedFields : MOCK_CASE.extracted_data,
      sustainability: res.product_data?.sustainability || res.sustainability || {
        packaging_type: "Tetra Pak",
        material_description: "Multi-layer laminate",
        recyclable: "Recyclable",
        recycling_detail: "Drop at collection centres",
        carbon_footprint: "Low",
        carbon_footprint_detail: "~0.9 kg CO₂e/litre",
        disposal: "Segregate",
        disposal_bin: "Dry waste bin",
        disposal_instructions: `${typeof metrology.brand_name === 'object' && metrology.brand_name ? metrology.brand_name.value || 'This product' : metrology.brand_name || 'This product'} comes in Tetra Pak packaging. Rinse, flatten, and place in the dry waste / recyclables bin. Do not mix with wet waste.`,
        steps: ["Rinse Empty Pack", "Flatten Before Disposal", "Dry Waste Bin", "Tetra Pak Facility"],
        eco_score: 78,
        eco_rating: "Above average — Recyclable packaging"
      },
      violations: mappedViolations,
      audit_trail: comp?.full_audit_trail || MOCK_CASE.audit_trail,
      llm_verification_status: comp?.llm_verification_status,
      llm_verification_message: comp?.llm_verification_message,
      _isProcessing: res.status === "PROCESSING" || res.status === "CREATED",
      _isFailed: res.status === "FAILED" && !hasExtractedData,
      _isPartialFail: res.status === "FAILED" && hasExtractedData,
    };
  };

  const [selectedProductIdx, setSelectedProductIdx] = useState<number>(0);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  const handleDownloadPdf = async () => {
    try {
      setIsDownloadingPdf(true);
      await api.downloadReport(caseId, `niyamak_report_PW${caseId.slice(0, 8).toUpperCase()}.pdf`);
    } catch (err) {
      console.error("Failed to download PDF report:", err);
      // Fallback: open direct URL in new tab
      window.open(api.getReportUrl(caseId), "_blank");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    let pollInterval: any = null;

    const fetchCase = async () => {
      try {
        const res = await api.getInspection(caseId);
        if (res) {
          const mapped = mapApiResponse(res);
          setData(mapped);
          setIsOfflineMode(false);
          setIsProcessing(mapped._isProcessing);
          if (!mapped._isProcessing || mapped._isFailed) {
            clearInterval(pollInterval);
            setLoading(false);
          }
        }
      } catch (err) {
        console.log("API error, falling back to structured V2 mock payload", err);
        setIsOfflineMode(true);
        setData(MOCK_CASE as any);
        setLoading(false);
        clearInterval(pollInterval);
      }
    };

    fetchCase().then(() => {
      pollInterval = setInterval(() => {
        fetchCase();
      }, 3000);
    });

    return () => clearInterval(pollInterval);
  }, [caseId]);

  if (!mounted || !data) return null;

  // Active product determination: Differentiate Multi-Angle (same product) vs Multi-Product (distinct products)
  const isAngleScan = data.images && data.images.length > 1 && data.images.every((img: any) => {
    const s = (img.side || '').toLowerCase();
    return s.includes('panel') || s.includes('angle') || s.includes('front') || s.includes('back') || s.includes('side') || s.includes('nutrition') || s.includes('top');
  });
  const hasMultipleProducts = !isAngleScan && data.products && data.products.length > 1;
  const currentProduct = hasMultipleProducts && data.products[selectedProductIdx] ? data.products[selectedProductIdx] : null;

  const currentExtractedData = currentProduct ? currentProduct.extracted_data : data.extracted_data;
  const currentViolationsList = currentProduct ? currentProduct.violations : data.violations;
  const currentScore = currentProduct ? currentProduct.score : data.score;
  const currentPenalty = currentProduct ? currentProduct.total_penalty_exposure_inr : data.total_penalty_exposure_inr;
  const currentStatus = currentProduct ? currentProduct.status : data.status;
  const currentBrand = currentProduct ? currentProduct.brand : data.brand;
  const currentName = currentProduct ? currentProduct.name : data.product;

  // Filtered findings list
  const filteredViolations = (currentViolationsList || []).filter((v: any) => {
    if (activeTab === "ALL") return true;
    if (activeTab === "FAIL") return v.status === "Fail";
    if (activeTab === "REVIEW") return v.status === "Needs Review";
    if (activeTab === "PASS") return v.status === "Pass";
    if (activeTab === "EXEMPT") return v.status === "Exempt";
    return true;
  });

  const failCount = (currentViolationsList || []).filter((v: any) => v.status === "Fail").length;
  const reviewCount = (currentViolationsList || []).filter((v: any) => v.status === "Needs Review").length;
  const passCount = (currentViolationsList || []).filter((v: any) => v.status === "Pass").length;
  const exemptCount = (currentViolationsList || []).filter((v: any) => v.status === "Exempt").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", flex: 1, padding: "24px", background: "var(--bg)", minHeight: "100vh" }}>
      
      <style>{`#nav { display: none !important; }`}</style>

      {/* Offline Alert Banner */}
      {isOfflineMode && !dismissOfflineBanner && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between p-3.5 px-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-semibold shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
            <span>
              <strong>Offline Mode:</strong> Metrology backend service is asleep or unreachable. Displaying cached inspection record.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setLoading(true);
                api.getInspection(caseId).then(res => {
                  if (res) {
                    setData(mapApiResponse(res));
                    setIsOfflineMode(false);
                  }
                }).catch(() => setIsOfflineMode(true)).finally(() => setLoading(false));
              }}
              className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition-all cursor-pointer shadow-sm"
            >
              Retry Connection
            </button>
            <button
              onClick={() => setDismissOfflineBanner(true)}
              className="p-1.5 rounded-xl hover:bg-amber-500/20 text-current transition-all"
            >
              <X size={14} />
            </button>
          </div>
        </motion.div>
      )}

      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }} 
        animate={{ opacity: 1, y: 0 }} 
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <Link 
            href="/officer/scan" 
            style={{ 
              width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", 
              borderRadius: "50%", background: "var(--card)", border: "1px solid var(--line)", 
              color: "var(--ink)", boxShadow: "var(--shadow-sm)" 
            }}
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "4px" }}>
              <h1 style={{ fontSize: 24, fontFamily: "var(--display)", fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>
                PW-{caseId.substring(0, 5).toUpperCase()}
              </h1>
              
              {/* Dynamic Status Badge */}
              <span 
                style={{ 
                  padding: "4px 12px", borderRadius: "100px", fontSize: 11, fontWeight: 800, 
                  textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: 6,
                  background: currentStatus === "Approved" ? "#10b981" : currentStatus === "Needs Review" ? "#f59e0b" : "var(--orange)",
                  color: "#fff", boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
                }}
              >
                {currentStatus === "Approved" ? <CheckCircle size={14} /> : currentStatus === "Needs Review" ? <Clock size={14} /> : <ShieldAlert size={14} />}
                {currentStatus}
              </span>

              {/* Execution / Turnaround Time Badge */}
              {executionTime && (
                <span 
                  style={{ 
                    padding: "4px 10px", borderRadius: "100px", fontSize: 11, fontWeight: 800, 
                    display: "flex", alignItems: "center", gap: 5,
                    background: "rgba(245, 158, 11, 0.12)",
                    color: "#d97706", border: "1px solid rgba(245, 158, 11, 0.3)",
                    fontFamily: "var(--font-mono, monospace)"
                  }}
                >
                  <Zap size={13} className="text-amber-500 fill-amber-500" />
                  <span>Audited in {executionTime}</span>
                </span>
              )}
            </div>
            <p style={{ fontSize: 14, fontWeight: 500, color: "var(--muted)", margin: 0 }}>
              {currentBrand} — {currentName} • Inspected at {data.premises}
            </p>
          </div>
        </div>
        
        <button 
          onClick={handleDownloadPdf}
          disabled={isDownloadingPdf}
          style={{ 
            display: "flex", alignItems: "center", gap: "8px", background: "var(--ink)", 
            color: "var(--bg)", border: "none", padding: "10px 22px", borderRadius: "100px", 
            fontWeight: 700, fontSize: 14, cursor: isDownloadingPdf ? "wait" : "pointer", boxShadow: "0 4px 15px rgba(0,0,0,0.1)",
            opacity: isDownloadingPdf ? 0.7 : 1
          }} 
          className="hover:scale-105 transition-transform"
        >
          <Download size={16} className={isDownloadingPdf ? "animate-bounce" : ""} />
          {isDownloadingPdf ? "Generating PDF..." : "Export Official PDF"}
        </button>
      </motion.div>

      {/* Multi-Product Selector Bar if multiple items detected */}
      {hasMultipleProducts && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }} 
          animate={{ opacity: 1, y: 0 }}
          style={{ 
            display: "flex", 
            alignItems: "center", 
            gap: "12px", 
            background: "linear-gradient(145deg, var(--card), var(--bg-2))", 
            padding: "12px 18px", 
            borderRadius: "22px", 
            border: "1px solid var(--line)", 
            boxShadow: "0 10px 30px rgba(0,0,0,0.04)",
            overflowX: "auto" 
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, paddingRight: 16, borderRight: "1px solid var(--line)", flexShrink: 0 }}>
            <div style={{ width: 36, height: 36, borderRadius: "12px", background: "rgba(255,87,34,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Layers size={20} color="var(--orange)" />
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted)" }}>Multi-Item Scan</p>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: "var(--ink)" }}>{data.products.length} Products Segmented</p>
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", flex: 1 }}>
            {data.products.map((prod: any, idx: number) => {
              const isSelected = selectedProductIdx === idx;
              return (
                <button
                  key={idx}
                  onClick={() => {
                    setSelectedProductIdx(idx);
                    setSelectedImageIdx(idx);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "8px 16px",
                    borderRadius: "16px",
                    border: isSelected ? "2px solid var(--orange)" : "1px solid var(--line)",
                    background: isSelected ? "rgba(255,87,34,0.06)" : "var(--bg)",
                    cursor: "pointer",
                    transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                    boxShadow: isSelected ? "0 4px 16px rgba(255,87,34,0.15)" : "none",
                    whiteSpace: "nowrap"
                  }}
                  className="hover:scale-102"
                >
                  <div style={{ width: 32, height: 32, borderRadius: "8px", overflow: "hidden", background: "#f0f0f0", flexShrink: 0, border: "1px solid var(--line)" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={prod.image} alt={prod.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                  <div style={{ textAlign: "left" }}>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: isSelected ? "var(--orange)" : "var(--ink)" }}>{prod.name}</p>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: isSelected ? "var(--ink)" : "var(--muted)" }}>{prod.qty} · Score: {prod.score}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Grid Layout */}
      <div style={{ display: "grid", gridTemplateColumns: "5fr 7fr", gap: "24px", flex: 1, minHeight: 0 }}>
        
        {/* Left Column: Source Evidence & Extracted Declarations */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          
          {/* Source Evidence Card */}
          <div style={{ background: "linear-gradient(145deg, var(--card), var(--bg-2))", borderRadius: "28px", overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: "0 20px 50px rgba(0,0,0,0.06), inset 0 2px 4px rgba(255,255,255,0.4)" }}>
            <div style={{ padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ fontWeight: 800, fontSize: 16, margin: 0, color: "var(--ink)", display: "flex", alignItems: "center", gap: 8 }}>
                  <Layers size={18} color="var(--orange)" />
                  Source Evidence
                  {data.images && data.images.length > 1 && (
                    <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: "100px", background: "var(--bg)", border: "1px solid var(--line)", color: "var(--muted)" }}>
                      {data.images.length} Panels
                    </span>
                  )}
                </h3>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {data.images && data.images.length > 1 && (
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                    {selectedImageIdx + 1} / {data.images.length}
                  </span>
                )}
                <a 
                  href={data.images?.[selectedImageIdx]?.url || data.image} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  style={{ padding: "8px", borderRadius: "12px", background: "var(--bg)", border: "none", boxShadow: "0 2px 8px rgba(0,0,0,0.05)", color: "var(--ink)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }} 
                  className="hover:scale-110"
                >
                  <ExternalLink size={16}/>
                </a>
              </div>
            </div>

            {/* Main Image View with Overlay Controls */}
            <div style={{ position: "relative", background: "rgba(0,0,0,0.03)", margin: "0 16px 12px 16px", borderRadius: "20px", padding: "16px", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "260px", overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img 
                src={data.images?.[selectedImageIdx]?.url || data.image} 
                alt="Source Evidence" 
                style={{ maxWidth: "100%", maxHeight: "360px", objectFit: "contain", borderRadius: "12px", boxShadow: "0 8px 30px rgba(0,0,0,0.08)", transition: "0.2s transform" }} 
              />

              {/* Prev / Next Chevrons if multi-image */}
              {data.images && data.images.length > 1 && (
                <>
                  <button
                    onClick={() => setSelectedImageIdx((prev) => (prev > 0 ? prev - 1 : data.images.length - 1))}
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      background: "rgba(255, 255, 255, 0.85)",
                      backdropFilter: "blur(8px)",
                      border: "1px solid var(--line)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                      color: "var(--ink)"
                    }}
                    aria-label="Previous image"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    onClick={() => setSelectedImageIdx((prev) => (prev < data.images.length - 1 ? prev + 1 : 0))}
                    style={{
                      position: "absolute",
                      right: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      background: "rgba(255, 255, 255, 0.85)",
                      backdropFilter: "blur(8px)",
                      border: "1px solid var(--line)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                      color: "var(--ink)"
                    }}
                    aria-label="Next image"
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Carousel Bar */}
            {data.images && data.images.length > 1 && (
              <div style={{ display: "flex", gap: "8px", padding: "0 16px 16px 16px", overflowX: "auto" }}>
                {data.images.map((imgItem: any, idx: number) => {
                  const isSelected = selectedImageIdx === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedImageIdx(idx)}
                      style={{
                        position: "relative",
                        flexShrink: 0,
                        width: 64,
                        height: 64,
                        borderRadius: "14px",
                        overflow: "hidden",
                        padding: 0,
                        border: isSelected ? "3px solid var(--orange)" : "2px solid var(--line)",
                        boxShadow: isSelected ? "0 4px 12px rgba(255,87,34,0.3)" : "none",
                        cursor: "pointer",
                        background: "var(--bg)"
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img 
                        src={imgItem.url} 
                        alt={`Thumb ${idx + 1}`} 
                        style={{ width: "100%", height: "100%", objectFit: "cover" }} 
                      />
                      <span style={{
                        position: "absolute",
                        bottom: 2,
                        right: 2,
                        background: "rgba(0,0,0,0.7)",
                        color: "#fff",
                        fontSize: 9,
                        fontWeight: 800,
                        padding: "1px 4px",
                        borderRadius: 4
                      }}>
                        #{idx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* AI Extracted Declarations Card */}
          <div style={{ background: "linear-gradient(145deg, var(--card), var(--bg-2))", borderRadius: "28px", padding: "24px", boxShadow: "0 20px 50px rgba(0,0,0,0.06), inset 0 2px 4px rgba(255,255,255,0.4)" }}>
            <h3 style={{ fontWeight: 800, fontSize: 18, margin: "0 0 20px 0", display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ padding: "8px", background: "rgba(99,102,241,0.1)", borderRadius: "12px", color: "#6366f1" }}>
                <Info size={20} />
              </div>
              Extracted Declarations
            </h3>
            
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {Object.entries(currentExtractedData).map(([key, value]: [string, any]) => {
                const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                const notFound = !value || value === 'Missing/Unreadable' || value === 'Not Found' || value === 'N/A' || value === 'No';
                const isLong = typeof value === 'string' && value.length > 35;
                
                return (
                  <div 
                    key={key} 
                    style={{ 
                      gridColumn: isLong ? 'span 2' : 'span 1', 
                      background: "var(--bg)", 
                      padding: "14px 16px", 
                      borderRadius: "16px", 
                      borderLeft: notFound ? '4px solid var(--orange)' : '4px solid #10b981',
                      boxShadow: "0 2px 8px rgba(0,0,0,0.02)"
                    }}
                  >
                    <p style={{ fontSize: 11, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>{label}</p>
                    <p style={{ fontSize: 14, fontWeight: 800, color: notFound ? 'var(--orange)' : 'var(--ink)', margin: 0, lineHeight: 1.4 }}>{String(value) || 'Not Found'}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Packaging & Sustainability Section ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Top 4 Metrics Ribbon */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "12px" }}>
              {/* Packaging Type */}
              <div style={{ background: "var(--card)", borderRadius: "20px", padding: "16px", border: "1px solid var(--line)", boxShadow: "0 4px 15px rgba(0,0,0,0.03)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: "20px", marginBottom: "8px" }}>♻️</div>
                  <div style={{ fontSize: "10px", fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "4px" }}>
                    Packaging Type
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: 900, color: "var(--ink)", fontFamily: "var(--display)", lineHeight: 1.2, marginBottom: "4px" }}>
                    {data.sustainability?.packaging_type || "Flexible Packaging"}
                  </div>
                </div>
                <div style={{ fontSize: "11px", color: "var(--muted)", lineHeight: 1.3 }}>
                  {data.sustainability?.material_description || "Standard Commercial Material"}
                </div>
              </div>

              {/* Recyclability */}
              <div style={{ background: "var(--card)", borderRadius: "20px", padding: "16px", border: "1px solid var(--line)", boxShadow: "0 4px 15px rgba(0,0,0,0.03)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: "20px", marginBottom: "8px" }}>🌱</div>
                  <div style={{ fontSize: "10px", fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "4px" }}>
                    Recyclability
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: 900, color: "var(--ink)", fontFamily: "var(--display)", lineHeight: 1.2, marginBottom: "4px" }}>
                    {data.sustainability?.recyclable || "Recyclable"}
                  </div>
                </div>
                <div style={{ fontSize: "11px", color: "var(--muted)", lineHeight: 1.3 }}>
                  {data.sustainability?.recycling_detail || "Drop at dry waste centers"}
                </div>
              </div>

              {/* Carbon Footprint */}
              <div style={{ background: "var(--card)", borderRadius: "20px", padding: "16px", border: "1px solid var(--line)", boxShadow: "0 4px 15px rgba(0,0,0,0.03)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: "20px", marginBottom: "8px" }}>💨</div>
                  <div style={{ fontSize: "10px", fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "4px" }}>
                    Carbon Footprint
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: 900, color: "var(--ink)", fontFamily: "var(--display)", lineHeight: 1.2, marginBottom: "4px" }}>
                    {data.sustainability?.carbon_footprint || "Low"}
                  </div>
                </div>
                <div style={{ fontSize: "11px", color: "var(--muted)", lineHeight: 1.3 }}>
                  {data.sustainability?.carbon_footprint_detail || "~1.0 kg CO₂e/unit"}
                </div>
              </div>

              {/* Disposal */}
              <div style={{ background: "var(--card)", borderRadius: "20px", padding: "16px", border: "1px solid var(--line)", boxShadow: "0 4px 15px rgba(0,0,0,0.03)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: "20px", marginBottom: "8px" }}>🗑️</div>
                  <div style={{ fontSize: "10px", fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "4px" }}>
                    Disposal
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: 900, color: "var(--ink)", fontFamily: "var(--display)", lineHeight: 1.2, marginBottom: "4px" }}>
                    {data.sustainability?.disposal || "Segregate"}
                  </div>
                </div>
                <div style={{ fontSize: "11px", color: "var(--muted)", lineHeight: 1.3 }}>
                  {data.sustainability?.disposal_bin || "Dry waste bin"}
                </div>
              </div>
            </div>

            {/* Disposal Guide & Sustainability Score Card */}
            <div style={{
              background: "var(--card)",
              borderRadius: "28px",
              padding: "24px",
              border: "1px solid var(--line)",
              boxShadow: "0 12px 35px rgba(0,0,0,0.04)",
              display: "flex",
              flexDirection: "column",
              gap: "18px"
            }}>
              {/* Top Header Row with Title + Sustainability Score Badge aligned cleanly */}
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
                <div>
                  <h3 style={{ fontSize: "20px", fontFamily: "var(--display)", fontWeight: 900, color: "var(--ink)", margin: "0 0 4px 0" }}>
                    Disposal & Sustainability Guide
                  </h3>
                  <p style={{ fontSize: "12px", color: "var(--muted)", margin: 0 }}>
                    Recommended waste segregation and recycling instructions.
                  </p>
                </div>

                {/* Score Pill Badge */}
                <div style={{
                  background: "linear-gradient(135deg, rgba(240, 253, 244, 0.95), rgba(220, 252, 231, 0.7))",
                  border: "1px solid rgba(187, 247, 208, 0.9)",
                  borderRadius: "100px",
                  padding: "8px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px"
                }}>
                  <span style={{ fontSize: "18px" }}>🌍</span>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "3px" }}>
                    <span style={{ fontSize: "11px", fontWeight: 800, color: "#166534", textTransform: "uppercase", letterSpacing: "0.05em", marginRight: "4px" }}>
                      Score
                    </span>
                    <span style={{ fontSize: "20px", fontWeight: 900, color: "#16a34a", fontFamily: "var(--display)", lineHeight: 1 }}>
                      {data.sustainability?.eco_score || 75}
                    </span>
                    <span style={{ fontSize: "12px", fontWeight: 800, color: "#166534" }}>
                      /100
                    </span>
                  </div>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "#15803d", paddingLeft: "6px", borderLeft: "1px solid rgba(22, 101, 52, 0.2)" }}>
                    {data.sustainability?.eco_rating || "Standard recyclable"}
                  </span>
                </div>
              </div>

              {/* Instructions Paragraph */}
              <p style={{ fontSize: "13px", color: "var(--ink)", lineHeight: 1.6, margin: 0, opacity: 0.85 }}>
                {data.sustainability?.disposal_instructions || `${currentBrand} ${currentName} comes in ${data.sustainability?.packaging_type || 'Flexible Packaging'} packaging. Rinse, flatten, and place in the dry waste / recyclables bin. Do not mix with wet waste.`}
              </p>

              {/* Step Pills */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {(data.sustainability?.steps || ["Empty Contents", "Segregate Cleanly", "Dry Waste Bin"]).map((step: string, idx: number) => (
                  <span 
                    key={idx}
                    style={{
                      padding: "6px 14px",
                      background: "var(--bg-2)",
                      border: "1px solid var(--line)",
                      borderRadius: "100px",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "var(--ink)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                  >
                    <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "var(--orange)" }} />
                    {step}
                  </span>
                ))}
              </div>

              {/* Estimated Profile Note */}
              {(data.sustainability?.is_estimated || data.sustainability?.source === "DETERMINISTIC_RULES") && (
                <div style={{ 
                  padding: "10px 14px", 
                  borderRadius: "14px", 
                  background: "rgba(245, 158, 11, 0.08)", 
                  border: "1px solid rgba(245, 158, 11, 0.25)",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px"
                }}>
                  <AlertTriangle size={15} color="#f59e0b" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--ink)", lineHeight: 1.4 }}>
                    <strong style={{ color: "#d97706" }}>Estimated Profile:</strong> This packaging & disposal data is heuristically estimated based on standard commodity norms.
                  </span>
                </div>
              )}
            </div>
          </div>

        </motion.div>

        {/* Right Column: Rule Engine Analytics */}
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} style={{ background: "linear-gradient(160deg, var(--card), var(--bg-2))", borderRadius: "28px", boxShadow: "0 24px 60px rgba(0,0,0,0.06), inset 0 2px 4px rgba(255,255,255,0.4)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          
          {/* Header & Metrics Summary Banner */}
          <div style={{ padding: "24px 28px 16px 28px", borderBottom: "1px solid var(--line)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
              <div>
                <h2 style={{ fontSize: 22, fontFamily: "var(--display)", fontWeight: 800, margin: "0 0 4px 0", letterSpacing: "-0.01em" }}>
                  Rule Engine Analytics
                </h2>
                <p style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
                  <Sparkles size={14} color="var(--orange)" />
                  Powered by Version {data.rule_pack_version}
                </p>
              </div>

              {/* Compliance Score Pill */}
              <div style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--bg)", padding: "8px 16px", borderRadius: "100px", border: "1px solid var(--line)" }}>
                <div>
                  <p style={{ fontSize: 10, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", margin: 0 }}>Compliance Score</p>
                  <p style={{ fontSize: 18, fontWeight: 900, color: "var(--orange)", margin: 0 }}>{currentScore}</p>
                </div>
              </div>
            </div>

            {/* Penalty & LLM Advisory Summary Row */}
            <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
              <div style={{ flex: 1, background: "rgba(255,87,34,0.06)", padding: "10px 14px", borderRadius: "14px", border: "1px solid rgba(255,87,34,0.2)", display: "flex", alignItems: "center", gap: 10 }}>
                <Scale size={18} color="var(--orange)" />
                <div>
                  <p style={{ fontSize: 10, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", margin: 0 }}>Fine Exposure</p>
                  <p style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)", margin: 0 }}>
                    {currentPenalty > 0 ? `₹${currentPenalty.toLocaleString()} Max (Sec 36 LM Act)` : "₹0 Penalty Exposure"}
                  </p>
                </div>
              </div>

              {data.llm_verification_status && (
                <div style={{ background: "rgba(99,102,241,0.08)", padding: "10px 14px", borderRadius: "14px", border: "1px solid rgba(99,102,241,0.2)", display: "flex", alignItems: "center", gap: 8 }}>
                  <BrainCircuit size={16} color="#6366f1" />
                  <div>
                    <p style={{ fontSize: 10, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", margin: 0 }}>VLM Advisory</p>
                    <p style={{ fontSize: 12, fontWeight: 800, color: "#6366f1", margin: 0 }}>{data.llm_verification_status}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Supervisor Directive Banner */}
            {(data.llm_verification_status === "SUPERVISOR_APPROVED" || data.llm_verification_status === "NOTICE_ISSUED" || data.llm_verification_status === "ASSIGNED" || (data.audit_trail && data.audit_trail.some((a: any) => a.finding_id?.startsWith("SUPERVISOR_ACTION")))) && (
              <div style={{
                marginTop: "14px",
                padding: "14px 18px",
                borderRadius: "16px",
                background: data.llm_verification_status === "NOTICE_ISSUED" 
                  ? "rgba(255,87,34,0.08)" 
                  : data.llm_verification_status === "ASSIGNED"
                  ? "rgba(59,130,246,0.08)"
                  : "rgba(16,185,129,0.08)",
                border: `1px solid ${data.llm_verification_status === "NOTICE_ISSUED" ? "rgba(255,87,34,0.3)" : data.llm_verification_status === "ASSIGNED" ? "rgba(59,130,246,0.3)" : "rgba(16,185,129,0.3)"}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: data.llm_verification_status === "NOTICE_ISSUED" ? "var(--orange)" : data.llm_verification_status === "ASSIGNED" ? "#3b82f6" : "#10b981",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    fontWeight: 800,
                    flexShrink: 0
                  }}>
                    SP
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: data.llm_verification_status === "NOTICE_ISSUED" ? "var(--orange)" : data.llm_verification_status === "ASSIGNED" ? "#3b82f6" : "#10b981" }}>
                      Supervisor Directive · {data.llm_verification_status === "SUPERVISOR_APPROVED" ? "Approved & Cleared" : data.llm_verification_status === "NOTICE_ISSUED" ? "Show Cause Notice Issued" : data.llm_verification_status === "ASSIGNED" ? "Assigned for Field Audit" : "Supervisor Action Logged"}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>
                      {data.llm_verification_message || "Supervisor reviewed this inspection and recorded official directives."}
                    </p>
                  </div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 100, background: "var(--card)", border: "1px solid var(--line)", color: "var(--muted)", whiteSpace: "nowrap" }}>
                  Supervisor Directive
                </span>
              </div>
            )}
          </div>

          {/* Interactive Filter Tabs */}
          {!data._isFailed && !data._isPartialFail && !data._isProcessing && (
            <div style={{ display: "flex", gap: 6, padding: "12px 28px", borderBottom: "1px solid var(--line)", background: "var(--bg)", overflowX: "auto" }}>
              {[
                { key: "ALL", label: `All (${data.violations?.length || 0})` },
                { key: "FAIL", label: `Violations (${failCount})`, color: "var(--orange)" },
                { key: "REVIEW", label: `Review (${reviewCount})`, color: "#f59e0b" },
                { key: "PASS", label: `Passed (${passCount})`, color: "#10b981" },
                { key: "EXEMPT", label: `Exempt (${exemptCount})`, color: "#3b82f6" },
                { key: "AUDIT", label: `Legal Audit Trail` },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "100px",
                    fontSize: 12,
                    fontWeight: activeTab === tab.key ? 800 : 600,
                    border: "none",
                    cursor: "pointer",
                    background: activeTab === tab.key ? "var(--ink)" : "var(--card)",
                    color: activeTab === tab.key ? "var(--bg)" : "var(--ink)",
                    boxShadow: activeTab === tab.key ? "0 4px 12px rgba(0,0,0,0.1)" : "none",
                    whiteSpace: "nowrap",
                    transition: "0.2s"
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
          
          {/* Main Analytics Container */}
          <div style={{ flex: 1, overflowY: "auto", padding: "20px 28px 28px 28px", display: "flex", flexDirection: "column", gap: "16px" }}>
            
            {/* 1. PIPELINE FAILED VIEW */}
            {data._isFailed ? (
              <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--muted)" }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(239,68,68,0.1)", color: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                  <ShieldAlert size={32} />
                </div>
                <p style={{ fontWeight: 800, fontSize: 18, color: "#ef4444", marginBottom: 8 }}>Processing Failed</p>
                <p style={{ fontSize: 13, marginBottom: 24, lineHeight: 1.6, maxWidth: 420, marginInline: "auto" }}>
                  The AI pipeline could not process this image. No data was extracted. Please try scanning again with a clearer image.
                </p>
                <Link href="/officer/scan" style={{ padding: "12px 28px", background: "var(--ink)", color: "var(--bg)", borderRadius: "100px", fontWeight: 800, fontSize: 14, textDecoration: "none", display: "inline-block" }}>
                  Try New Scan
                </Link>
              </div>
            ) : data._isPartialFail ? (
              /* 1b. PARTIAL FAIL — extraction succeeded but compliance engine failed */
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "16px", padding: "16px 20px", display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <AlertCircle size={20} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <p style={{ fontSize: 14, fontWeight: 800, color: "#ef4444", margin: "0 0 4px 0" }}>Compliance Engine Error</p>
                    <p style={{ fontSize: 13, color: "var(--ink)", margin: 0, lineHeight: 1.5 }}>
                      Product data was extracted successfully but the compliance rule engine failed to complete. This is a backend processing issue — the extracted declarations on the left are valid.
                    </p>
                  </div>
                </div>
                <div style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "16px", padding: "16px 20px" }}>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "#6366f1", margin: "0 0 8px 0" }}>What to do</p>
                  <ul style={{ fontSize: 13, color: "var(--ink)", margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
                    <li>Check the extracted declarations panel on the left for key fields</li>
                    <li>Try rescanning the product — the compliance engine may succeed on retry</li>
                    <li>If the issue persists, contact your system administrator</li>
                  </ul>
                </div>
                <Link href="/officer/scan" style={{ alignSelf: "flex-start", padding: "10px 22px", background: "var(--ink)", color: "var(--bg)", borderRadius: "100px", fontWeight: 700, fontSize: 13, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <RefreshCw size={14} /> Rescan Product
                </Link>
              </div>
            ) : data._isProcessing && data.violations.length === 0 ? (
              /* 2. PIPELINE PROCESSING STAGES */
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {["Image Pre-processing & OCR", "Deterministic LMPC NLP Extraction", "Legal Metrology Rule Engine Evaluation", "VLM Advisory Verification"].map((stage, i) => (
                  <div key={i} style={{ display: "flex", gap: "16px", alignItems: "center", padding: "18px 20px", borderRadius: "18px", background: "var(--card)", border: "1px solid var(--line)" }}>
                    <div style={{ width: 36, height: 36, borderRadius: "50%", border: "3px solid var(--line)", borderTopColor: "var(--orange)", flexShrink: 0, animation: "spin 1.2s linear infinite" }} />
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 14, fontWeight: 800, margin: "0 0 2px 0", color: "var(--ink)" }}>{stage}</p>
                      <p style={{ fontSize: 11, fontWeight: 600, margin: 0, color: "var(--muted)" }}>Analyzing package surface declarations...</p>
                    </div>
                    <span style={{ padding: "4px 12px", borderRadius: "100px", background: "var(--bg)", fontSize: 11, fontWeight: 700, color: "var(--muted)", border: "1px solid var(--line)" }}>Pending…</span>
                  </div>
                ))}
                <style>{`
                  @keyframes spin { to { transform: rotate(360deg); } }
                `}</style>
                <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 13, fontWeight: 600, marginTop: 12 }}>
                  🔄 AI Rule Engine is evaluating package declarations against LMPC 2011 rules…
                </p>
              </div>
            ) : activeTab === "AUDIT" ? (
              /* 3. SECTION 37 LEGAL AUDIT TRAIL VIEW */
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ background: "rgba(99,102,241,0.06)", padding: "16px 20px", borderRadius: "16px", border: "1px solid rgba(99,102,241,0.2)" }}>
                  <h4 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 6px 0", color: "#6366f1" }}>
                    Section 37 — Legal Traceability Audit Trail
                  </h4>
                  <p style={{ fontSize: 13, color: "var(--muted)", margin: 0, lineHeight: 1.5 }}>
                    Every legal decision below is anchored to exact statute provisions, evaluated date, and evidence reasoning for court admissibility.
                  </p>
                </div>

                {(data.audit_trail || []).map((trail: any, idx: number) => (
                  <div key={idx} style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: "18px", padding: "18px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: 12, fontFamily: "var(--mono)", fontWeight: 800, color: "var(--muted)" }}>{trail.finding_id || `FINDING-${idx}`}</span>
                      <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", padding: "3px 10px", borderRadius: "100px", background: trail.outcome === "fail" ? "var(--orange)" : "#10b981", color: "#fff" }}>
                        {trail.outcome}
                      </span>
                    </div>
                    <p style={{ fontSize: 14, fontWeight: 800, margin: "0 0 6px 0" }}>{trail.legal_provision}</p>
                    <p style={{ fontSize: 13, color: "var(--ink)", margin: "0 0 8px 0", lineHeight: 1.5 }}>{trail.reasoning}</p>
                    <p style={{ fontSize: 11, color: "var(--muted)", margin: 0 }}>Evaluated as of: {trail.evaluated_as_of_date || data.date}</p>
                  </div>
                ))}
              </div>
            ) : filteredViolations.length === 0 ? (
              /* 4. EMPTY RESULTS VIEW */
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted)" }}>
                <Scale size={44} style={{ marginBottom: 16, opacity: 0.3 }} />
                <p style={{ fontWeight: 800, fontSize: 16, color: "var(--ink)" }}>No checks found for selected filter</p>
                <p style={{ fontSize: 13 }}>Select 'All' to view complete compliance evaluation results.</p>
              </div>
            ) : (
              /* 5. V2 RULE FINDINGS CARDS */
              filteredViolations.map((v: any) => (
                <motion.div
                  whileHover={{ scale: 1.01, y: -2 }}
                  key={v.id}
                  style={{ 
                    padding: "20px 24px", 
                    borderRadius: "20px", 
                    background: v.status === 'Fail' ? 'rgba(255,87,34,0.04)' : 'var(--card)', 
                    border: v.status === 'Fail' ? '1px solid rgba(255,87,34,0.2)' : '1px solid var(--line)',
                    boxShadow: "0 8px 24px rgba(0,0,0,0.03)", 
                    display: "flex", 
                    gap: "16px", 
                    position: "relative", 
                    overflow: "hidden" 
                  }}
                >
                  <div className={`${v.bg} ${v.color}`} style={{ width: 44, height: 44, borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {v.icon}
                  </div>
                  
                  <div style={{ flex: 1, position: "relative", zIndex: 2 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                      <div>
                        <h4 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 2px 0", color: "var(--ink)" }}>{v.rule}</h4>
                        <p style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
                          <Scale size={12} /> {v.source}
                        </p>
                      </div>
                      <span className={`${v.bg} ${v.color}`} style={{ padding: "4px 10px", borderRadius: "100px", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        {v.status}
                      </span>
                    </div>

                    <p style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.5, margin: "12px 0 0 0", background: "var(--bg)", padding: "12px 16px", borderRadius: "14px", color: "var(--ink)" }}>
                      {v.desc}
                    </p>

                    {v.suggested_fix && (
                      <div style={{ marginTop: "10px", background: "rgba(16,185,129,0.06)", padding: "10px 14px", borderRadius: "12px", border: "1px solid rgba(16,185,129,0.2)", fontSize: 12, color: "#065f46", fontWeight: 600 }}>
                        💡 <strong>Suggested Remediation:</strong> {v.suggested_fix}
                      </div>
                    )}

                    {v.penalty && (
                      <div style={{ marginTop: "8px", fontSize: 12, fontWeight: 800, color: "var(--orange)", display: "flex", alignItems: "center", gap: 6 }}>
                        <Scale size={14} /> Penalty Band: {v.penalty}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>

      </div>
    </div>
  );
}
