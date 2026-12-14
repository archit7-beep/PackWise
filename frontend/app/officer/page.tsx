"use client";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  AlertTriangle, ShieldAlert, Crosshair, 
  Activity, MapPin, Search, ChevronRight, 
  CheckCircle, Zap, Target, FileText, BarChart2, ExternalLink, RefreshCw
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, getMediaUrl } from "@/lib/api";

export default function CommandOperationsCenter() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [activeTask, setActiveTask] = useState(0);
  const [escalations, setEscalations] = useState<any[]>([]);
  const [liveFeed, setLiveFeed] = useState<any[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [totalInspectionsCount, setTotalInspectionsCount] = useState(0);
  const [anomaliesCount, setAnomaliesCount] = useState(0);

  const fetchLiveOperations = async () => {
    try {
      setIsRefreshing(true);
      const res = await api.getInspections();
      if (res && res.length > 0) {
        setTotalInspectionsCount(res.length);
        
        // Map all inspections to live feed
        const feed = res.map((r, idx) => {
          const bName = (r.product_data as any)?.metrology?.brand_name;
          const gName = (r.product_data as any)?.metrology?.generic_name_of_commodity;
          const bVal = (bName && typeof bName === 'object' && 'value' in bName) ? bName.value : (bName || 'FMCG Commodity');
          const gVal = (gName && typeof gName === 'object' && 'value' in gName) ? gName.value : (gName || 'Packaged Product');
          const isFail = r.compliance_result?.status === "FAIL" || (r.compliance_result?.violations && r.compliance_result.violations.length > 0);
          
          return {
            id: r.id,
            displayId: r.id.slice(0, 8).toUpperCase(),
            store: `${bVal} • ${gVal}`,
            time: r.created_at ? new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now",
            status: isFail ? "flagged" : "cleared",
            type: isFail ? "flag" : "scan",
            rule: r.compliance_result?.violations?.[0]?.rule_name || "Compliant (Pass)"
          };
        });
        setLiveFeed(feed);

        // Filter and map escalations / flagged items
        const flagged = res.filter(r => 
          r.compliance_result?.status === "FAIL" || 
          r.compliance_result?.status === "NEEDS_REVIEW" ||
          (r.compliance_result?.violations && r.compliance_result.violations.length > 0)
        );

        const targetList = flagged.length > 0 ? flagged : res;
        setAnomaliesCount(flagged.length);

        const mappedEscalations = targetList.map((f, idx) => {
          const bName = (f.product_data as any)?.metrology?.brand_name;
          const gName = (f.product_data as any)?.metrology?.generic_name_of_commodity;
          const bVal = (bName && typeof bName === 'object' && 'value' in bName) ? bName.value : (bName || 'Packaging Unit');
          const gVal = (gName && typeof gName === 'object' && 'value' in gName) ? gName.value : (gName || 'Commodity Package');
          const violation = f.compliance_result?.violations?.[0];
          const detVal = (violation as any)?.detected_value;
          const detStr = (detVal && typeof detVal === 'object' && 'value' in detVal) ? detVal.value : (detVal ? String(detVal) : '');
          const isFail = f.compliance_result?.status === "FAIL" || !!violation;
          const imgPath = f.images?.[0]?.storage_path || (f as any)?.image_url;

          return {
            fullId: f.id,
            id: f.id.slice(0, 8).toUpperCase(),
            brand: bVal,
            product: gVal,
            store: "Mobile Field Unit (Sector 4)",
            rule: violation?.rule_name || (isFail ? "Legal Metrology Non-Compliance" : "Rule 6(1) Verified"),
            confidence: f.product_data?.confidence_score ? Math.round(f.product_data.confidence_score * 100) : 96,
            severity: isFail ? "Critical" : "Compliant",
            ocrRead: detStr || (isFail ? "Discrepancy Detected" : "Valid Statutory Text"),
            requirement: violation?.message || "Mandatory Legal Metrology Declarations verified per PCR 2011.",
            history: isFail ? "Flagged in field scan" : "Verified clean audit",
            imageSim: imgPath ? `url(${getMediaUrl(imgPath)}) center/cover` : "linear-gradient(145deg, #1f1f1e, #141413)"
          };
        });

        setEscalations(mappedEscalations);
      }
    } catch (err) {
      console.log("Live operations feed sync note:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    fetchLiveOperations();

    // Auto-polling every 3 seconds for real-time live synchronization with mobile scans
    const interval = setInterval(fetchLiveOperations, 3000);
    return () => clearInterval(interval);
  }, []);

  if (!mounted) return null;

  const task = escalations[activeTask] || escalations[0] || {
    fullId: "demo",
    id: "CMD-LIVE",
    brand: "Field Upload",
    product: "Waiting for mobile uplink...",
    store: "Live Scanner Active",
    rule: "Awaiting incoming scan",
    confidence: 100,
    severity: "Compliant",
    ocrRead: "Scanner ready",
    requirement: "Scan packages on mobile app or upload image to populate live dossier.",
    history: "System active",
    imageSim: "linear-gradient(145deg, #1f1f1e, #141413)"
  };

  return (
    <div className="flex flex-col gap-6" style={{ minHeight: 0 }}>
           {/* Top HUD Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[var(--ink)] shadow-[0_0_20px_rgba(20,20,19,0.2)] relative shrink-0">
            <motion.div 
              animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }} 
              transition={{ repeat: Infinity, duration: 2 }}
              className="absolute inset-0 rounded-full border border-[var(--ink)]"
            />
            <Crosshair size={20} className="text-[var(--bg)]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-[family-name:var(--display)] font-black text-[var(--ink)] tracking-tighter uppercase leading-none">
              Command Node
            </h1>
            <p className="text-[var(--muted)] text-[11px] sm:text-xs font-bold tracking-widest uppercase mt-1 flex items-center gap-2">
              <Activity size={12} className="text-emerald-500 animate-pulse" /> Sector 4 Live Uplink
            </p>
          </div>
        </div>
        
        <div className="flex gap-3 sm:gap-4 items-center self-stretch sm:self-auto justify-between sm:justify-end bg-[var(--card)] sm:bg-transparent p-2 sm:p-0 rounded-2xl border sm:border-0 border-[var(--line)]">
          <button
            onClick={() => fetchLiveOperations()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--bg)] sm:bg-[var(--card)] border border-[var(--line)] hover:border-[var(--ink)] transition-colors cursor-pointer"
          >
            <RefreshCw size={12} className={isRefreshing ? "animate-spin text-[var(--orange)]" : ""} />
            <span>Sync</span>
          </button>
          <div className="w-px h-6 sm:h-8 bg-[var(--line)]"></div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] sm:text-[10px] font-bold text-[var(--muted)] uppercase tracking-widest">Total Scans</span>
            <span className="text-base sm:text-xl font-black text-[var(--ink)]">{totalInspectionsCount || escalations.length}</span>
          </div>
          <div className="w-px h-6 sm:h-8 bg-[var(--line)]"></div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] sm:text-[10px] font-bold text-red-500 uppercase tracking-widest">Flagged</span>
            <span className="text-base sm:text-xl font-black text-red-500">{anomaliesCount}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        
        {/* CENTER CONSOLE: High-Density Evidence Workspace */}
        <div className="flex-1 lg:flex-[2] flex flex-col gap-4 relative">
          
          <div className="flex-1 bg-[var(--card)] rounded-[2rem] border border-[var(--line)] shadow-xl overflow-hidden flex flex-col">
            
            {/* Console Header */}
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--line)] flex flex-wrap justify-between items-center gap-2 bg-[var(--bg)]">
               <div className="flex items-center gap-2 sm:gap-3">
                 <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-widest ${task.severity === 'Critical' ? 'bg-red-500/10 text-red-500 border border-red-500/20' : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'}`}>
                   <Zap size={13} /> {task.severity}
                 </span>
                 <span className="font-mono text-xs sm:text-sm font-bold text-[var(--muted)]">{task.id}</span>
               </div>
               <div className="flex items-center gap-2 sm:gap-3">
                  <Link 
                    href={`/officer/cases/${task.fullId}`}
                    className="flex items-center gap-1 text-xs font-bold text-[var(--orange)] hover:underline"
                  >
                    <span>Full Dossier</span>
                    <ExternalLink size={12} />
                  </Link>
                  <span className="text-[9px] sm:text-[10px] font-bold text-[var(--muted)] uppercase tracking-widest ml-1">AI Certainty</span>
                  <span className="text-base sm:text-lg font-black text-[var(--orange)]">{task.confidence}%</span>
               </div>
            </div>

            {/* Main Evidence Layout: Responsive Split Pane */}
            <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
               
               {/* Left: Simulated AI Vision Canvas */}
               <div className="w-full md:w-1/2 p-4 sm:p-6 border-b md:border-b-0 md:border-r border-[var(--line)] flex flex-col">
                  <div className="flex justify-between items-center mb-3">
                     <h3 className="text-xs font-black text-[var(--ink)] uppercase tracking-widest">Visual Evidence</h3>
                     <span className="text-xs font-bold text-[var(--muted)] flex items-center gap-1"><Target size={12}/> High-Res Panel</span>
                  </div>
                  
                  {/* The Image Canvas */}
                  <div className="flex-1 rounded-2xl relative overflow-hidden flex items-center justify-center border border-[var(--line)] min-h-[220px] sm:min-h-[260px]" style={{ background: task.imageSim }}>
                     {/* Scanning Line Animation */}
                     <motion.div 
                       animate={{ top: ['0%', '100%', '0%'] }} 
                       transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                       className="absolute left-0 w-full h-[1px] bg-[var(--orange)] shadow-[0_0_15px_var(--orange)] opacity-50 z-10"
                     />
                     
                     {task.severity === 'Critical' && (
                       <motion.div 
                          initial={{ opacity: 0, scale: 1.1 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.5 }}
                          className="absolute w-36 h-20 border-2 border-red-500 bg-red-500/10 rounded-lg flex items-start justify-end p-1 z-20"
                       >
                          <span className="bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">STATUTORY ALERT</span>
                       </motion.div>
                     )}
                     
                     <p className="text-[var(--muted)] font-mono text-xs opacity-40 z-0">EVIDENCE_CANVAS_SYNC</p>
                  </div>
               </div>

               {/* Right: Data & Reasoning Panel */}
               <div className="w-full md:w-1/2 p-4 sm:p-6 flex flex-col bg-[var(--bg)] overflow-y-auto">
                  <div className="mb-6">
                    <h2 className="text-2xl font-[family-name:var(--display)] font-black text-[var(--ink)] tracking-tight leading-none mb-1">
                      {task.brand}
                    </h2>
                    <p className="text-sm font-bold text-[var(--muted)]">{task.product}</p>
                    <p className="text-xs font-semibold text-[var(--muted)] flex items-center gap-1 mt-2"><MapPin size={12}/> {task.store}</p>
                  </div>

                  {/* AI Reasoning Block */}
                  <div className="flex-1 space-y-4">
                     <div className={`p-4 rounded-xl border relative overflow-hidden ${task.severity === 'Critical' ? 'bg-[var(--card)] border-red-500/30' : 'bg-[var(--card)] border-emerald-500/30'}`}>
                        <div className={`absolute left-0 top-0 h-full w-1 ${task.severity === 'Critical' ? 'bg-red-500' : 'bg-emerald-500'}`}></div>
                        <h4 className={`text-[10px] font-black uppercase tracking-widest mb-1 flex items-center gap-1 ${task.severity === 'Critical' ? 'text-red-500' : 'text-emerald-600'}`}>
                          <ShieldAlert size={12}/> {task.severity === 'Critical' ? 'Non-Compliance Detected' : 'Compliance Verified'}
                        </h4>
                        <p className="text-sm font-bold text-[var(--ink)]">{task.rule}</p>
                     </div>

                     <div className="grid grid-cols-2 gap-3">
                       <div className="bg-[var(--card)] p-3 rounded-xl border border-[var(--line)]">
                         <h4 className="text-[10px] font-black text-[var(--muted)] uppercase tracking-widest mb-1 flex items-center gap-1"><FileText size={12}/> AI Extraction</h4>
                         <p className="text-xs font-bold text-[var(--ink)] font-mono bg-[var(--bg)] p-1.5 rounded mt-1 overflow-hidden text-ellipsis">{task.ocrRead}</p>
                       </div>
                       <div className="bg-[var(--card)] p-3 rounded-xl border border-[var(--line)]">
                         <h4 className="text-[10px] font-black text-[var(--muted)] uppercase tracking-widest mb-1 flex items-center gap-1"><BarChart2 size={12}/> Audit Status</h4>
                         <p className="text-xs font-bold text-[var(--orange)] mt-1">{task.history}</p>
                       </div>
                     </div>

                     <div className="bg-[var(--card)] p-4 rounded-xl border border-[var(--line)]">
                        <h4 className="text-[10px] font-black text-[var(--muted)] uppercase tracking-widest mb-1">Legal Statutory Rule</h4>
                        <p className="text-xs font-semibold text-[var(--ink)] leading-relaxed">{task.requirement}</p>
                     </div>
                  </div>
               </div>

            </div>

            {/* Footer Action Bar */}
            <div className="p-4 border-t border-[var(--line)] bg-[var(--bg)] flex gap-4">
              <button 
                onClick={() => router.push(`/officer/cases/${task.fullId}`)}
                className="flex-1 py-4 bg-[var(--ink)] text-[var(--bg)] rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-[var(--orange)] transition-all flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(20,20,19,0.2)] hover:shadow-[0_10px_30px_rgba(255,87,34,0.3)] cursor-pointer"
              >
                <CheckCircle size={18} /> Review Case & Issue Section 37 Notice →
              </button>
            </div>
          </div>

          {/* Carousel Controls */}
          {escalations.length > 0 && (
            <div className="flex justify-between items-center px-4">
              <span className="text-sm font-bold text-[var(--muted)]">Queue: {activeTask + 1} of {escalations.length}</span>
              <div className="flex gap-2">
                 <button 
                   onClick={() => setActiveTask(prev => Math.max(0, prev - 1))}
                   className={`w-10 h-10 rounded-full flex items-center justify-center border border-[var(--line)] transition-colors ${activeTask === 0 ? 'opacity-50 cursor-not-allowed' : 'bg-[var(--card)] hover:bg-[var(--ink)] hover:text-[var(--bg)] cursor-pointer'}`}
                 >
                   <ChevronRight size={16} className="rotate-180" />
                 </button>
                 <button 
                   onClick={() => setActiveTask(prev => Math.min(escalations.length - 1, prev + 1))}
                   className={`w-10 h-10 rounded-full flex items-center justify-center border border-[var(--line)] transition-colors ${activeTask === escalations.length - 1 ? 'opacity-50 cursor-not-allowed' : 'bg-[var(--card)] hover:bg-[var(--ink)] hover:text-[var(--bg)] cursor-pointer'}`}
                 >
                   <ChevronRight size={16} />
                 </button>
              </div>
            </div>
          )}

        </div>

        {/* RIGHT PANEL: Live Ticker & Matrix */}
        <div className="flex-1 flex flex-col gap-6">
          
          {/* Active Operations Matrix */}
          <div className="bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--line)] shadow-sm">
            <h3 className="text-xs font-black text-[var(--muted)] uppercase tracking-widest mb-4 flex items-center gap-2">
              <MapPin size={14} /> Sector Operations Matrix
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[var(--bg)] p-4 rounded-2xl border border-[var(--line)]">
                <span className="block text-[10px] font-bold text-[var(--muted)] uppercase tracking-widest mb-1">Total Evidence</span>
                <span className="text-2xl font-black text-[var(--ink)]">{totalInspectionsCount}</span>
              </div>
              <div className="bg-red-500/5 p-4 rounded-2xl border border-red-500/20">
                <span className="block text-[10px] font-bold text-red-500 uppercase tracking-widest mb-1">Violations</span>
                <span className="text-2xl font-black text-red-500">{anomaliesCount}</span>
              </div>
            </div>
          </div>

          {/* Live Global Feed */}
          <div className="flex-1 bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--line)] shadow-sm flex flex-col overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-8 bg-gradient-to-b from-[var(--card)] to-transparent z-10 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-full h-8 bg-gradient-to-t from-[var(--card)] to-transparent z-10 pointer-events-none" />
            
            <h3 className="text-xs font-black text-[var(--muted)] uppercase tracking-widest mb-4 flex items-center gap-2 z-20 relative">
              <Activity size={14} className="text-[var(--orange)] animate-pulse" /> Live Mobile Uplink Feed
            </h3>

            <div className="flex-1 overflow-y-auto space-y-3 pr-2 relative z-0 max-h-[380px]">
              {liveFeed.length === 0 ? (
                <p className="text-xs text-[var(--muted)] text-center py-8">Waiting for mobile field scans...</p>
              ) : (
                liveFeed.map((feed, idx) => (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={`${feed.id}-${idx}`} 
                    onClick={() => router.push(`/officer/cases/${feed.id}`)}
                    className="flex items-start gap-4 p-3 rounded-xl hover:bg-[var(--bg)] transition-colors border border-transparent hover:border-[var(--line)] cursor-pointer"
                  >
                    <div className="mt-1">
                      {feed.status === 'cleared' ? (
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                      ) : (
                        <div className="w-2.5 h-2.5 rounded-full bg-[var(--orange)] shadow-[0_0_8px_rgba(255,87,34,0.8)] animate-pulse" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-[13px] font-bold text-[var(--ink)] leading-tight">{feed.store}</p>
                      <p className="text-[11px] font-semibold text-[var(--muted)] mt-1 flex justify-between">
                        <span className="uppercase">{feed.type === 'scan' ? 'Pass' : `Flag: ${feed.rule}`}</span>
                        <span>{feed.time}</span>
                      </p>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
