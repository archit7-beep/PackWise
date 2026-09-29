"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Home, LayoutDashboard, ScanLine } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col items-center justify-center p-6 relative overflow-hidden font-[family-name:var(--font)]">
      {/* Background radial glowing accents */}
      <div 
        className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] pointer-events-none rounded-full"
        style={{ background: "radial-gradient(circle, rgba(var(--orange-rgb), 0.08) 0%, transparent 70%)" }}
      />
      <div 
        className="absolute bottom-10 right-10 w-[400px] h-[400px] pointer-events-none rounded-full"
        style={{ background: "radial-gradient(circle, rgba(var(--peri-ink-rgb), 0.06) 0%, transparent 70%)" }}
      />

      {/* Main Glassmorphic Card */}
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 max-w-lg w-full bg-[var(--card)] border border-[var(--line)] rounded-[2.5rem] p-10 md:p-12 shadow-[var(--shadow-lg)] backdrop-blur-xl text-center"
      >
        {/* Brand pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-xs font-bold uppercase tracking-widest text-[var(--orange)] mb-6">
          <span className="w-2 h-2 rounded-full bg-[var(--orange)] animate-pulse" />
          404 · Route Not Found
        </div>

        {/* 404 Giant Number */}
        <h1 className="text-7xl md:text-8xl font-[family-name:var(--display)] font-extrabold tracking-tighter text-[var(--ink)] mb-4 leading-none">
          4<span className="text-[var(--orange)]">0</span>4
        </h1>

        {/* Informative Subtitle */}
        <h2 className="text-xl md:text-2xl font-bold font-[family-name:var(--display)] text-[var(--ink)] mb-3">
          Lost in the Audit Trail?
        </h2>

        <p className="text-sm md:text-base text-[var(--muted)] leading-relaxed mb-8">
          The page or statutory inspection record you navigated to does not exist, was moved, or the URL might be mistyped.
        </p>

        {/* Navigation Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-sm font-bold shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            <Home className="w-4 h-4" />
            Back to Home
          </Link>

          <Link
            href="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-[var(--ink)] text-sm font-bold hover:bg-[var(--line)] active:scale-[0.98] transition-all"
          >
            <LayoutDashboard className="w-4 h-4" />
            Go to Dashboard
          </Link>
        </div>

        {/* Start Inspection direct link */}
        <div className="mt-8 pt-6 border-t border-[var(--line)] flex justify-center">
          <Link
            href="/#top"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--orange)] transition-colors"
          >
            <ScanLine className="w-3.5 h-3.5 text-[var(--orange)]" />
            Need to scan a package? Start a new compliance inspection &rarr;
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
