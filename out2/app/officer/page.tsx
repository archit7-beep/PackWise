"use client";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  AlertTriangle, ShieldAlert, Crosshair, 
  Activity, MapPin, Search, ChevronRight, 
  CheckCircle, Zap, Target, FileText, BarChart2
} from "lucide-react";
import { api } from "@/lib/api";

// --- ADVANCED MOCK DATA ---
const LIVE_FEED = [
  { id: 1, type: "scan", store: "Reliance Smart, Andheri", time: "Just now", status: "cleared" },
  { id: 2, type: "flag", store: "Local Kirana, Powai", time: "2m ago", status: "flagged", rule: "Missing Date" },
  { id: 3, type: "scan", store: "D-Mart, Thane", time: "5m ago", status: "cleared" },
  { id: 4, type: "scan", store: "Nature's Basket, Bandra", time: "12m ago", status: "cleared" },
  { id: 5, type: "flag", store: "Croma, Juhu", time: "15m ago", status: "critical", rule: "No MRP" },
];

const ESCALATIONS = [
  { 
    id: "ESC-894", 
    brand: "Britannia", 
    product: "Good Day Cashew 200g", 
    store: "D-Mart, Thane",
    rule: "Missing Date of Mfg",
    confidence: 99,
    severity: "Critical",
    ocrRead: "NO_DATE_DETECTED",
    requirement: "Clear Month/Year of Manufacture required per LM Rules 2011, Sec 6(1)(d)",
    history: "3 prior warnings in last 6 months",
    imageSim: "linear-gradient(145deg, #1f1f1e, #141413)"
  },
  { 
    id: "ESC-895", 
    brand: "Parle", 
    product: "Parle-G Gold 1kg", 
    store: "Local Kirana, Powai",
    rule: "Net Qty Font Size",
    confidence: 85,
    severity: "High",
    ocrRead: "Detected height: 2.1mm",
    requirement: "For 1kg package, min font height is 4mm per LM Rules 2011, Schedule II",
    history: "First time offense for this batch",
    imageSim: "linear-gradient(145deg, #2a2220, #141413)"
  },
];

export default function CommandOperationsCenter() {
  const [mounted, setMounted] = useState(false);
  const [activeTask, setActiveTask] = useState(0);
  const [escalations, setEscalations] = useState<any[]>(ESCALATIONS);

  useEffect(() => {
    setMounted(true);
    api.getInspections().then(res => {
      const flagged = res.filter(r => r.compliance_result?.status === "FAIL" || r.compliance_result?.status === "NEEDS_REVIEW");
        setEscalations(flagged.map(f => {
          const bName = (f.product_data as any)?.metrology?.brand_name;
          const gName = (f.product_data as any)?.metrology?.generic_name_of_commodity;
          const bVal = (bName && typeof bName === 'object' && 'value' in bName) ? bName.value : (bName || '');
          const gVal = (gName && typeof gName === 'object' && 'value' in gName) ? gName.value : (gName || '');
          const detVal = (f.compliance_result as any)?.violations?.[0]?.detected_value;
          const detStr = (detVal && typeof detVal === 'object' && 'value' in detVal) ? detVal.value : (detVal ? String(detVal) : '');

          return {
            id: f.id.slice(0, 8).toUpperCase(),
            brand: bVal || "Unknown Brand",
            product: gVal || "Unknown Product",
            store: "Field Upload",
            rule: f.compliance_result?.violations?.[0]?.rule_name || "Multiple Violations",
            confidence: f.product_data?.confidence_score ? Math.round(f.product_data.confidence_score * 100) : 95,
            severity: f.compliance_result?.status === "FAIL" ? "Critical" : "High",
            ocrRead: detStr || "Unreadable",
            requirement: f.compliance_result?.violations?.[0]?.message || "Manual review required",
            history: "Pending backend history",
            imageSim: f.images?.[0]?.storage_path ? `url(${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000') + f.images[0].storage_path}) center/cover` : "linear-gradient(145deg, #1f1f1e, #141413)"
          };
        }));
    }).catch(err => console.log("Falling back to mock escalations", err));
  }, []);

  if (!mounted) return null;

  const task = escalations[activeTask] || ESCALATIONS[0];

  return (
    <div className="flex flex-col gap-6" style={{ minHeight: 0 }}>
      
      {/* Top HUD Bar */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-[var(--ink)] shadow-[0_0_20px_rgba(20,20,19,0.2)] relative">
            <motion.div 
              animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }} 
              transition={{ repeat: Infinity, duration: 2 }}
              className="absolute inset-0 rounded-full border border-[var(--ink)]"
            />
            <Crosshair size={24} className="text-[var(--bg)]" />
          </div>
          <div>
            <h1 className="text-2xl font-[family-name:var(--display)] font-black text-[var(--ink)] tracking-tighter uppercase leading-none">
              Command Node
            </h1>
            <p className="text-[var(--muted)] text-xs font-bold tracking-widest uppercase mt-1 flex items-center gap-2">
              <Activity size={12} className="text-emerald-500" /> Sector 4 Active
            </p>
          </div>
        </div>
        
        <div className="flex gap-4">
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-widest">AI Confidence Avg</span>
            <span className="text-xl font-black text-[var(--orange)]">94.2%</span>
          </div>
          <div className="w-px h-10 bg-[var(--line)]"></div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-widest">Pending Actions</span>
            <span className="text-xl font-black text-[var(--ink)]">02</span>
          </div>
        </div>
      </div>

      <div className="flex gap-6" style={{ minHeight: "calc(100vh - 260px)" }}>
        
        {/* CENTER CONSOLE: High-Density Evidence Workspace */}
        <div className="flex-[2] flex flex-col gap-4 relative">
          
          <div className="flex-1 bg-[var(--card)] rounded-[2rem] border border-[var(--line)] shadow-xl overflow-hidden flex flex-col">
            
            {/* Console Header */}
            <div className="px-6 py-4 border-b border-[var(--line)] flex justify-between items-center bg-[var(--bg)]">
               <div className="flex items-center gap-3">
                 <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest ${task.severity === 'Critical' ? 'bg-red-500/10 text-red-500 border border-red-500/20' : 'bg-orange-500/10 text-[var(--orange)] border border-[var(--orange)]'}`}>
                   <Zap size={14} /> {task.severity}
                 </span>
                 <span className="font-mono text-sm font-bold text-[var(--muted)]">{task.id}</span>
               </div>
               <div className="text-right">
                  <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-widest mr-2">AI Certainty</span>
                  <span className="text-lg font-black text-[var(--orange)]">{task.confidence}%</span>
               </div>
            </div>

            {/* Main Evidence Layout: Split Pane */}
            <div className="flex flex-1 overflow-hidden">
               
               {/* Left: Simulated AI Vision Canvas */}
               <div className="w-1/2 p-6 border-r border-[var(--line)] flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                     <h3 className="text-xs font-black text-[var(--ink)] uppercase tracking-widest">Visual Evidence</h3>
                     <span className="text-xs font-bold text-[var(--muted)] flex items-center gap-1"><Target size={12}/> AI Bounding Box</span>
                  </div>
                  
                  {/* The Image Canvas */}
                  <div className="flex-1 rounded-2xl relative overflow-hidden flex items-center justify-center border border-[var(--line)]" style={{ background: task.imageSim }}>
                     {/* Scanning Line Animation */}
                     <motion.div 
                       animate={{ top: ['0%', '100%', '0%'] }} 
                       transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                       className="absolute left-0 w-full h-[1px] bg-[var(--orange)] shadow-[0_0_15px_var(--orange)] opacity-50 z-10"
                     />
                     
                     {/* Bounding Box simulating a detected error */}
                     <motion.div 
                        initial={{ opacity: 0, scale: 1.1 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.5 }}
                        className="absolute w-32 h-16 border-2 border-red-500 bg-red-500/10 rounded-lg flex items-start justify-end p-1 z-20"
                     >
                       <span className="bg-red-500 text-white text-[9px] font-bold px-1 rounded">ERROR ZONE</span>
                     </motion.div>
                     
                     <p className="text-[var(--muted)] font-mono text-xs opacity-30 z-0">RAW_IMAGE_FEED_OFFLINE</p>
                  </div>
               </div>

               {/* Right: Data & Reasoning Panel */}
               <div className="w-1/2 p-6 flex flex-col bg-[var(--bg)] overflow-y-auto">
                  <div className="mb-6">
                    <h2 className="text-2xl font-[family-name:var(--display)] font-black text-[var(--ink)] tracking-tight leading-none mb-1">
                      {task.brand}
                    </h2>
                    <p className="text-sm font-bold text-[var(--muted)]">{task.product}</p>
                    <p className="text-xs font-semibold text-[var(--muted)] flex items-center gap-1 mt-2"><MapPin size={12}/> {task.store}</p>
                  </div>

                  {/* AI Reasoning Block */}
                  <div className="flex-1 space-y-4">
                     <div className="bg-[var(--card)] p-4 rounded-xl border border-red-500/30 relative overflow-hidden">
                        <div className="absolute left-0 top-0 h-full w-1 bg-red-500"></div>
                        <h4 className="text-[10px] font-black text-red-500 uppercase tracking-widest mb-1 flex items-center gap-1"><ShieldAlert size={12}/> Failed Regulation</h4>
                        <p className="text-sm font-bold text-[var(--ink)]">{task.rule}</p>
                     </div>

                     <div className="grid grid-cols-2 gap-3">
                       <div className="bg-[var(--card)] p-3 rounded-xl border border-[var(--line)]">
                         <h4 className="text-[10px] font-black text-[var(--muted)] uppercase tracking-widest mb-1 flex items-center gap-1"><FileText size={12}/> AI Extraction</h4>
                         <p className="text-xs font-bold text-[var(--ink)] font-mono bg-[var(--bg)] p-1 rounded mt-1">{task.ocrRead}</p>
                       </div>
                       <div className="bg-[var(--card)] p-3 rounded-xl border border-[var(--line)]">
                         <h4 className="text-[10px] font-black text-[var(--muted)] uppercase tracking-widest mb-1 flex items-center gap-1"><BarChart2 size={12}/> Brand History</h4>
                         <p className="text-xs font-bold text-[var(--orange)] mt-1">{task.history}</p>
                       </div>
                     </div>

                     <div className="bg-[var(--card)] p-4 rounded-xl border border-[var(--line)]">
                        <h4 className="text-[10px] font-black text-[var(--muted)] uppercase tracking-widest mb-1">Legal Requirement</h4>
                        <p className="text-xs font-semibold text-[var(--ink)] leading-relaxed">{task.requirement}</p>
                     </div>
                  </div>
               </div>

            </div>

            {/* Footer Action Bar */}
            <div className="p-4 border-t border-[var(--line)] bg-[var(--bg)] flex gap-4">
              <button className="flex-1 py-4 bg-[var(--ink)] text-[var(--bg)] rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-[var(--orange)] transition-all flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(20,20,19,0.2)] hover:shadow-[0_10px_30px_rgba(255,87,34,0.3)]">
                <CheckCircle size={18} /> Valid (Notice)
              </button>
              <button className="flex-1 py-4 bg-[var(--card)] border-2 border-[var(--line)] text-[var(--ink)] rounded-2xl font-black text-sm uppercase tracking-widest hover:border-[var(--ink)] transition-all flex items-center justify-center gap-2">
                False Positive
              </button>
            </div>
          </div>

          {/* Carousel Controls */}
          <div className="flex justify-between items-center px-4">
            <span className="text-sm font-bold text-[var(--muted)]">Queue: {activeTask + 1} of {escalations.length}</span>
            <div className="flex gap-2">
               <button 
                 onClick={() => setActiveTask(prev => Math.max(0, prev - 1))}
                 className={`w-10 h-10 rounded-full flex items-center justify-center border border-[var(--line)] transition-colors ${activeTask === 0 ? 'opacity-50 cursor-not-allowed' : 'bg-[var(--card)] hover:bg-[var(--ink)] hover:text-[var(--bg)]'}`}
               >
                 <ChevronRight size={16} className="rotate-180" />
               </button>
               <button 
                 onClick={() => setActiveTask(prev => Math.min(escalations.length - 1, prev + 1))}
                 className={`w-10 h-10 rounded-full flex items-center justify-center border border-[var(--line)] transition-colors ${activeTask === escalations.length - 1 ? 'opacity-50 cursor-not-allowed' : 'bg-[var(--card)] hover:bg-[var(--ink)] hover:text-[var(--bg)]'}`}
               >
                 <ChevronRight size={16} />
               </button>
            </div>
          </div>

        </div>

        {/* RIGHT PANEL: Live Ticker & Matrix */}
        <div className="flex-1 flex flex-col gap-6">
          
          {/* Active Operations Matrix */}
          <div className="bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--line)] shadow-sm">
            <h3 className="text-xs font-black text-[var(--muted)] uppercase tracking-widest mb-6 flex items-center gap-2">
              <MapPin size={14} /> Sector Threat Matrix
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[var(--bg)] p-4 rounded-2xl border border-[var(--line)]">
                <span className="block text-[10px] font-bold text-[var(--muted)] uppercase tracking-widest mb-1">Field Units</span>
                <span className="text-2xl font-black text-[var(--ink)]">14</span>
              </div>
              <div className="bg-red-500/5 p-4 rounded-2xl border border-red-500/20">
                <span className="block text-[10px] font-bold text-red-500 uppercase tracking-widest mb-1">Anomalies</span>
                <span className="text-2xl font-black text-red-500">03</span>
              </div>
            </div>
          </div>

          {/* Live Global Feed */}
          <div className="flex-1 bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--line)] shadow-sm flex flex-col overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-8 bg-gradient-to-b from-[var(--card)] to-transparent z-10 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-full h-8 bg-gradient-to-t from-[var(--card)] to-transparent z-10 pointer-events-none" />
            
            <h3 className="text-xs font-black text-[var(--muted)] uppercase tracking-widest mb-4 flex items-center gap-2 z-20 relative">
              <Activity size={14} className="text-[var(--orange)] animate-pulse" /> Live Uplink Feed
            </h3>

            <div className="flex-1 overflow-y-auto space-y-4 pr-2 relative z-0">
              {LIVE_FEED.map((feed) => (
                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  key={feed.id} 
                  className="flex items-start gap-4 p-3 rounded-xl hover:bg-[var(--bg)] transition-colors border border-transparent hover:border-[var(--line)] cursor-pointer"
                >
                  <div className="mt-1">
                    {feed.status === 'cleared' ? (
                      <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-[var(--orange)] shadow-[0_0_8px_rgba(255,87,34,0.8)] animate-pulse" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-[13px] font-bold text-[var(--ink)] leading-tight">{feed.store}</p>
                    <p className="text-[11px] font-semibold text-[var(--muted)] mt-1 flex justify-between">
                      <span className="uppercase">{feed.type === 'scan' ? 'Scan Completed' : `Flag: ${feed.rule}`}</span>
                      <span>{feed.time}</span>
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
