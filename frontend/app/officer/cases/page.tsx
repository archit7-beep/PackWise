"use client";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Filter, AlertTriangle, CheckCircle, Clock, MoreHorizontal, ChevronLeft, ChevronRight, Download, ScanLine, RefreshCw, ShieldOff } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";

function mapInspectionToCase(insp: any) {
  const metrology = insp.product_data?.metrology || {};
  const comp = insp.compliance_result;

  const brand = typeof metrology.brand_name === "object"
    ? metrology.brand_name?.value || "Unknown Brand"
    : metrology.brand_name || "Unknown Brand";

  const product = typeof metrology.generic_name_of_commodity === "object"
    ? metrology.generic_name_of_commodity?.value || "Unknown Product"
    : metrology.generic_name_of_commodity || "Unknown Product";

  let status = "Processing";
  let sColor = "text-[var(--muted)]";
  let bg = "bg-[var(--muted)]/10";
  let score: string | null = null;

  if (insp.status === "FAILED") {
    status = "Failed";
    sColor = "text-red-500";
    bg = "bg-red-500/10";
  } else if (insp.status === "COMPLETED") {
    const verdict = comp?.verdict;
    const llmStatus = comp?.llm_verification_status;
    score = comp?.score != null ? `${comp.score}%` : null;

    if (llmStatus === "SUPERVISOR_APPROVED") {
      status = "Supervisor Approved";
      sColor = "text-emerald-500";
      bg = "bg-emerald-500/10";
    } else if (llmStatus === "NOTICE_ISSUED") {
      status = "Notice Issued";
      sColor = "text-red-500";
      bg = "bg-red-500/10";
    } else if (llmStatus === "ASSIGNED") {
      status = "Assigned by Supervisor";
      sColor = "text-blue-500";
      bg = "bg-blue-500/10";
    } else if (verdict === "non_compliant" || verdict === "FAIL") {
      status = "Non Compliant";
      sColor = "text-red-500";
      bg = "bg-red-500/10";
    } else if (verdict === "needs_review" || verdict === "partial") {
      status = "Needs Review";
      sColor = "text-amber-500";
      bg = "bg-amber-500/10";
    } else if (verdict === "compliant" || verdict === "PASS") {
      status = "Compliant";
      sColor = "text-emerald-500";
      bg = "bg-emerald-500/10";
    } else {
      status = "Approved";
      sColor = "text-emerald-500";
      bg = "bg-emerald-500/10";
    }
  } else if (insp.status === "PROCESSING" || insp.status === "CREATED") {
    status = "Processing";
    sColor = "text-blue-500";
    bg = "bg-blue-500/10";
  }

  let turnaroundTime: string | null = null;
  if (insp.created_at && (comp?.evaluated_at || insp.updated_at)) {
    const start = new Date(insp.created_at).getTime();
    const end = new Date(comp?.evaluated_at || insp.updated_at).getTime();
    if (end >= start) {
      const diff = (end - start) / 1000;
      if (diff > 0 && diff < 300) {
        turnaroundTime = `${diff.toFixed(1)}s`;
      }
    }
  }

  const dateObj = new Date(insp.created_at);
  const dateString = dateObj.toLocaleString("en-IN", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
  });

  return {
    id: insp.id,
    shortId: `PW-${insp.id.substring(0, 5).toUpperCase()}`,
    brand,
    product,
    premises: "Field Upload",
    score,
    status,
    sColor,
    bg,
    timestamp: dateObj,
    dateString,
    turnaroundTime,
  };
}

export default function CasesList() {
  const [mounted, setMounted] = useState(false);
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const fetchCases = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getInspections();
      const mapped = res.map(mapInspectionToCase);
      // Sort newest first
      mapped.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      setCases(mapped);
    } catch (err: any) {
      const msg = err?.message || "Backend server is asleep or unreachable. Please verify the backend service is running.";
      setError(msg);
      console.error("Inspections fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadDemoData = () => {
    setError(null);
    setCases([
      {
        id: "demo-kwality-toast",
        shortId: "KW-9421",
        brand: "Kwality",
        product: "Premium Sweet Toast (100g)",
        premises: "Reliance Fresh, Pune",
        score: "94%",
        status: "Compliant",
        sColor: "text-emerald-500",
        bg: "bg-emerald-500/10",
        timestamp: new Date(),
        dateString: "Demo Record",
      },
      {
        id: "demo-dove-shampoo",
        shortId: "DV-8812",
        brand: "Dove",
        product: "Daily Shine Shampoo 1L",
        premises: "D-Mart Hypermarket, Mumbai",
        score: "92%",
        status: "Compliant",
        sColor: "text-emerald-500",
        bg: "bg-emerald-500/10",
        timestamp: new Date(Date.now() - 3600000),
        dateString: "Demo Record",
      },
      {
        id: "demo-haldirams-namkeen",
        shortId: "HD-7734",
        brand: "Haldiram's",
        product: "Aloo Bhujia 400g",
        premises: "Local Kirana Store, Thane",
        score: "68%",
        status: "Non Compliant",
        sColor: "text-red-500",
        bg: "bg-red-500/10",
        timestamp: new Date(Date.now() - 7200000),
        dateString: "Demo Record",
      }
    ]);
  };

  useEffect(() => {
    setMounted(true);
    fetchCases();
  }, []);

  if (!mounted) return null;

  // Filter
  const filteredData = cases.filter(item => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.brand.toLowerCase().includes(q) ||
      item.shortId.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      item.product.toLowerCase().includes(q) ||
      item.premises.toLowerCase().includes(q);
    const matchesFilter = statusFilter === "All Statuses" || item.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedData = filteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="flex flex-col h-full gap-6 pb-28 sm:pb-12">
      
      {/* 1. Header & Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-[family-name:var(--display)] font-extrabold text-[var(--ink)] tracking-tight mb-2">
            Inspection Database
          </h1>
          <p className="text-[var(--muted)] text-[15px]">
            {loading ? "Loading records..." : error ? "Connection paused / offline mode" : `${filteredData.length} total records found.`}
          </p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <button 
            onClick={fetchCases}
            className="flex items-center justify-center p-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-2)] transition-colors shadow-sm"
            title="Refresh Database"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          </button>
          <Link href="/officer/scan" className="flex flex-1 md:flex-none items-center justify-center gap-2 bg-[var(--orange)] text-white px-6 py-2.5 rounded-xl font-bold text-[14px] hover:scale-105 hover:shadow-[0_8px_20px_rgba(255,87,34,0.3)] transition-all">
            <ScanLine size={18} />
            New Inspection
          </Link>
        </div>
      </div>

      {/* 2. Filters & Search Bar */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search size={18} className="text-[var(--muted)]" />
          </div>
          <input 
            type="text" 
            placeholder="Search by Case ID, Brand, or Product..." 
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            className="w-full pl-11 pr-4 py-3 bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[14px] font-medium text-[var(--ink)] outline-none focus:border-[var(--orange)] focus:ring-4 focus:ring-[rgba(255,87,34,0.1)] transition-all shadow-sm"
          />
        </div>
        
        <div className="relative w-full md:w-64 shrink-0">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Filter size={18} className="text-[var(--muted)]" />
          </div>
          <select 
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            className="w-full pl-11 pr-4 py-3 bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[14px] font-bold text-[var(--ink)] outline-none focus:border-[var(--orange)] focus:ring-4 focus:ring-[rgba(255,87,34,0.1)] transition-all shadow-sm appearance-none cursor-pointer"
          >
            <option value="All Statuses">All Statuses</option>
            <option value="Compliant">Compliant</option>
            <option value="Approved">Approved</option>
            <option value="Non Compliant">Non Compliant</option>
            <option value="Needs Review">Needs Review</option>
            <option value="Processing">Processing</option>
            <option value="Failed">Failed</option>
          </select>
        </div>
      </div>

      {/* 3. Data Table & Mobile Cards */}
      <div className="bg-[var(--bg)] border border-[var(--line)] rounded-3xl overflow-hidden shadow-sm flex flex-col flex-1 min-h-[500px]">
        
        {/* Desktop Table Header */}
        <div className="hidden md:grid grid-cols-12 gap-4 p-4 border-b border-[var(--line)] bg-[var(--bg-2)] text-xs font-extrabold text-[var(--muted)] uppercase tracking-wider">
          <div className="col-span-2 pl-2">Case ID</div>
          <div className="col-span-3">Product</div>
          <div className="col-span-3">Premises</div>
          <div className="col-span-2">Compliance</div>
          <div className="col-span-2 text-right pr-2">Date / Time</div>
        </div>
        
        {/* Table Body */}
        <div className="flex flex-col flex-1 relative min-h-[380px]">
          
          {/* Loading state */}
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-[var(--muted)] bg-[var(--bg)]/80 backdrop-blur-sm z-10 p-6 text-center">
              <RefreshCw size={36} className="animate-spin mb-4 text-[var(--orange)] opacity-80" />
              <p className="text-[15px] font-bold text-[var(--ink)]">Connecting to PackWise API...</p>
              <p className="text-[12px] text-[var(--muted)] mt-1">Retrieving verified inspections</p>
            </div>
          )}

          {/* Prominent Error / Backend Asleep state */}
          {!loading && error && (
            <div className="flex flex-col items-center justify-center p-6 sm:p-12 text-center my-auto">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 mb-4 shadow-inner">
                <AlertTriangle size={28} />
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-bold mb-3">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                Backend Server Unreachable / Asleep
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--ink)] mb-2 max-w-md">
                Unable to reach PackWise Metrology API
              </h3>
              <p className="text-xs text-[var(--muted)] max-w-md mb-6 leading-relaxed">
                {error}
              </p>
              
              <div className="flex items-center gap-3 flex-wrap justify-center">
                <button 
                  onClick={fetchCases} 
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--orange)] text-white text-xs font-bold hover:opacity-90 shadow-md transition-all cursor-pointer"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                  Retry Connection
                </button>
                <button 
                  onClick={loadDemoData} 
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-xs font-bold hover:bg-[var(--bg-2)] transition-all cursor-pointer"
                >
                  Load Demo Inspections
                </button>
              </div>
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && filteredData.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-[var(--muted)] p-6 text-center">
              <Search size={44} className="mb-4 opacity-20" strokeWidth={1} />
              <p className="text-[15px] font-bold">
                {cases.length === 0 ? "No inspections yet. Start a new scan!" : "No records match your filters."}
              </p>
              {cases.length > 0 && (
                <button 
                  onClick={() => { setSearchQuery(""); setStatusFilter("All Statuses"); }}
                  className="mt-4 text-[13px] font-bold text-[var(--orange)] hover:underline"
                >
                  Clear all filters
                </button>
              )}
              {cases.length === 0 && (
                <Link href="/officer/scan" className="mt-4 text-[13px] font-bold text-[var(--orange)] hover:underline">
                  Start New Inspection →
                </Link>
              )}
            </div>
          )}

          <AnimatePresence mode="popLayout">
            {!loading && !error && paginatedData.map((caseItem, i) => (
              <Link key={caseItem.id} href={`/officer/cases/${caseItem.id}`} className="block">
                {/* Desktop Row */}
                <motion.div 
                  layout
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, delay: i * 0.03 }}
                  className="hidden md:grid grid-cols-12 gap-4 p-4 border-b border-[var(--line)] hover:bg-[var(--bg-2)] hover:shadow-[inset_4px_0_0_var(--orange)] transition-all items-center cursor-pointer group"
                >
                  <div className="col-span-2 pl-2">
                    <span className="font-mono text-[13px] font-bold text-[var(--ink)] group-hover:text-[var(--orange)] transition-colors">{caseItem.shortId}</span>
                  </div>
                  
                  <div className="col-span-3">
                    <p className="font-extrabold text-[15px] text-[var(--ink)] group-hover:text-[var(--orange)] transition-colors truncate">{caseItem.brand}</p>
                    <p className="text-[13px] text-[var(--muted)] truncate pr-4">{caseItem.product}</p>
                  </div>
                  
                  <div className="col-span-3">
                    <span className="text-[14px] font-medium text-[var(--ink)] truncate block pr-4">{caseItem.premises}</span>
                  </div>

                  <div className="col-span-2 flex flex-col items-start gap-1.5">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider ${caseItem.bg} ${caseItem.sColor}`}>
                      {caseItem.status === "Compliant" || caseItem.status === "Approved" ? <CheckCircle size={12} strokeWidth={2.5} /> : null}
                      {caseItem.status === "Needs Review" ? <Clock size={12} strokeWidth={2.5} /> : null}
                      {caseItem.status === "Non Compliant" || caseItem.status === "Failed" ? <AlertTriangle size={12} strokeWidth={2.5} /> : null}
                      {caseItem.status}
                    </span>
                    {caseItem.score && (
                      <div className="w-28 h-1.5 bg-[var(--line)] rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: caseItem.score }}
                          transition={{ duration: 0.8, delay: 0.2 }}
                          className={`h-full rounded-full ${caseItem.sColor.replace("text-", "bg-")}`} 
                        />
                      </div>
                    )}
                  </div>
                  
                  <div className="col-span-2 text-right pr-2 flex justify-end items-center gap-4">
                    <div className="flex flex-col items-end">
                      <span className="text-[13px] font-medium text-[var(--muted)]">{caseItem.dateString}</span>
                      {caseItem.turnaroundTime && (
                        <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400">
                          ⚡ {caseItem.turnaroundTime}
                        </span>
                      )}
                    </div>
                    <MoreHorizontal size={16} className="text-[var(--line)] group-hover:text-[var(--ink)] transition-colors" />
                  </div>
                </motion.div>

                {/* Mobile Card */}
                <motion.div
                  layout
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, delay: i * 0.03 }}
                  className="flex md:hidden flex-col gap-2.5 p-4 border-b border-[var(--line)] hover:bg-[var(--bg-2)] transition-colors cursor-pointer"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-xs font-bold text-[var(--ink)]">{caseItem.shortId}</span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${caseItem.bg} ${caseItem.sColor}`}>
                      {caseItem.status}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-extrabold text-sm text-[var(--ink)] leading-snug">{caseItem.brand}</h4>
                    <p className="text-xs text-[var(--muted)] line-clamp-1">{caseItem.product}</p>
                  </div>

                  <div className="flex justify-between items-center text-[11px] text-[var(--muted)] pt-1 border-t border-[var(--line)]/50">
                    <span className="truncate max-w-[180px]">{caseItem.premises}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {caseItem.score && (
                        <span className={`font-bold ${caseItem.sColor}`}>{caseItem.score}</span>
                      )}
                      <span>{caseItem.dateString}</span>
                    </div>
                  </div>
                </motion.div>
              </Link>
            ))}
          </AnimatePresence>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-[var(--line)] bg-[var(--bg-2)] flex flex-col sm:flex-row justify-between items-center gap-3">
            <span className="text-xs sm:text-[13px] font-semibold text-[var(--muted)] text-center sm:text-left">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredData.length)} of {filteredData.length} records
            </span>
            <div className="flex gap-1 sm:gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[var(--card)] transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => (
                  <button 
                    key={i}
                    onClick={() => setCurrentPage(i + 1)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-xs sm:text-[13px] font-bold transition-colors ${currentPage === i + 1 ? "bg-[var(--orange)] text-white" : "bg-transparent text-[var(--muted)] hover:bg-[var(--line)] hover:text-[var(--ink)]"}`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[var(--card)] transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
      
    </div>
  );
}
