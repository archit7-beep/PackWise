"use client";
import React, { useState, useEffect } from "react";
import { 
  FileText, Bell, Search, 
  Terminal, ClipboardList, Archive, Gavel, Scale, Globe, ShieldCheck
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
        className={`flex items-center gap-2 px-4 py-2 rounded-full cursor-pointer text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${active ? 'text-white' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
      >
        {active && (
          <motion.div
            layoutId="nav-pill-active-bg"
            className="absolute inset-0 bg-gradient-to-r from-orange-500 via-orange-600 to-amber-600 rounded-full -z-10 shadow-[0_4px_14px_rgba(249,115,22,0.4)]"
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

interface OfficerNotification {
  id: string;
  type: "critical" | "high" | "info" | "success";
  title: string;
  body: string;
  time: string;
  link: string;
  unread: boolean;
}

const DEFAULT_OFFICER_NOTIFICATIONS: OfficerNotification[] = [
  {
    id: "notif-65b",
    type: "high",
    title: "Section 65B Evidence Chain Active",
    body: "Cryptographic tamper-evident audit logs active for Officer A. K. Sharma (LMO-MH-4081).",
    time: "Live",
    link: "/officer/evidence",
    unread: false,
  },
  {
    id: "notif-1",
    type: "critical",
    title: "Violation Flagged: Kurkure Munch",
    body: "Mandatory declarations audit failed — Missing MFD & Net Qty below 3mm standard.",
    time: "5m ago",
    link: "/officer/cases",
    unread: true,
  },
  {
    id: "notif-2",
    type: "success",
    title: "Audit Verified: Parle-G Gold",
    body: "All statutory declarations (MRP, Veg Logo, Origin, Mkt Address) verified compliant.",
    time: "32m ago",
    link: "/officer/cases",
    unread: true,
  },
  {
    id: "notif-3",
    type: "info",
    title: "AI Compliance Engine Updated",
    body: "Legal Metrology (Packaged Commodities) Rules 2011 standard checks fully synced.",
    time: "2h ago",
    link: "/officer/rules",
    unread: false,
  },
];

export default function OfficerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isOfficer, setIsOfficer] = useState(false);
  const [notifications, setNotifications] = useState<OfficerNotification[]>(DEFAULT_OFFICER_NOTIFICATIONS);
  const [notifFilter, setNotifFilter] = useState<"all" | "unread" | "violations">("all");

  const unreadCount = notifications.filter(n => n.unread).length;

  const isPublicCase = !!(pathname && pathname.startsWith("/officer/cases/") && pathname !== "/officer/cases");

  const handleLogout = () => {
    try {
      localStorage.removeItem("userRole");
      localStorage.removeItem("auth_token");
      localStorage.removeItem("sb-access-token");
      localStorage.removeItem("user");
    } catch (err) {}
    window.location.href = "/login";
  };

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
  };

  const getRelativeTime = (dateStr?: string) => {
    if (!dateStr) return "Recent";
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return `${Math.floor(diffHours / 24)}d ago`;
    } catch {
      return "Recent";
    }
  };

  useEffect(() => {
    setMounted(true);
    const role = localStorage.getItem("userRole");
    const hasOfficerRole = role === "inspector" || role === "supervisor" || role === "admin";
    setIsOfficer(hasOfficerRole);

    if (!hasOfficerRole) {
      if (isPublicCase) {
        // Allow public/guest access for direct case inspection & QR verification
        setIsAuthenticated(true);
      } else {
        window.location.href = "/login";
      }
    } else {
      setIsAuthenticated(true);
    }

    // Load dynamic notifications from real inspections if authenticated officer
    if (hasOfficerRole) {
      import("@/lib/api").then(({ api }) => {
        api.getInspections()
          .then((data: any) => {
            const items = Array.isArray(data) ? data : (data?.inspections || []);
            if (items.length > 0) {
              const mapped: OfficerNotification[] = items.slice(0, 8).map((r: any) => {
                const comp = r.compliance_result;
                const isNonCompliant = comp?.status === "FAIL" || comp?.verdict === "non_compliant" || (r.status === "FAILED");
                const brand = r.product_data?.brand || r.extracted_product?.brand || "";
                const name = r.product_data?.product_name || r.extracted_product?.product_name || (brand ? `${brand} Product` : "Packaged Commodity");
                const shortId = r.id.slice(0, 8).toUpperCase();
                
                if (isNonCompliant) {
                  return {
                    id: r.id,
                    type: "critical",
                    title: `Violation Flagged #${shortId}`,
                    body: `${name} — Mandatory PCR declaration non-compliance detected under Rule 6.`,
                    time: getRelativeTime(r.created_at),
                    link: `/officer/cases/${r.id}`,
                    unread: true,
                  };
                } else {
                  return {
                    id: r.id,
                    type: "success",
                    title: `Audit Verified #${shortId}`,
                    body: `${name} — All statutory declarations verified compliant with Legal Metrology Rules.`,
                    time: getRelativeTime(r.created_at),
                    link: `/officer/cases/${r.id}`,
                    unread: false,
                  };
                }
              });

              // Prepend Section 65B certificate notice
              mapped.unshift({
                id: "notif-65b",
                type: "high",
                title: "Section 65B Digital Evidence Chain",
                body: "Cryptographic tamper-evident audit logs active for Officer A. K. Sharma (LMO-MH-4081).",
                time: "Live",
                link: "/officer/evidence",
                unread: false,
              });

              setNotifications(mapped);
            }
          })
          .catch((err: any) => {
            console.log("Loaded default officer notifications", err);
          });
      });
    }
  }, [pathname, isPublicCase]);

  const filteredNotifications = notifications.filter(n => {
    if (notifFilter === "unread") return n.unread;
    if (notifFilter === "violations") return n.type === "critical";
    return true;
  });

  if (!mounted || !isAuthenticated) return null;

  // Clean Public Verification Layout for Guests / QR Scans
  if (isPublicCase && !isOfficer) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg)", padding: "clamp(8px, 2vw, 16px)", fontFamily: "var(--font)", overflowX: "hidden" }}>
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          style={{ 
            background: "var(--card)", 
            borderRadius: "clamp(18px, 3vw, 32px)", 
            padding: "clamp(16px, 3vw, 36px)", 
            boxShadow: "0 10px 40px -10px rgba(0,0,0,0.06)", 
            width: "100%",
            minHeight: "calc(100vh - 32px)",
            display: "flex",
            flexDirection: "column"
          }}
        >
          {/* Public Verification Portal Header */}
          <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20, paddingBottom: 16, borderBottom: "1px solid var(--line)" }}>
            <Link href="/" style={{ textDecoration: 'none' }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 800, fontSize: 18, color: "var(--ink)", cursor: "pointer" }}>
                <img
                  src="/pw-logo.png"
                  alt="PackWise Logo"
                  style={{ width: 32, height: 32, borderRadius: 10, objectFit: "contain", boxShadow: "0 4px 12px rgba(255,87,34,0.2)" }}
                />
                <span>PackWise</span>
                <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "rgba(16,185,129,0.1)", color: "#10b981", border: "1px solid rgba(16,185,129,0.25)", display: "flex", alignItems: "center", gap: 4 }}>
                  <ShieldCheck size={12} /> Public Verification
                </span>
              </div>
            </Link>

            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "var(--muted)", background: "var(--bg)", padding: "6px 12px", borderRadius: 100, border: "1px solid var(--line)" }}>
                <Scale size={13} color="var(--orange)" />
                <span className="hidden sm:inline">Statutory Record (PCR 2011)</span>
                <span className="sm:hidden">PCR 2011 Verified</span>
              </div>
              <Link
                href="/login"
                style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", padding: "7px 14px", borderRadius: 100, border: "1px solid var(--line)", background: "transparent", textDecoration: "none" }}
                className="hover:bg-[var(--bg)]"
              >
                Officer Login →
              </Link>
            </div>
          </header>

          <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {children}
          </main>
        </motion.div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", padding: "clamp(8px, 2vw, 16px)", paddingBottom: "80px", fontFamily: "var(--font)", overflowX: "hidden" }}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        style={{ 
          background: "var(--card)", 
          borderRadius: "clamp(18px, 3vw, 32px)", 
          padding: "clamp(16px, 3vw, 40px)", 
          boxShadow: "0 10px 40px -10px rgba(0,0,0,0.06)", 
          width: "100%",
          minHeight: "calc(100vh - 32px)",
          display: "flex",
          flexDirection: "column"
        }}
      >
        {/* Navbar */}
        <header style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
            {/* Logo */}
            <Link href="/" style={{ textDecoration: 'none' }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700, fontSize: 18, color: "var(--ink)", cursor: "pointer" }}>
                <img
                  src="/pw-logo.png"
                  alt="PackWise Logo"
                  style={{ width: 32, height: 32, borderRadius: 8, objectFit: "contain", boxShadow: "0 4px 10px rgba(255,87,34,0.2)" }}
                />
                <span>PackWise</span>
              </div>
            </Link>
            
            {/* Desktop Domain-Specific Pills */}
            <div className="hidden lg:flex" style={{ alignItems: "center", gap: 4, background: "var(--bg)", padding: 6, borderRadius: 100, border: "1px solid var(--line)" }}>
              <NavPill active={pathname === "/officer" || pathname === "/officer/"} href="/officer" icon={<Terminal size={16} />} label="Command" />
              <NavPill active={pathname.startsWith("/officer/scan") || pathname.startsWith("/officer/inspection")} href="/officer/scan" icon={<ClipboardList size={16} />} label="Inspections" />
              <NavPill active={pathname.startsWith("/officer/evidence")} href="/officer/evidence" icon={<Archive size={16} />} label="Evidence" />
              <NavPill active={pathname.startsWith("/officer/cases")} href="/officer/cases" icon={<Gavel size={16} />} label="Cases" />
              <NavPill active={pathname.startsWith("/officer/ecommerce")} href="/officer/ecommerce" icon={<Globe size={16} />} label="E-Commerce" />
              <NavPill active={pathname.startsWith("/officer/rules")} href="/officer/rules" icon={<Scale size={16} />} label="Rules" />
            </div>
            
            {/* Right Actions */}
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {/* Search Bar */}
              <div className="hidden md:flex" style={{ alignItems: "center", gap: 8, background: "var(--bg)", padding: "8px 16px", borderRadius: 100, border: "1px solid var(--line)" }}>
                <Search size={15} color="var(--muted)" />
                <input type="text" placeholder="Search cases..." style={{ border: "none", background: "transparent", outline: "none", fontSize: 12, width: 120, color: "var(--ink)" }} />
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
                {unreadCount > 0 && (
                  <div style={{ position: "absolute", top: 8, right: 9, minWidth: 16, height: 16, padding: "0 4px", background: "var(--orange)", borderRadius: 10, border: "2px solid var(--card)", fontSize: 9, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>
                    {unreadCount}
                  </div>
                )}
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
                        width: 380, background: "var(--card)", border: "1px solid var(--line)",
                        borderRadius: 20, boxShadow: "0 20px 60px -10px rgba(0,0,0,0.15)",
                        zIndex: 50, overflow: "hidden"
                      }}
                    >
                      {/* Header */}
                      <div style={{ padding: "16px 20px 12px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: "var(--ink)" }}>Officer Alerts & Activity</div>
                          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                            {unreadCount > 0 ? `${unreadCount} unread statutory notification${unreadCount > 1 ? 's' : ''}` : "All notifications caught up"}
                          </div>
                        </div>
                        {unreadCount > 0 && (
                          <button 
                            onClick={markAllRead}
                            style={{ fontSize: 11, fontWeight: 700, color: "var(--orange)", border: "none", cursor: "pointer", padding: "4px 10px", borderRadius: 20, background: "rgba(255,87,34,0.08)" }}
                          >
                            Mark all read
                          </button>
                        )}
                      </div>

                      {/* Filter Pills */}
                      <div style={{ display: "flex", gap: 6, padding: "8px 16px", borderBottom: "1px solid var(--line)", background: "var(--bg)" }}>
                        {(["all", "unread", "violations"] as const).map((filterKey) => {
                          const isActive = notifFilter === filterKey;
                          const count = filterKey === "all" ? notifications.length : filterKey === "unread" ? unreadCount : notifications.filter(n => n.type === "critical").length;
                          return (
                            <button
                              key={filterKey}
                              onClick={() => setNotifFilter(filterKey)}
                              style={{
                                padding: "4px 10px",
                                borderRadius: 100,
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: "capitalize",
                                border: isActive ? "1px solid var(--ink)" : "1px solid transparent",
                                background: isActive ? "var(--ink)" : "transparent",
                                color: isActive ? "var(--bg)" : "var(--muted)",
                                cursor: "pointer",
                                transition: "all 0.15s"
                              }}
                            >
                              {filterKey} ({count})
                            </button>
                          );
                        })}
                      </div>

                      {/* Notifications List */}
                      <div style={{ maxHeight: 360, overflowY: "auto" }}>
                        {filteredNotifications.length === 0 ? (
                          <div style={{ padding: "32px 20px", textAlign: "center", color: "var(--muted)", fontSize: 12 }}>
                            No notifications in this filter.
                          </div>
                        ) : (
                          filteredNotifications.map((n, i) => (
                            <Link 
                              key={n.id || i}
                              href={n.link}
                              onClick={() => {
                                setShowNotifications(false);
                                setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, unread: false } : item));
                              }}
                              style={{ textDecoration: "none", color: "inherit", display: "block" }}
                            >
                              <div style={{
                                padding: "14px 20px",
                                borderBottom: i < filteredNotifications.length - 1 ? "1px solid var(--line)" : "none",
                                background: n.unread ? "rgba(255,87,34,0.04)" : "transparent",
                                display: "flex", gap: 12, alignItems: "flex-start",
                                cursor: "pointer",
                                transition: "background 0.15s"
                              }}
                              onMouseEnter={e => (e.currentTarget.style.background = "var(--bg)")}
                              onMouseLeave={e => (e.currentTarget.style.background = n.unread ? "rgba(255,87,34,0.04)" : "transparent")}
                              >
                                {/* Dot indicator */}
                                <div style={{
                                  marginTop: 4, width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                                  background: n.type === "critical" ? "#ef4444" : n.type === "success" ? "#10b981" : n.type === "high" ? "var(--orange)" : "#6366f1",
                                  boxShadow: n.unread ? `0 0 8px ${n.type === "critical" ? "#ef4444" : "var(--orange)"}` : "none"
                                }} />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 3 }}>
                                    <span style={{ fontSize: 13, fontWeight: n.unread ? 800 : 600, color: "var(--ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 220 }}>{n.title}</span>
                                    <span style={{ fontSize: 10, color: "var(--muted)", fontWeight: 700, flexShrink: 0, marginLeft: 8 }}>{n.time}</span>
                                  </div>
                                  <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.5, margin: 0 }}>{n.body}</p>
                                </div>
                              </div>
                            </Link>
                          ))
                        )}
                      </div>

                      {/* Footer */}
                      <div style={{ padding: "12px 20px", borderTop: "1px solid var(--line)", textAlign: "center", background: "var(--bg)" }}>
                        <Link 
                          href="/officer/cases"
                          onClick={() => setShowNotifications(false)}
                          style={{ textDecoration: "none", fontSize: 12, fontWeight: 700, color: "var(--orange)", display: "inline-block" }}
                        >
                          View all case records & chain of custody →
                        </Link>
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
                <span className="text-xs font-bold font-sans tracking-wide">AKS</span>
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
                        <div className="font-bold text-[var(--ink)] text-sm mb-0.5">Officer A. K. Sharma</div>
                        <div className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider">LMO-MH-4081 · Inspector</div>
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
          </div>

          {/* Tablet/Mobile Sub-Header Nav Pills (< lg) */}
          <div className="flex lg:hidden overflow-x-auto no-scrollbar scroll-touch items-center gap-1.5 p-1.5 bg-[var(--bg)] rounded-full border border-[var(--line)] w-full">
            <NavPill active={pathname === "/officer" || pathname === "/officer/"} href="/officer" icon={<Terminal size={14} />} label="Command" />
            <NavPill active={pathname.startsWith("/officer/scan") || pathname.startsWith("/officer/inspection")} href="/officer/scan" icon={<ClipboardList size={14} />} label="Inspections" />
            <NavPill active={pathname.startsWith("/officer/evidence")} href="/officer/evidence" icon={<Archive size={14} />} label="Evidence" />
            <NavPill active={pathname.startsWith("/officer/cases")} href="/officer/cases" icon={<Gavel size={14} />} label="Cases" />
            <NavPill active={pathname.startsWith("/officer/ecommerce")} href="/officer/ecommerce" icon={<Globe size={14} />} label="E-Commerce" />
            <NavPill active={pathname.startsWith("/officer/rules")} href="/officer/rules" icon={<Scale size={14} />} label="Rules" />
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

      {/* Officer Mobile Native Bottom Dock (visible on < md screens) */}
      <nav 
        className="fixed bottom-3 left-3 right-3 z-50 md:hidden bg-[var(--card)]/90 backdrop-blur-xl border border-[var(--line)] rounded-full shadow-[0_12px_36px_rgba(0,0,0,0.18)] px-2 py-1.5 flex items-center justify-around"
        aria-label="Mobile officer dock"
      >
        <Link 
          href="/officer" 
          className={`flex flex-col items-center justify-center p-1.5 rounded-full transition-all ${
            (pathname === "/officer" || pathname === "/officer/") ? "text-[var(--orange)] font-bold scale-105" : "text-[var(--muted)]"
          }`}
        >
          <Terminal size={18} />
          <span className="text-[10px] tracking-tight mt-0.5">Command</span>
        </Link>
        <Link 
          href="/officer/scan" 
          className={`flex flex-col items-center justify-center p-1.5 rounded-full transition-all ${
            pathname.startsWith("/officer/scan") ? "text-[var(--orange)] font-bold scale-105" : "text-[var(--muted)]"
          }`}
        >
          <ClipboardList size={18} />
          <span className="text-[10px] tracking-tight mt-0.5">Scan</span>
        </Link>
        <Link 
          href="/officer/evidence" 
          className={`flex flex-col items-center justify-center p-1.5 rounded-full transition-all ${
            pathname.startsWith("/officer/evidence") ? "text-[var(--orange)] font-bold scale-105" : "text-[var(--muted)]"
          }`}
        >
          <Archive size={18} />
          <span className="text-[10px] tracking-tight mt-0.5">Evidence</span>
        </Link>
        <Link 
          href="/officer/cases" 
          className={`flex flex-col items-center justify-center p-1.5 rounded-full transition-all ${
            pathname.startsWith("/officer/cases") ? "text-[var(--orange)] font-bold scale-105" : "text-[var(--muted)]"
          }`}
        >
          <Gavel size={18} />
          <span className="text-[10px] tracking-tight mt-0.5">Cases</span>
        </Link>
        <Link 
          href="/officer/rules" 
          className={`flex flex-col items-center justify-center p-1.5 rounded-full transition-all ${
            pathname.startsWith("/officer/rules") ? "text-[var(--orange)] font-bold scale-105" : "text-[var(--muted)]"
          }`}
        >
          <Scale size={18} />
          <span className="text-[10px] tracking-tight mt-0.5">Rules</span>
        </Link>
      </nav>
    </div>
  );
}
