"use client";

import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { Download, Smartphone, ShieldCheck, WifiOff, Zap, ScanLine } from "lucide-react";
import { useRef, useCallback } from "react";

export default function DownloadApp() {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // 3D Parallax Motion Values
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useTransform(mouseY, [-300, 300], [8, -8]);
  const rotateY = useTransform(mouseX, [-300, 300], [-8, 8]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    animate(mouseX, e.clientX - cx, { type: "spring", stiffness: 120, damping: 20 });
    animate(mouseY, e.clientY - cy, { type: "spring", stiffness: 120, damping: 20 });
  }, [mouseX, mouseY]);

  const handleMouseLeave = useCallback(() => {
    animate(mouseX, 0, { type: "spring", stiffness: 100, damping: 20 });
    animate(mouseY, 0, { type: "spring", stiffness: 100, damping: 20 });
  }, [mouseX, mouseY]);

  return (
    <section id="download" className="relative py-32 overflow-hidden">
      {/* Background Ambient Glows */}
      <div 
        className="absolute top-0 right-0 w-[800px] h-[800px] pointer-events-none" 
        style={{ background: "radial-gradient(circle, rgba(var(--orange-rgb), 0.07) 0%, transparent 60%)" }}
      />
      <div 
        className="absolute bottom-0 left-0 w-[600px] h-[600px] pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(var(--peri-ink-rgb), 0.05) 0%, transparent 60%)" }}
      />

      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-center">
          
          {/* Left Content - Typography & Dual Ecosystem Clarity */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Editorial Eyebrow */}
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-[2px] bg-[var(--orange)]" />
              <span className="text-xs font-bold tracking-[0.2em] uppercase text-[var(--orange)] font-[family-name:var(--display)]">
                Mobile Field Experience
              </span>
            </div>
            
            {/* Display Headline */}
            <h2 className="text-[clamp(40px,4.8vw,64px)] font-[family-name:var(--display)] font-extrabold leading-[1.06] tracking-tight text-[var(--ink)] mb-6">
              <span className="font-niyamak text-[1.08em] font-bold text-[var(--ink)] not-italic mr-2 inline-block">Niyamak</span> App, now<br />in your pocket.
            </h2>
            
            {/* Subtitle */}
            <p className="text-[clamp(16px,2vw,18px)] leading-relaxed text-[var(--muted)] mb-10 max-w-lg">
              <strong className="font-niyamak text-[1.12em] font-bold text-[var(--ink)] not-italic mr-1">Niyamak</strong> (नियमक) is the dedicated Android app for Legal Metrology officers on physical market inspections. Snap multi-angle packaging photos on-site, get instant compliance verdicts, and test commodities with 100% offline-optimized speed for wholesale mandis and warehouses.
            </p>

            {/* Premium Download CTA */}
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-block"
            >
              <a
                href="/PackWise.apk"
                download="Niyamak_Officer_v2.apk"
                className="group relative flex items-center justify-between gap-6 rounded-full bg-zinc-900 px-8 py-5 text-white transition-all hover:shadow-2xl hover:shadow-zinc-900/25"
              >
                {/* Button Shine Effect */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-[150%] group-hover:translate-x-[150%] transition-transform duration-1000 ease-in-out rounded-full pointer-events-none" />
                
                <div className="flex items-center gap-5 relative z-10">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-zinc-900 shadow-sm">
                    <Smartphone className="h-6 w-6" />
                  </div>
                  <div className="text-left">
                    <div className="text-[11px] font-bold tracking-widest text-zinc-400 uppercase">Field Officer Edition</div>
                    <div className="text-xl font-bold font-[family-name:var(--display)] text-white flex items-center gap-1.5">
                      Download <span className="font-niyamak text-[1.2em] font-bold text-white not-italic mx-1">Niyamak</span> APK
                    </div>
                  </div>
                </div>
                
                <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-zinc-700 transition-all group-hover:bg-[var(--orange)] group-hover:border-[var(--orange)] group-hover:text-white text-zinc-400">
                  <Download className="h-5 w-5 transition-transform group-hover:translate-y-1" />
                </div>
              </a>
            </motion.div>
          </motion.div>

          {/* Right Content - 3D Interactive Card Showcase for Niyamak */}
          <div 
            ref={containerRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative flex items-center justify-center h-[600px]"
            style={{ perspective: 1200 }}
          >
            <motion.div
              style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
              animate={{ y: [-15, 15, -15] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="relative w-full max-w-[440px]"
            >
              {/* Card Base Glow */}
              <div 
                className="absolute inset-0 blur-[60px] rounded-full transform -translate-z-12 opacity-50"
                style={{ background: "var(--orange)" }} 
              />
              
              {/* Glassmorphism Device Card */}
              <div className="relative rounded-[2.5rem] bg-[var(--card)] border border-[var(--line)] shadow-[var(--shadow-lg)] p-8 backdrop-blur-2xl">
                
                {/* Simulated App Header with Official Niyamak Logo */}
                <div className="flex justify-between items-center mb-8">
                  <div className="flex items-center gap-3.5">
                    <div className="relative group p-1.5 bg-white dark:bg-zinc-800 rounded-2xl shadow-md border border-[var(--line)]">
                      <img 
                        src="/niyamak-icon.png" 
                        alt="Niyamak (नियमक) App Icon" 
                        className="w-11 h-11 rounded-xl object-contain" 
                      />
                    </div>
                    <div>
                      <div className="text-2xl font-niyamak font-bold text-[var(--ink)] not-italic leading-none mb-1">
                        Niyamak
                      </div>
                      <div className="text-[11px] font-semibold text-[var(--orange)]">
                        Officer Physical Audit App
                      </div>
                    </div>
                  </div>
                  
                  {/* Neatly Stacked Badges */}
                  <div className="flex flex-col gap-1.5 items-end">
                    <div className="flex items-center gap-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-full text-[9px] font-extrabold tracking-wider uppercase">
                      <WifiOff className="w-2.5 h-2.5" />
                      Offline Mode
                    </div>
                    <div className="flex items-center gap-1 bg-[var(--orange)]/10 text-[var(--orange)] px-2.5 py-1 rounded-full text-[9px] font-extrabold tracking-wider uppercase">
                      <Zap className="w-2.5 h-2.5" />
                      Live Sync
                    </div>
                  </div>
                </div>

                {/* Simulated Physical Scan Viewfinder */}
                <div className="space-y-4">
                  <div className="h-44 rounded-[1.5rem] bg-[var(--bg-2)] border-2 border-[var(--line)] flex flex-col items-center justify-center gap-4 border-dashed relative overflow-hidden group">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[var(--orange)]/10 to-transparent translate-y-[-100%] group-hover:translate-y-[100%] transition-transform duration-[2.5s] repeat-infinite ease-linear" />
                    
                    {/* Viewfinder corners */}
                    <div className="absolute top-4 left-4 w-6 h-6 border-t-2 border-l-2 border-[var(--orange)] rounded-tl-lg" />
                    <div className="absolute top-4 right-4 w-6 h-6 border-t-2 border-r-2 border-[var(--orange)] rounded-tr-lg" />
                    <div className="absolute bottom-4 left-4 w-6 h-6 border-b-2 border-l-2 border-[var(--orange)] rounded-bl-lg" />
                    <div className="absolute bottom-4 right-4 w-6 h-6 border-b-2 border-r-2 border-[var(--orange)] rounded-br-lg" />

                    <ScanLine className="w-10 h-10 text-[var(--orange)] opacity-90 animate-pulse drop-shadow-[0_0_15px_rgba(255,100,0,0.5)]" />
                    
                    <div className="flex items-center gap-2 bg-[var(--card)] px-3 py-1.5 rounded-full border border-[var(--line)] shadow-sm">
                       <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                       <span className="text-[var(--ink)] text-[11px] font-extrabold tracking-wider uppercase">
                         Align Packaging Surface
                       </span>
                    </div>
                  </div>
                  
                  {/* On-Field Live Inspection Status HUD */}
                  <div className="bg-[var(--bg-2)] border border-[var(--line)] rounded-2xl p-4 relative overflow-hidden">
                     <div className="flex justify-between items-center mb-3">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[var(--orange)]" />
                          <span className="text-xs font-extrabold text-[var(--ink)]">
                            LMPC Rule 6 Verification
                          </span>
                        </div>
                        <span className="text-[10px] font-extrabold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-md uppercase tracking-wider">
                          Ready For Audit
                        </span>
                     </div>
                     <div className="grid grid-cols-3 gap-2 text-[10px] text-center font-bold">
                       <div className="p-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[var(--muted)]">
                         MRP & Dates
                       </div>
                       <div className="p-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[var(--muted)]">
                         Net Quantity
                       </div>
                       <div className="p-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[var(--muted)]">
                         Manufacturer
                       </div>
                     </div>
                  </div>
                </div>

              </div>
            </motion.div>
          </div>
          
        </div>
      </div>
    </section>
  );
}
