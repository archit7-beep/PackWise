"use client";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Scale, BookOpen, Search, 
  ChevronDown, AlertTriangle, 
  FileText, Info, Shield
} from "lucide-react";
import RULES_DATA from "../../../data/legal_rules.json";

const CHAPTERS = ["All Rules", "Chapter II: Provisions Applicable to Packages Intended for Retail Sale", "Chapter I: Preliminary", "Chapter III: Wholesale", "Schedule II: Formatting"];

export default function RuleExplorer() {
  const [mounted, setMounted] = useState(false);
  const [activeRuleId, setActiveRuleId] = useState<string | null>(null);
  const [activeChapter, setActiveChapter] = useState("All Rules");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeVersion, setActiveVersion] = useState("2011");

  useEffect(() => {
    setMounted(true);
    // Auto-select the first rule of the new dataset on load
    if (RULES_DATA.length > 0) setActiveRuleId(RULES_DATA[0].id);
  }, []);
  
  if (!mounted) return null;

  const filteredRules = RULES_DATA.filter(rule => {
    const matchesChapter = activeChapter === "All Rules" || rule.chapter === activeChapter;
    const matchesSearch = rule.title.toLowerCase().includes(searchQuery.toLowerCase()) || rule.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesVersion = rule.version === activeVersion;
    return matchesChapter && matchesSearch && matchesVersion;
  });

  return (
    <div className="flex flex-col w-full h-full overflow-hidden px-4 lg:px-8" style={{ height: "calc(100vh - 150px)" }}>
      
      {/* Clean Minimal Header */}
      <div className="flex justify-between items-start mb-8 shrink-0">
        <div>
          <h1 className="text-4xl font-[family-name:var(--display)] font-extrabold text-[var(--ink)] tracking-tight mb-3 flex items-center gap-3">
            <Scale size={32} className="text-[var(--orange)] shrink-0" /> Regulatory Framework
          </h1>
          <p className="text-[var(--muted)] text-[15px] leading-relaxed max-w-3xl mt-2">
            Official Legal Metrology (Packaged Commodities) Rules. Encompassing all mandatory declarations and recent amendments.
          </p>
        </div>
        
        {/* Version Toggle */}
        <div className="flex items-center bg-[var(--card)] p-1 rounded-full border border-[var(--line)] shadow-sm">
          <button 
            onClick={() => { setActiveVersion("2011"); setActiveRuleId(null); }}
            className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${activeVersion === "2011" ? 'bg-[var(--ink)] text-[var(--bg)] shadow-md' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
          >
            2011 Framework
          </button>
          <button 
            onClick={() => { setActiveVersion("2026"); setActiveRuleId(null); }}
            className={`px-6 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-2 ${activeVersion === "2026" ? 'bg-[var(--orange)] text-white shadow-md' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
          >
            2026 Draft <Shield size={14} />
          </button>
        </div>
      </div>

      <div className="flex gap-8 flex-1 min-h-0 w-full">
        
        {/* Left Panel: Minimalist Navigation */}
        <div className="w-80 shrink-0 flex flex-col gap-4">
          <div className="flex items-center gap-3 bg-[var(--card)] px-4 py-3 rounded-2xl border border-[var(--line)] shadow-sm transition-colors focus-within:border-[var(--orange)] focus-within:ring-2 focus-within:ring-[var(--orange)]/20">
            <Search size={16} className="text-[var(--muted)] shrink-0" />
            <input 
              type="text" 
              placeholder="Search rules..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none text-sm font-semibold text-[var(--ink)] w-full placeholder:text-[var(--muted)]" 
            />
          </div>
          
          <div className="flex-1 overflow-y-auto pr-2 space-y-1 custom-scrollbar">
            <h3 className="text-[11px] font-black text-[var(--muted)] uppercase tracking-widest mb-5 px-4">Browse by Chapter</h3>
            {CHAPTERS.map(chapter => (
              <button 
                key={chapter}
                onClick={() => setActiveChapter(chapter)}
                className={`w-full text-left px-4 py-3.5 rounded-2xl text-[13px] font-bold transition-all flex items-start gap-3 group ${activeChapter === chapter ? 'bg-[var(--ink)] text-[var(--bg)] shadow-md' : 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--ink)]'}`}
              >
                <BookOpen size={16} className={`shrink-0 mt-0.5 ${activeChapter === chapter ? 'text-[var(--orange)]' : 'text-[var(--muted)] group-hover:text-[var(--ink)]'}`} /> 
                <span className="leading-snug">{chapter}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right Panel: Clean Accordion Rule List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-4 space-y-4 pb-12">
          <AnimatePresence>
            {filteredRules.map((rule) => {
              const isActive = activeRuleId === rule.id;
              
              return (
                <motion.div
                  layout
                  key={rule.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`bg-[var(--card)] border rounded-[2rem] overflow-hidden transition-all duration-300 ${isActive ? 'border-[var(--ink)] shadow-lg' : 'border-[var(--line)] shadow-sm hover:border-[var(--muted)]'}`}
                >
                  {/* Rule Header (Clickable) */}
                  <div 
                    onClick={() => setActiveRuleId(isActive ? null : rule.id)}
                    className="p-6 cursor-pointer flex justify-between items-start select-none"
                  >
                    <div className="flex-1 pr-8">
                       <div className="flex items-center gap-3 mb-3">
                          <span className="text-[11px] font-black text-[var(--ink)] bg-[var(--bg)] px-2.5 py-1 rounded-md border border-[var(--line)] tracking-widest">
                            {rule.id}
                          </span>
                          <span className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border ${rule.severity === 'Critical' ? 'text-red-500 bg-red-500/10 border-red-500/20' : rule.severity === 'High' ? 'text-orange-500 bg-orange-500/10 border-orange-500/20' : 'text-blue-500 bg-blue-500/10 border-blue-500/20'}`}>
                            <AlertTriangle size={12} /> {rule.severity} Priority
                          </span>
                       </div>
                       <h2 className="text-xl font-[family-name:var(--display)] font-bold text-[var(--ink)] mb-1 leading-tight">
                         {rule.title}
                       </h2>
                       <p className="text-sm font-semibold text-[var(--muted)]">
                         {rule.citation}
                       </p>
                    </div>
                    
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-300 ${isActive ? 'bg-[var(--ink)] text-white border-[var(--ink)] rotate-180' : 'bg-transparent text-[var(--ink)] border-[var(--line)]'}`}>
                       <ChevronDown size={20} />
                    </div>
                  </div>

                  {/* Expandable Content Area */}
                  <AnimatePresence>
                    {isActive && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <div className="p-6 pt-0 border-t border-[var(--line)] bg-[var(--card)]">
                           <div className="mt-6 flex flex-col gap-6">
                              
                              {/* Simple Summary Box */}
                              <div className="bg-[var(--bg)] p-5 rounded-2xl border border-[var(--line)] flex gap-4 items-start">
                                 <div className="bg-[var(--orange)]/10 p-2 rounded-full mt-0.5">
                                    <Info size={18} className="text-[var(--orange)]" />
                                 </div>
                                 <div>
                                    <h4 className="text-[11px] font-black text-[var(--muted)] uppercase tracking-widest mb-1.5">Plain English Summary</h4>
                                    <p className="text-[15px] font-semibold text-[var(--ink)] leading-relaxed">
                                      {rule.summary}
                                    </p>
                                 </div>
                              </div>

                              {/* Official Text */}
                              <div className="pl-4 border-l-4 border-[var(--ink)] py-2">
                                 <h4 className="text-[11px] font-black text-[var(--muted)] uppercase tracking-widest mb-2 flex items-center gap-2">
                                    <FileText size={14} /> Official Legal Text
                                 </h4>
                                 <p className="text-[15px] text-[var(--ink)] leading-loose font-serif">
                                   "{rule.legalText}"
                                 </p>
                              </div>

                              <div className="flex gap-4 mt-2">
                                 <span className="text-xs font-bold text-[var(--muted)] bg-[var(--bg)] px-3 py-1.5 rounded-lg border border-[var(--line)]">
                                   Effective: {rule.effectiveDate}
                                 </span>
                                 <span className="text-xs font-bold text-[var(--muted)] bg-[var(--bg)] px-3 py-1.5 rounded-lg border border-[var(--line)]">
                                   Status: {rule.status}
                                 </span>
                              </div>

                           </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
          
          {filteredRules.length === 0 && (
            <div className="text-center py-20">
               <p className="text-[var(--muted)] font-bold text-lg">No rules found matching your criteria.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
