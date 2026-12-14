"use client";
import { useRef, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";
import { Sun, Moon } from "lucide-react";

export default function Navbar() {
  const navRef = useRef<HTMLElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    // 1. Restore auth state
    const role = localStorage.getItem("userRole");
    if (role) {
      setIsLoggedIn(true);
      setUserRole(role);
    }

    // 2. Restore theme state (defaulting to "light" for first-time visitors)
    const savedTheme = (localStorage.getItem("theme") as "light" | "dark") || "light";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);
  }, []);

  const dashboardLink = userRole === "supervisor" ? "/supervisor" : (userRole === "officer" || userRole === "inspector") ? "/officer" : "/my-scans";

  const handleLogout = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    try {
      localStorage.removeItem("userRole");
      localStorage.removeItem("auth_token");
      localStorage.removeItem("sb-access-token");
      localStorage.removeItem("user");
    } catch (err) {}
    setIsLoggedIn(false);
    setUserRole("");
    setProfileOpen(false);
    setMobileMenuOpen(false);
    window.location.href = "/login";
  };

  let displayName = "Consumer User";
  let displayEmail = "consumer@packwise.com";
  let displayInitials = "CU";

  if (userRole === "supervisor") {
    displayName = "Supervisor User";
    displayEmail = "supervisor@packwise.com";
    displayInitials = "SU";
  } else if (userRole === "inspector" || userRole === "officer") {
    displayName = "Officer A. K. Sharma";
    displayEmail = "officer@packwise.com";
    displayInitials = "AKS";
  }

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    try {
      localStorage.setItem("theme", nextTheme);
    } catch (e) {}
  };

  return (
    <header
      id="nav"
      ref={navRef}
      className="fixed top-6 left-1/2 -translate-x-1/2 w-[95%] max-w-7xl rounded-full z-50 bg-[#FDFBF7]/12 dark:bg-black/20 backdrop-blur-md backdrop-saturate-[180%] border border-white/35 dark:border-white/[0.08] shadow-[0_4px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)] px-6 py-2.5 flex items-center justify-between transition-all duration-300"
    >
      {/* Brand logo & title */}
      <a className="brand flex items-center gap-2.5 font-bold text-lg tracking-tight" href="/" aria-label="PackWise home">
        <img
          src="/pw-logo.png"
          alt="PackWise Logo"
          className="brand-icon w-8 h-8 rounded-lg object-contain shadow-sm"
        />
        <span className="text-[var(--ink)] font-[family-name:var(--display)] font-extrabold text-xl tracking-tight">
          PackWise
        </span>
      </a>

      {/* Navigation links, Mode toggle, and CTA with uniform, even spacing */}
      <div className="flex items-center gap-7">
        <nav className="nav__links hidden md:flex items-center gap-7 text-sm font-medium text-[var(--muted)]" aria-label="Primary">
          <a href="/#overview" className="hover:text-[var(--ink)] transition-colors">Overview</a>
          <a href="/#compliance" className="hover:text-[var(--ink)] transition-colors">Compliance</a>
          <a href={isLoggedIn ? dashboardLink : "/dashboard"} className="hover:text-[var(--ink)] transition-colors font-semibold text-[var(--peri-ink)]">Dashboard</a>
          <a href="/#download" className="hover:text-[var(--ink)] transition-colors">Download App</a>
          <a href="/#faq" className="hover:text-[var(--ink)] transition-colors">FAQ</a>
        </nav>

        {/* Theme Toggle Button */}
        <button
          className="theme-toggle w-9 h-9 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-2)] transition-all cursor-pointer"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400 animate-in spin-in-90 duration-300" />
          ) : (
            <Moon className="w-4 h-4 text-[var(--ink)] animate-in spin-in-90 duration-300" />
          )}
        </button>

        {/* Profile Avatar / Dropdown */}
        <div className="relative">
          {isLoggedIn ? (
            <button 
              onClick={() => setProfileOpen(!profileOpen)}
              className="w-9 h-9 rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white shadow-lg shadow-orange-500/20 hover:scale-105 transition-transform" 
              aria-label="Profile"
            >
              <span className="text-xs font-bold font-sans tracking-wide">{displayInitials}</span>
            </button>
          ) : (
            <a 
              href="/login"
              className="w-9 h-9 rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white shadow-lg shadow-orange-500/20 hover:scale-105 transition-transform" 
              aria-label="Login"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
            </a>
          )}

          {/* Profile Dropdown */}
          <AnimatePresence>
            {profileOpen && isLoggedIn && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-[calc(100%+12px)] w-56 rounded-2xl border border-[var(--line)] shadow-xl overflow-hidden z-50 origin-top-right"
                style={{ background: "var(--card)", backdropFilter: "blur(20px)" }}
              >
                <div className="p-4 border-b border-[var(--line)] bg-[var(--bg)]/50">
                  <div className="font-bold text-[var(--ink)] text-sm mb-0.5">{displayName}</div>
                  <div className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider">{displayEmail}</div>
                </div>
                <div className="p-2">
                  <a href={dashboardLink} onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[var(--ink)] rounded-lg hover:bg-[var(--bg-2)] transition-colors">
                    <svg className="w-4 h-4 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>
                    Command Hub
                  </a>
                  <a href="/my-scans" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[var(--ink)] rounded-lg hover:bg-[var(--bg-2)] transition-colors">
                    <svg className="w-4 h-4 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
                    Scan History
                  </a>
                </div>
                <div className="p-2 border-t border-[var(--line)]">
                  <button type="button" onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-sm font-bold text-red-500 rounded-lg hover:bg-red-500/10 transition-colors bg-transparent border-none text-left cursor-pointer">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
                    Sign Out
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* CTA Button */}
        {!isLoggedIn && (
          <a className="btn btn--solid btn--sm whitespace-nowrap hidden sm:flex" href="/#top" id="nav-cta">
            <span>Start Scanning</span>
          </a>
        )}

        {/* Mobile Hamburger Button */}
        <button
          className="md:hidden flex items-center justify-center w-9 h-9 rounded-full border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--bg-2)] transition-colors"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle mobile menu"
        >
          {mobileMenuOpen ? "✕" : "☰"}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute top-[calc(100%+12px)] left-0 w-full backdrop-blur-xl border border-[var(--line)] shadow-xl rounded-3xl p-6 flex flex-col gap-5 text-center z-40 md:hidden"
            style={{ background: "var(--bg)" }}
          >
            <a href="/#overview" onClick={() => setMobileMenuOpen(false)} className="text-lg font-medium text-[var(--ink)]">Overview</a>
            <a href="/#compliance" onClick={() => setMobileMenuOpen(false)} className="text-lg font-medium text-[var(--ink)]">Compliance</a>
            <a href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="text-lg font-bold text-[var(--peri-ink)]">Dashboard</a>
            <a href="/#download" onClick={() => setMobileMenuOpen(false)} className="text-lg font-medium text-[var(--ink)]">Download App</a>
            <a href="/#faq" onClick={() => setMobileMenuOpen(false)} className="text-lg font-medium text-[var(--ink)]">FAQ</a>
            {isLoggedIn ? (
              <button type="button" onClick={handleLogout} className="text-lg font-bold text-red-500 mt-2 border-t border-[var(--line)] pt-4 bg-transparent border-none cursor-pointer w-full text-center">Sign Out</button>
            ) : (
              <a href="/login" onClick={() => setMobileMenuOpen(false)} className="text-lg font-bold text-[var(--ink)] mt-2 border-t border-[var(--line)] pt-4">Log In</a>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
