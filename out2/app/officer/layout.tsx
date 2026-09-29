"use client";
import React, { useState, useEffect } from "react";
import { 
  FileText, Bell, Search, 
  Terminal, ClipboardList, Archive, Gavel, Scale, Globe 
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";

// NavPill Component
const NavPill = ({ active, icon, label, href }: { active?: boolean, icon: React.ReactNode, label: string, href: string }) => {
  return (
    <Link href={href} className="relative z-10" style={{ textDecoration: 'none' }}>
      <motion.div
        whileHover={!active ? { backgroundColor: "var(--bg-2)" } : {}}
        whileTap={{ scale: 0.96 }}
        className={`flex items-center gap-2 px-4 py-2 rounded-full cursor-pointer text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${active ? 'text-[var(--bg)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
      >
        {active && (
          <motion.div
            layoutId="nav-pill-active-bg"
            className="absolute inset-0 bg-[var(--ink)] rounded-full -z-10 shadow-md"
            initial={false}
            transition={{ type: "spring", stiffness: 500, damping: 35, mass: 1 }}
          />
        )}
        <span className="relative z-20 flex items-center gap-2">
          {icon}
          {label}
        </span>
      </motion.div>
    </Link>
  );
};

export default function OfficerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [showNotifications, setShowNotifications] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("userRole");
    window.location.href = "/login";
  };

  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", padding: "16px", fontFamily: "var(--font)", overflowX: "hidden" }}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        style={{ 
          background: "var(--card)", 
          borderRadius: 32, 
          padding: "32px 48px", 
          boxShadow: "0 10px 40px -10px rgba(0,0,0,0.06)", 
          width: "100%",
          minHeight: "calc(100vh - 32px)",
          display: "flex",
          flexDirection: "column"
        }}
      >
        {/* Navbar */}
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
          {/* Logo */}
          <Link href="/" style={{ textDecoration: 'none' }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700, fontSize: 18, color: "var(--ink)", cursor: "pointer" }}>
              <img
                src="/pw-logo.png"
                alt="PackWise Logo"
                style={{ width: 32, height: 32, borderRadius: 8, objectFit: "contain", boxShadow: "0 4px 10px rgba(255,87,34,0.2)" }}
              />
              PackWise
            </div>
          </Link>
          
          {/* Domain-Specific Pills */}
          <div style={{ display: "flex", alignItems: "center", gap: 4, background: "var(--bg)", padding: 6, borderRadius: 100, border: "1px solid var(--line)" }}>
            <NavPill active={pathname === "/officer" || pathname === "/officer/"} href="/officer" icon={<Terminal size={16} />} label="Command" />
            <NavPill active={pathname.startsWith("/officer/scan")} href="/officer/scan" icon={<ClipboardList size={16} />} label="Inspections" />
            <NavPill active={pathname.startsWith("/officer/evidence")} href="/officer/evidence" icon={<Archive size={16} />} label="Evidence" />
            <NavPill active={pathname.startsWith("/officer/cases")} href="/officer/cases" icon={<Gavel size={16} />} label="Cases" />
            <NavPill active={pathname.startsWith("/officer/ecommerce")} href="/officer/ecommerce" icon={<Globe size={16} />} label="E-Commerce" />
            <NavPill active={pathname.startsWith("/officer/rules")} href="/officer/rules" icon={<Scale size={16} />} label="Rules" />
          </div>
          
          {/* Right Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* Search Bar */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--bg)", padding: "10px 20px", borderRadius: 100, border: "1px solid var(--line)" }}>
              <Search size={16} color="var(--muted)" />
              <input type="text" placeholder="Search cases..." style={{ border: "none", background: "transparent", outline: "none", fontSize: 13, width: 140, color: "var(--ink)" }} />
            </div>
            
            {/* Notification */}
            <div style={{ position: "relative" }}>
              <motion.div 
                whileHover={{ scale: 1.05 }} 
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowNotifications(!showNotifications)}
                style={{ position: "relative", cursor: "pointer", width: 44, height: 44, borderRadius: "50%", display: "grid", placeItems: "center", background: showNotifications ? "var(--ink)" : "var(--bg)", border: "1px solid var(--line)", transition: "background 0.2s" }}
              >
                <Bell size={20} color={showNotifications ? "var(--bg)" : "var(--ink)"} />
                <div style={{ position: "absolute", top: 9, right: 11, width: 9, height: 9, background: "var(--orange)", borderRadius: "50%", border: "2px solid var(--card)", fontSize: 6, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>3</div>
              </motion.div>

              <AnimatePresence>
                {showNotifications && (
                  <>
                    {/* Backdrop */}
                    <div 
                      onClick={() => setShowNotifications(false)}
                      style={{ position: "fixed", inset: 0, zIndex: 40 }}
                    />
                    {/* Panel */}
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      style={{
                        position: "absolute", top: "calc(100% + 12px)", right: 0,
                        width: 360, background: "var(--card)", border: "1px solid var(--line)",
                        borderRadius: 20, boxShadow: "0 20px 60px -10px rgba(0,0,0,0.15)",
                        zIndex: 50, overflow: "hidden"
                      }}
                    >
                      {/* Header */}
                      <div style={{ padding: "16px 20px 12px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: "var(--ink)" }}>Notifications</div>
                          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>3 unread alerts</div>
                        </div>
                        <button 
                          onClick={() => setShowNotifications(false)}
                          style={{ fontSize: 11, fontWeight: 700, color: "var(--orange)", border: "none", cursor: "pointer", padding: "4px 10px", borderRadius: 20, background: "rgba(255,87,34,0.08)" }}
                        >
                          Mark all read
                        </button>
                      </div>

                      {/* Notifications List */}
                      <div style={{ maxHeight: 360, overflowY: "auto" }}>
                        {[
                          { type: "critical", title: "ESC-894 Escalated", body: "Britannia Good Day — Missing MFD. Confidence 99%.", time: "Just now", unread: true },
                          { type: "high", title: "ESC-895 Flagged", body: "Parle-G Gold — Net Qty font too small (2.1mm).", time: "4m ago", unread: true },
                          { type: "info", title: "Scan Batch Complete", body: "D-Mart, Thane — 12 products scanned, 1 violation.", time: "18m ago", unread: true },
                          { type: "info", title: "Report Generated", body: "LM Report PRM-01E4B041 exported successfully.", time: "1h ago", unread: false },
                          { type: "high", title: "ESC-890 Resolved", body: "HUL Surf Excel — False positive confirmed by supervisor.", time: "3h ago", unread: false },
                        ].map((n, i) => (
                          <div key={i} style={{
                            padding: "14px 20px",
                            borderBottom: i < 4 ? "1px solid var(--line)" : "none",
                            background: n.unread ? "rgba(255,87,34,0.03)" : "transparent",
                            display: "flex", gap: 12, alignItems: "flex-start",
                            cursor: "pointer",
                            transition: "background 0.15s"
                          }}
                          onMouseEnter={e => (e.currentTarget.style.background = "var(--bg)")}
                          onMouseLeave={e => (e.currentTarget.style.background = n.unread ? "rgba(255,87,34,0.03)" : "transparent")}
                          >
                            {/* Dot indicator */}
                            <div style={{
                              marginTop: 4, width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                              background: n.type === "critical" ? "#ef4444" : n.type === "high" ? "var(--orange)" : "#6366f1",
                              boxShadow: n.unread ? `0 0 8px ${n.type === "critical" ? "#ef4444" : n.type === "high" ? "var(--orange)" : "#6366f1"}` : "none"
                            }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 3 }}>
                                <span style={{ fontSize: 13, fontWeight: n.unread ? 800 : 600, color: "var(--ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 200 }}>{n.title}</span>
                                <span style={{ fontSize: 10, color: "var(--muted)", fontWeight: 700, flexShrink: 0, marginLeft: 8 }}>{n.time}</span>
                              </div>
                              <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.5, margin: 0 }}>{n.body}</p>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Footer */}
                      <div style={{ padding: "12px 20px", borderTop: "1px solid var(--line)", textAlign: "center" }}>
                        <button style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", background: "none", border: "none", cursor: "pointer" }}>
                          View all activity →
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown */}
            <div style={{ position: "relative" }}>
              <button 
                onClick={() => setProfileOpen(!profileOpen)}
                className="w-[44px] h-[44px] rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white shadow-[0_4px_12px_rgba(255,87,34,0.25)] hover:scale-105 transition-transform border-none cursor-pointer" 
                aria-label="Profile"
              >
                <span className="text-sm font-bold font-sans tracking-wide">FO</span>
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <>
                    <div 
                      onClick={() => setProfileOpen(false)}
                      style={{ position: "fixed", inset: 0, zIndex: 40 }}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-[calc(100%+12px)] w-56 rounded-2xl border border-[var(--line)] shadow-xl overflow-hidden z-50 origin-top-right"
                      style={{ background: "var(--card)", backdropFilter: "blur(20px)" }}
                    >
                      <div className="p-4 border-b border-[var(--line)] bg-[var(--bg)]/50">
                        <div className="font-bold text-[var(--ink)] text-sm mb-0.5">Field Officer</div>
                        <div className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider">officer@packwise.com</div>
                      </div>
                      <div className="p-2 border-t border-[var(--line)]">
                        <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-sm font-bold text-red-500 rounded-lg hover:bg-red-500/10 transition-colors bg-transparent border-none cursor-pointer">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main style={{ display: "flex", flexDirection: "column", flex: 1, position: "relative" }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              style={{ flex: 1, display: "flex", flexDirection: "column" }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </motion.div>
    </div>
  );
}
