"use client";
import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence, Variants } from "framer-motion";
import Link from "next/link";
import { 
  LayoutDashboard, Users, FileText, Search, 
  Bell, AlertTriangle, Scale, 
  Paperclip, Send, Mic, Sparkles,
  ChevronDown, Filter, UserPlus, Download, CheckCircle, MapPin,
  X, ClipboardList, Copy, Printer, Check, ExternalLink, Eye, ChevronLeft, ChevronRight
} from "lucide-react";
import { api, getMediaUrl } from "@/lib/api";

// Mock Data tailored for PackWise
const INSPECTIONS = [
  { id: "INS-001", officer: "Officer A. K. Sharma", initials: "AKS", role: "Inspector", premise: "Reliance Smart Point", status: "Approved", time: "09:30 AM", type: "Visual", date: "Oct 24" },
  { id: "INS-002", officer: "Officer A. K. Sharma", initials: "AKS", role: "Inspector", premise: "Local Kirana (Andheri)", status: "Pending", time: "11:15 AM", type: "Full Audit", date: "Oct 24" },
  { id: "INS-003", officer: "Priya Desai", initials: "PD", role: "Inspector", premise: "Croma Electronics", status: "Flagged", time: "01:45 PM", type: "Visual", date: "Oct 24" },
  { id: "INS-004", officer: "Rahul Singh", initials: "RS", role: "Inspector", premise: "D-Mart Powai", status: "Approved", time: "03:00 PM", type: "Weighing", date: "Oct 24" },
  { id: "INS-005", officer: "Unassigned", initials: "?", role: "", premise: "Big Bazaar (Malad)", status: "Pending", time: "-", type: "Full Audit", date: "Oct 25" },
];

const VIOLATIONS = [
  { issue: "Missing Country of Origin", premise: "Croma Electronics", time: "13:45", date: "Oct 24", urgency: "High" },
  { issue: "Slack Fill Detected", premise: "Local Kirana", time: "11:20", date: "Oct 24", urgency: "Medium" },
];

const OFFICERS = [
  { name: "Officer A. K. Sharma", initials: "AKS", role: "Legal Metrology Officer", done: 12, total: 14, zone: "South Mumbai / HQ", status: "Active", accuracy: "98%" },
  { name: "Priya Desai", initials: "PD", role: "Inspector", done: 9, total: 10, zone: "Powai", status: "Active", accuracy: "95%" },
  { name: "Rahul Singh", initials: "RS", role: "Inspector", done: 2, total: 8, zone: "Navi Mumbai", status: "Offline", accuracy: "91%" },
  { name: "Vikram Malhotra", initials: "VM", role: "Lead Auditor", done: 15, total: 15, zone: "Thane", status: "Active", accuracy: "99%" },
];

const REPORTS = [
  { id: "REP-9921", title: "Q3 Compliance Summary", type: "Quarterly Audit", date: "2026-09-01", size: "2.4 MB" },
  { id: "REP-9922", title: "Retail Chains Violation Metrics", type: "Targeted Analytics", date: "2026-09-15", size: "1.1 MB" },
  { id: "REP-9923", title: "Packaged Foods Sector 4", type: "Sector Report", date: "2026-09-22", size: "3.5 MB" },
];

// Animation Variants
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1 } }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
};

export default function SupervisorDashboard() {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddOfficerOpen, setIsAddOfficerOpen] = useState(false);
  const [isAssignCaseOpen, setIsAssignCaseOpen] = useState(false);
  const [isCreateCaseOpen, setIsCreateCaseOpen] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<string | null>(null);
  const [viewCaseData, setViewCaseData] = useState<any>(null);
  const [reviewCaseData, setReviewCaseData] = useState<any>(null);
  const [selectedViewImgIdx, setSelectedViewImgIdx] = useState(0);
  const [selectedReviewImgIdx, setSelectedReviewImgIdx] = useState(0);
  const [noticeModalData, setNoticeModalData] = useState<any>(null);
  const [noticeCopied, setNoticeCopied] = useState(false);
  const [supervisorToast, setSupervisorToast] = useState<{ show: boolean; message: string; type: "success" | "error" }>({ show: false, message: "", type: "success" });
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [supervisorNotifs, setSupervisorNotifs] = useState<any[]>([]);
  const [unreadSupervisorCount, setUnreadSupervisorCount] = useState(0);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [inspections, setInspections] = useState<any[]>([]);

  // Chatbot state
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([
    {
      role: "assistant",
      content: "Hello Supervisor. I am PackWise Legal Metrology AI assistant powered by Groq LLaMA 3.3. How can I assist with statutory rules, compliance queries, or penalty guidelines today?"
    }
  ]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const handleSendChat = async (presetText?: string) => {
    const textToSend = presetText || chatInput;
    if (!textToSend || !textToSend.trim() || isChatLoading) return;

    const newMessages = [...chatMessages, { role: "user" as const, content: textToSend.trim() }];
    setChatMessages(newMessages);
    if (!presetText) setChatInput("");
    setIsChatLoading(true);

    try {
      const response = await api.sendChatMessage(
        newMessages.map(m => ({ role: m.role, content: m.content }))
      );
      setChatMessages(prev => [...prev, { role: "assistant", content: response.reply || "Statutory analysis completed." }]);
    } catch (err: any) {
      console.error("Chat failed:", err);
      setChatMessages(prev => [...prev, { 
        role: "assistant", 
        content: "I encountered an issue connecting to the AI inference service. Please check your connection or Groq API configuration." 
      }]);
    } finally {
      setIsChatLoading(false);
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  };

  // Dynamic flagged violations derived from inspections
  const dynamicViolations = inspections
    .filter(i => i.status === "Flagged" || (i.violations && i.violations.length > 0))
    .flatMap(i => {
      if (i.violations && i.violations.length > 0) {
        return i.violations.map((v: any) => ({
          issue: v.message || v.rule_name || v.title || "Statutory Non-Compliance",
          premise: i.premise,
          time: i.time,
          date: i.date,
          urgency: v.severity === "CRITICAL" || v.severity === "HIGH" ? "High" : "Medium",
          caseData: i
        }));
      }
      return [{
        issue: i.violationsReason || "Statutory Non-Compliance Detected",
        premise: i.premise,
        time: i.time,
        date: i.date,
        urgency: "High",
        caseData: i
      }];
    });

  const displayViolations = dynamicViolations.length > 0 ? dynamicViolations : VIOLATIONS.map(v => ({
    ...v,
    caseData: inspections.find(i => i.premise === v.premise) || inspections[0]
  }));

  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    setMounted(true);
    const role = localStorage.getItem("userRole");
    if (!role || (role !== "supervisor" && role !== "admin")) {
      window.location.href = "/login";
      return;
    }
    setIsAuthenticated(true);
    setLoading(true);
    api.getInspections().then(res => {
      if (res && res.length > 0) {
        setInspections(res.map((r) => {
          const comp = r.compliance_result as any;
          let mappedStatus = "Pending";
          if (r.status === "COMPLETED") {
             if (comp?.status === "FAIL" || comp?.verdict === "non_compliant") mappedStatus = "Flagged";
             else mappedStatus = "Approved";
          }
          const bName = (r.product_data as any)?.metrology?.brand_name;
          const gName = (r.product_data as any)?.metrology?.generic_name_of_commodity;
          const bVal = (bName && typeof bName === 'object' && 'value' in bName) ? bName.value : (bName || '');
          const gVal = (gName && typeof gName === 'object' && 'value' in gName) ? gName.value : (gName || '');

          const rawImgs = r.images || [];
          const allImages = rawImgs.map((img: any, idx: number) => {
            const rawPath = img.storage_path || img.image_url || img;
            const sideName = img.side || (idx === 0 ? "Front Label" : idx === 1 ? "Back Label" : `Side Panel ${idx}`);
            return {
              storage_path: rawPath,
              url: getMediaUrl(rawPath),
              side: sideName
            };
          });
          const rawImg = r.images?.[0]?.storage_path;
          const imgPath = allImages[0]?.url || (rawImg ? getMediaUrl(rawImg) : null);

          const violationsList = comp?.violations || [];
          const violationsReason = violationsList.length > 0
            ? violationsList.map((v: any) => v.message || v.rule_name || v.title).join(". ")
            : comp?.status === "FAIL" || comp?.verdict === "non_compliant"
              ? "Non-compliance detected under Legal Metrology (Packaged Commodities) Rules."
              : "All statutory declarations verified compliant.";

          return {
            id: r.id.slice(0, 8).toUpperCase(),
            fullId: r.id,
            officer: "Officer A. K. Sharma",
            initials: "AKS",
            role: "Legal Metrology Officer",
            premise: bVal || gVal || "Product Scan",
            status: mappedStatus,
            time: new Date(r.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
            type: "AI Metrology Audit",
            date: new Date(r.created_at).toLocaleDateString(),
            imageUrl: imgPath || null,
            images: allImages,
            violations: violationsList,
            violationsReason: violationsReason,
            complianceScore: comp?.score ? Math.round(comp.score) : (mappedStatus === "Approved" ? 100 : 65),
            productData: r.product_data
          };
        }));
      } else {
        setInspections(INSPECTIONS);
      }
    }).catch(err => {
      console.log("Falling back to mock inspections", err);
      setInspections(INSPECTIONS);
    }).finally(() => {
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (inspections && inspections.length > 0) {
      const generated = inspections.slice(0, 8).map((item: any) => {
        const isFlagged = item.status === "Flagged" || item.status === "Failed" || item.status === "Notice Issued";
        const isApproved = item.status === "Approved";
        return {
          id: item.fullId || item.id,
          title: item.status === "Notice Issued" ? `Notice Issued: #${item.id}` : isFlagged ? `Violation Flagged: #${item.id}` : isApproved ? `Audit Verified: #${item.id}` : `New Metrology Audit: #${item.id}`,
          desc: item.status === "Notice Issued"
            ? `Official statutory show cause notice was issued for ${item.premise}.`
            : isFlagged
            ? `Officer A. K. Sharma flagged ${item.premise}: ${item.violations?.[0] || 'Non-compliance detected under Rule 6'}.`
            : isApproved
            ? `Officer A. K. Sharma signed off inspection at ${item.premise}.`
            : `Metrology audit submitted at ${item.premise} — Pending supervisor review.`,
          time: item.time || "Today",
          read: isApproved,
          type: isFlagged ? "critical" : isApproved ? "success" : "pending",
          caseItem: item
        };
      });
      setSupervisorNotifs(generated);
      setUnreadSupervisorCount(generated.filter(n => !n.read).length);
    } else {
      const defaultNotifs = [
        {
          id: "s-1",
          title: "Violation Flagged: #INS-003",
          desc: "Officer A. K. Sharma flagged Croma Electronics: Missing Country of Origin.",
          time: "1h ago",
          read: false,
          type: "critical"
        },
        {
          id: "s-2",
          title: "Field Scan Submitted: #INS-001",
          desc: "Officer A. K. Sharma completed statutory audit at Reliance Smart Point.",
          time: "2h ago",
          read: false,
          type: "pending"
        },
        {
          id: "s-3",
          title: "Daily Metrology Summary",
          desc: "14 officers active in field. 92% overall compliance rate recorded today.",
          time: "3h ago",
          read: true,
          type: "success"
        }
      ];
      setSupervisorNotifs(defaultNotifs);
      setUnreadSupervisorCount(2);
    }
  }, [inspections]);

  // Handlers for real Supervisor Decision actions
  const handleSupervisorSignOff = async (caseItem: any) => {
    if (!caseItem) return;
    const targetId = caseItem.fullId || caseItem.id;
    try {
      await api.submitSupervisorDecision(targetId, {
        decision: "APPROVE",
        notes: "Supervisor reviewed and signed off on statutory compliance declarations."
      });
    } catch (err) {
      console.error("Supervisor approval failed:", err);
    }
    setInspections(prev => prev.map(item => 
      (item.id === caseItem.id || item.fullId === caseItem.fullId) 
        ? { ...item, status: "Approved" } 
        : item
    ));
    setViewCaseData(null);
    setSupervisorToast({ show: true, message: `Case #${caseItem.id} approved & signed off successfully.`, type: "success" });
    setTimeout(() => setSupervisorToast({ show: false, message: "", type: "success" }), 5000);
  };

  const handleDismissOverride = async (caseItem: any) => {
    if (!caseItem) return;
    const targetId = caseItem.fullId || caseItem.id;
    try {
      await api.submitSupervisorDecision(targetId, {
        decision: "DISMISS",
        notes: "Supervisor dismissed violation flags after comprehensive manual review."
      });
    } catch (err) {
      console.error("Supervisor dismissal failed:", err);
    }
    setInspections(prev => prev.map(item => 
      (item.id === caseItem.id || item.fullId === caseItem.fullId) 
        ? { ...item, status: "Approved" } 
        : item
    ));
    setReviewCaseData(null);
    setSupervisorToast({ show: true, message: `Violation flags dismissed for Case #${caseItem.id}.`, type: "success" });
    setTimeout(() => setSupervisorToast({ show: false, message: "", type: "success" }), 5000);
  };

  const handleIssueNotice = async (caseItem: any) => {
    if (!caseItem) return;
    const targetId = caseItem.fullId || caseItem.id;
    
    // Construct rich statutory notice draft
    const brand = caseItem.productData?.metrology?.brand_name;
    const brandVal = typeof brand === 'object' && brand !== null ? brand.value : (brand || caseItem.premise || "Packaged Product Manufacturer / Packer");
    const commodity = caseItem.productData?.metrology?.generic_name_of_commodity;
    const commVal = typeof commodity === 'object' && commodity !== null ? commodity.value : (commodity || "Packaged Commodity");
    const violationsText = caseItem.violationsReason || "Statutory Non-Compliance detected under Legal Metrology Rules, 2011.";
    const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const noticeRef = `LMO/NOT/${caseItem.id}/${new Date().getFullYear()}`;

    const noticeDraft = `OFFICIAL STATUTORY NOTICE UNDER SECTION 36(1)
LEGAL METROLOGY ACT, 2009 & PCR RULES 2011
DIRECTORATE OF LEGAL METROLOGY, GOVERNMENT OF MAHARASHTRA

Ref No: ${noticeRef}
Date: ${dateStr}

TO:
M/s ${brandVal}
Premises: ${caseItem.premise}

SUBJECT: STATUTORY SHOW CAUSE NOTICE FOR VIOLATIONS DETECTED UNDER PCR 2011 (CASE ID: ${caseItem.id})

WHEREAS on ${caseItem.date} at ${caseItem.time}, an authorized statutory inspection of the packaged commodity "${commVal}" was performed under the Legal Metrology Act, 2009 and Legal Metrology (Packaged Commodities) Rules, 2011.

WHEREAS upon automated forensic inspection, the following non-compliance was recorded and digitally certified:
- Violations: ${violationsText}
- Statutory Violation: Rule 6(1) / Rule 9 and Section 36(1) of Legal Metrology Act, 2009.

NOW, THEREFORE, YOU ARE HEREBY CALLED UPON to show cause in writing within seven (7) days of receipt of this notice as to why penal proceedings under Section 36 of the Legal Metrology Act, 2009 should not be initiated against you.

Issued By Order,
Supervising Legal Metrology Officer
Government of Maharashtra / PackWise Central Metrology Command`;

    try {
      await api.submitSupervisorDecision(targetId, {
        decision: "ISSUE_NOTICE",
        notes: `Statutory Show Cause Notice issued (${noticeRef}) under Legal Metrology (Packaged Commodities) Rules, 2011.`
      });
    } catch (err) {
      console.error("Supervisor legal notice failed:", err);
    }

    setInspections(prev => prev.map(item => 
      (item.id === caseItem.id || item.fullId === caseItem.fullId) 
        ? { ...item, status: "Notice Issued" } 
        : item
    ));

    setReviewCaseData(null);
    setNoticeModalData({
      ref: noticeRef,
      caseId: caseItem.id,
      premise: caseItem.premise,
      brand: brandVal,
      date: dateStr,
      draft: noticeDraft
    });
    setSupervisorToast({ show: true, message: `Legal Show Cause Notice (${noticeRef}) issued successfully!`, type: "success" });
    setTimeout(() => setSupervisorToast({ show: false, message: "", type: "success" }), 6000);
  };

  const handleConfirmAssignment = async () => {
    if (!selectedAssignee) return;
    const off = OFFICERS.find(o => o.initials === selectedAssignee);
    const officerName = off ? off.name : "Field Officer";
    const officerRole = off ? off.role : "Senior Officer";

    const targetCase = reviewCaseData || inspections.find(i => i.officer === "Unassigned") || inspections[0];
    if (targetCase) {
      const targetId = targetCase.fullId || targetCase.id;
      try {
        await api.submitSupervisorDecision(targetId, {
          decision: "ASSIGN",
          assigned_officer: officerName,
          assigned_officer_role: officerRole,
          notes: `Assigned to ${officerName} (${officerRole}) for field audit.`
        });
      } catch (err) {
        console.error("Supervisor assignment failed:", err);
      }

      setInspections(prev => prev.map(item => 
        (item.id === targetCase.id || item.fullId === targetCase.fullId)
          ? { ...item, officer: officerName, initials: selectedAssignee, role: officerRole, status: "Pending" }
          : item
      ));
    }
    setIsAssignCaseOpen(false);
    setSelectedAssignee(null);
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  const q = searchQuery.toLowerCase();
  const matchedInspections = q.length > 1 ? inspections.filter(i =>
    i.id.toLowerCase().includes(q) || i.officer.toLowerCase().includes(q) || i.premise.toLowerCase().includes(q) || i.status.toLowerCase().includes(q)
  ) : [];
  const matchedOfficers = q.length > 1 ? OFFICERS.filter(o =>
    o.name.toLowerCase().includes(q) || o.role.toLowerCase().includes(q) || o.zone.toLowerCase().includes(q) || o.status.toLowerCase().includes(q)
  ) : [];
  const matchedReports = q.length > 1 ? REPORTS.filter(r =>
    r.title.toLowerCase().includes(q) || r.type.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)
  ) : [];
  const hasResults = matchedInspections.length > 0 || matchedOfficers.length > 0 || matchedReports.length > 0;

  // --- TAB RENDERERS ---

  const renderDashboard = () => {
    if (loading && inspections.length === 0) {
      return (
        <div className="flex flex-col gap-6 animate-pulse" key="dashboard-loading">
          {/* Recent Inspections Skeleton */}
          <div style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "32px" }}>
            <div className="flex justify-between items-center mb-8">
              <div className="h-7 w-48 bg-[var(--line)] rounded-lg" />
              <div className="flex gap-3">
                <div className="h-8 w-24 bg-[var(--bg)] border border-[var(--line)] rounded-full" />
                <div className="h-8 w-24 bg-[var(--bg)] border border-[var(--line)] rounded-full" />
              </div>
            </div>
            <div className="flex flex-col gap-4">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="flex items-center justify-between p-4 bg-[var(--bg)] rounded-2xl border border-[var(--line)]">
                  <div className="flex items-center gap-4 w-[30%]">
                    <div className="w-10 h-10 rounded-full bg-[var(--line)]" />
                    <div className="space-y-2">
                      <div className="h-4 w-28 bg-[var(--line)] rounded" />
                      <div className="h-3 w-20 bg-[var(--line)] rounded" />
                    </div>
                  </div>
                  <div className="h-4 w-36 bg-[var(--line)] rounded w-[25%]" />
                  <div className="h-3 w-28 bg-[var(--line)] rounded w-[15%]" />
                  <div className="h-6 w-20 bg-[var(--line)] rounded-full w-[15%]" />
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Row Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[var(--card)] rounded-3xl border border-[var(--line)] p-8 space-y-4">
              <div className="h-6 w-44 bg-[var(--line)] rounded-lg mb-6" />
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 bg-[var(--bg)] rounded-2xl border border-[var(--line)]" />
              ))}
            </div>
            <div className="lg:col-span-5 bg-[var(--card)] rounded-3xl border border-[var(--line)] p-8 space-y-4">
              <div className="h-6 w-44 bg-[var(--line)] rounded-lg mb-6" />
              <div className="h-44 bg-[var(--bg)] rounded-2xl border border-[var(--line)]" />
            </div>
          </div>
        </div>
      );
    }

    return (
      <motion.div variants={containerVariants} initial="hidden" animate="show" style={{ display: "flex", flexDirection: "column", gap: "24px" }} key="dashboard">
      {/* Large Top Widget: Recent Inspections */}
      <motion.section variants={itemVariants} style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "clamp(16px, 2.5vw, 32px)", boxShadow: "var(--shadow-sm)" }}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h2 style={{ fontFamily: "var(--display)", fontSize: "clamp(20px, 3vw, 24px)", fontWeight: 800, color: "var(--ink)", margin: 0, letterSpacing: "-0.02em" }}>Recent Inspections</h2>
            <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "var(--muted)" }}>Live field audits and statutory compliance declarations.</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3 items-center w-full sm:w-auto">
            <button 
              onClick={() => setActiveTab("Cases")} 
              style={{ 
                display: "flex", 
                alignItems: "center", 
                gap: "8px", 
                padding: "8px 16px", 
                borderRadius: "100px", 
                border: "1px solid var(--orange)", 
                background: "rgba(255,87,34,0.08)", 
                color: "var(--orange)", 
                fontSize: 12, 
                fontWeight: 700, 
                cursor: "pointer",
                transition: "all 0.2s"
              }}
              className="hover:scale-105"
            >
              <Scale size={14} /> Cases Section →
            </button>
            <button data-coming-soon="Inspection Date Range Filter" style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "100px", border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", fontSize: 12, fontWeight: 500, cursor: "pointer" }}>
              Today <ChevronDown size={13} />
            </button>
            <button data-coming-soon="Statutory Category Filters" style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "100px", border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", fontSize: 12, fontWeight: 500, cursor: "pointer" }}>
              <Filter size={13} /> Filter
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {inspections.slice(0, 5).map((ins, i) => (
            <motion.div 
              key={ins.id} 
              whileHover={{ scale: 1.01 }} 
              onClick={() => {
                if (ins.status === "Flagged" || ins.status === "Notice Issued") {
                  setReviewCaseData(ins);
                } else {
                  setViewCaseData(ins);
                }
                setActiveTab("Cases");
              }}
              style={{ background: "var(--bg)", borderRadius: "16px", border: "1px solid var(--line)", cursor: "pointer" }}
              className="p-3 sm:p-4 transition-all"
            >
              {/* Desktop Layout */}
              <div className="hidden md:flex items-center justify-between">
                <div style={{ display: "flex", alignItems: "center", gap: "16px", width: "30%" }}>
                  <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700 }}>
                    {ins.initials}
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--ink)" }}>{ins.officer}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>{ins.role}</div>
                  </div>
                </div>
                <div style={{ width: "25%", fontSize: 14, color: "var(--ink)", fontWeight: 500 }}>{ins.premise}</div>
                <div style={{ width: "15%", fontSize: 13, color: "var(--muted)" }}>{ins.time} • {ins.type}</div>
                <div style={{ width: "15%", display: "flex", justifyContent: "flex-end" }}>
                  {ins.status === "Approved" && (
                    <span 
                      onClick={(e) => { e.stopPropagation(); setViewCaseData(ins); setActiveTab("Cases"); }}
                      style={{ border: "1px solid rgba(22, 163, 74, 0.3)", color: "#16a34a", background: "rgba(22, 163, 74, 0.05)", padding: "6px 16px", borderRadius: "100px", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}
                    >
                      Clear
                    </span>
                  )}
                  {(ins.status === "Flagged" || ins.status === "Notice Issued") && (
                    <span 
                      onClick={(e) => { e.stopPropagation(); setReviewCaseData(ins); setActiveTab("Cases"); }}
                      style={{ border: "1px solid rgba(255, 37, 0, 0.3)", color: "var(--orange)", background: "rgba(255, 37, 0, 0.05)", padding: "6px 16px", borderRadius: "100px", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}
                    >
                      {ins.status === "Notice Issued" ? "Notice Issued" : "Flagged"}
                    </span>
                  )}
                  {ins.status === "Pending" && (
                    <span 
                      onClick={(e) => { e.stopPropagation(); setViewCaseData(ins); setActiveTab("Cases"); }}
                      style={{ border: "1px solid rgba(139, 92, 246, 0.3)", color: "#8b5cf6", background: "rgba(139, 92, 246, 0.05)", padding: "6px 16px", borderRadius: "100px", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}
                    >
                      Processing
                    </span>
                  )}
                </div>
              </div>

              {/* Mobile Layout */}
              <div className="flex md:hidden flex-col gap-2">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700 }}>
                      {ins.initials}
                    </div>
                    <span className="font-bold text-xs text-[var(--ink)]">{ins.officer}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${ins.status === "Approved" ? "bg-emerald-500/10 text-emerald-600" : (ins.status === "Flagged" || ins.status === "Notice Issued") ? "bg-red-500/10 text-red-500" : "bg-purple-500/10 text-purple-600"}`}>
                    {ins.status}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-[var(--muted)]">
                  <span className="font-medium text-[var(--ink)]">{ins.premise}</span>
                  <span>{ins.time}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Responsive Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Col 1: Flagged Violations */}
        <motion.section variants={itemVariants} className="lg:col-span-4" style={{ background: "var(--card)", borderRadius: "24px", padding: "24px", border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <h3 style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 700, color: "var(--ink)", margin: 0 }}>Flagged Violations</h3>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--orange)", cursor: "pointer" }} onClick={() => setActiveTab("Cases")}>View all</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", flex: 1, overflowY: "auto", maxHeight: 420 }}>
            {displayViolations.slice(0, 5).map((v, i) => (
              <motion.div 
                whileHover={{ scale: 1.02 }} 
                key={i} 
                onClick={() => {
                  if (v.caseData) setReviewCaseData(v.caseData);
                }}
                style={{ 
                  background: v.urgency === "High" ? "rgba(255, 37, 0, 0.04)" : "var(--bg)", 
                  padding: "16px", 
                  borderRadius: "16px", 
                  border: v.urgency === "High" ? "1px solid rgba(255, 37, 0, 0.2)" : "1px solid var(--line)",
                  cursor: "pointer"
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: v.urgency === "High" ? "var(--orange)" : "var(--ink)", marginBottom: 4 }}>{v.issue}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>{v.premise}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 4, background: "var(--card)", border: "1px solid var(--line)", padding: "4px 8px", borderRadius: "100px", fontSize: 11, fontWeight: 600, color: "var(--ink)" }}>
                    <AlertTriangle size={12} color="var(--orange)" /> {v.time}
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 4, background: "var(--card)", border: "1px solid var(--line)", padding: "4px 8px", borderRadius: "100px", fontSize: 11, fontWeight: 600, color: "var(--ink)" }}>
                    {v.date}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Col 2: Active Officers */}
        <motion.section variants={itemVariants} className="lg:col-span-4" style={{ background: "var(--card)", borderRadius: "24px", padding: "24px", border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <h3 style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 700, color: "var(--ink)", margin: 0 }}>Active Officers</h3>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)", cursor: "pointer" }} onClick={() => setActiveTab("Officers")}>View all</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            {OFFICERS.slice(0, 4).map((off, i) => (
              <motion.div whileHover={{ y: -4 }} key={i} style={{ background: "var(--bg)", border: "1px solid var(--line)", padding: "16px", borderRadius: "16px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, marginBottom: 12 }}>{off.initials}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{off.name}</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 16 }}>{off.role}</div>
                <div style={{ background: "var(--card)", border: "1px solid var(--line)", padding: "4px 8px", borderRadius: "100px", fontSize: 10, fontWeight: 600, color: "var(--muted)", width: "100%" }}>{off.done}/{off.total} tasks done</div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Col 3: Groq-Powered AI Assistant */}
        <motion.section variants={itemVariants} className="lg:col-span-4" style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "24px", display: "flex", flexDirection: "column", boxShadow: "var(--shadow-sm)", position: "relative", overflow: "hidden", maxHeight: 520 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: "50%", background: "linear-gradient(135deg, #a5b4fc 0%, #6366f1 100%)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 15px rgba(99, 102, 241, 0.3)" }}>
                <Sparkles size={18} color="#fff" />
              </div>
              <div>
                <h3 style={{ fontFamily: "var(--display)", fontSize: 16, fontWeight: 800, color: "var(--ink)", margin: 0 }}>PackWise AI</h3>
                <span style={{ fontSize: 11, color: "#6366f1", fontWeight: 700 }}>Groq LLaMA 3.3 Engine</span>
              </div>
            </div>
            <span style={{ fontSize: 10, fontWeight: 800, padding: "3px 8px", borderRadius: 100, background: "rgba(99,102,241,0.1)", color: "#6366f1" }}>Active</span>
          </div>

          {/* Quick Query Chips */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "12px" }}>
            <span style={{ padding: "4px 10px", borderRadius: "100px", border: "1px solid var(--line)", background: "var(--bg)", fontSize: 11, fontWeight: 600, color: "var(--ink)", cursor: "pointer" }} onClick={() => handleSendChat("Summarize current weekly statutory compliance audit trends.")}>Weekly Report</span>
            <span style={{ padding: "4px 10px", borderRadius: "100px", border: "1px solid var(--line)", background: "var(--bg)", fontSize: 11, fontWeight: 600, color: "var(--ink)", cursor: "pointer" }} onClick={() => handleSendChat("Explain penalties under Section 36 of Legal Metrology Act.")}>Section 36 Fines</span>
            <span style={{ padding: "4px 10px", borderRadius: "100px", border: "1px solid var(--line)", background: "var(--bg)", fontSize: 11, fontWeight: 600, color: "var(--ink)", cursor: "pointer" }} onClick={() => handleSendChat("List all Rule 6(1) mandatory package declarations.")}>Rule 6(1) Declarations</span>
          </div>

          {/* Messages Stream */}
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px", padding: "10px", background: "var(--bg)", borderRadius: "16px", border: "1px solid var(--line)", marginBottom: "12px", minHeight: 180, maxHeight: 220 }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{ 
                  maxWidth: "90%", 
                  padding: "10px 14px", 
                  borderRadius: msg.role === "user" ? "14px 14px 2px 14px" : "14px 14px 14px 2px", 
                  background: msg.role === "user" ? "var(--ink)" : "var(--card)", 
                  color: msg.role === "user" ? "var(--bg)" : "var(--ink)", 
                  fontSize: 12, 
                  lineHeight: 1.5,
                  boxShadow: "var(--shadow-sm)",
                  border: msg.role === "user" ? "none" : "1px solid var(--line)",
                  whiteSpace: "pre-wrap"
                }}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isChatLoading && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", background: "var(--card)", borderRadius: "12px", width: "fit-content", border: "1px solid var(--line)" }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#6366f1", animation: "pulse 1s infinite" }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>Analyzing statutory rules on Groq...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div style={{ width: "100%", background: "var(--bg)", borderRadius: "16px", padding: "8px 12px", display: "flex", alignItems: "center", gap: 8, border: "1px solid var(--line)" }}>
            <input 
              type="text" 
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
              placeholder="Ask PackWise AI statutory advisor..." 
              style={{ background: "transparent", color: "var(--ink)", border: "none", outline: "none", fontSize: 13, width: "100%", fontFamily: "var(--font)" }} 
            />
            <button 
              onClick={() => handleSendChat()}
              disabled={isChatLoading || !chatInput.trim()}
              style={{ background: chatInput.trim() ? "var(--orange)" : "var(--muted)", opacity: chatInput.trim() ? 1 : 0.5, border: "none", borderRadius: "10px", padding: "8px 12px", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: chatInput.trim() ? "pointer" : "not-allowed", transition: "0.2s" }}
            >
              <Send size={14} />
            </button>
          </div>
        </motion.section>
      </div>
    </motion.div>
    );
  };

  const renderOfficers = () => (
    <motion.div variants={containerVariants} initial="hidden" animate="show" style={{ display: "flex", flexDirection: "column", gap: "24px" }} key="officers">
      
      {/* Metrics Row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "24px" }}>
        {[ { label: "Total Officers", val: "24", col: "var(--ink)" }, { label: "Active in Field", val: "18", col: "#10b981" }, { label: "Avg Compliance Score", val: "94%", col: "var(--orange)" }, { label: "Flagged Escalations", val: "7", col: "var(--ink)" } ].map((m, i) => (
          <motion.div variants={itemVariants} key={i} style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: "24px", padding: "24px", display: "flex", flexDirection: "column", gap: "8px", boxShadow: "var(--shadow-sm)" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>{m.label}</span>
            <span style={{ fontFamily: "var(--display)", fontSize: 32, fontWeight: 800, color: m.col }}>{m.val}</span>
          </motion.div>
        ))}
      </div>

      <motion.section variants={itemVariants} style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "32px", boxShadow: "var(--shadow-sm)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "32px" }}>
          <h2 style={{ fontFamily: "var(--display)", fontSize: 24, fontWeight: 800, color: "var(--ink)", margin: 0, letterSpacing: "-0.02em" }}>Officer Directory</h2>
          <button onClick={() => setIsAddOfficerOpen(true)} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 20px", borderRadius: "100px", border: "none", background: "var(--ink)", color: "var(--bg)", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 15px rgba(0,0,0,0.1)" }}>
            <UserPlus size={16} /> Add Officer
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Header */}
          <div style={{ display: "flex", padding: "0 16px", color: "var(--muted)", fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            <div style={{ width: "30%" }}>Officer</div>
            <div style={{ width: "20%" }}>Zone</div>
            <div style={{ width: "15%" }}>Status</div>
            <div style={{ width: "15%", textAlign: "center" }}>Accuracy</div>
            <div style={{ width: "20%", textAlign: "right" }}>Inspections (Today)</div>
          </div>
          {/* Rows */}
          {OFFICERS.map((off, i) => (
            <motion.div key={i} whileHover={{ scale: 1.01 }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px", background: "var(--bg)", borderRadius: "16px", border: "1px solid var(--line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", width: "30%" }}>
                <div style={{ width: 44, height: 44, borderRadius: "50%", background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800 }}>{off.initials}</div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)" }}>{off.name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{off.role}</div>
                </div>
              </div>
              <div style={{ width: "20%", fontSize: 14, color: "var(--ink)", fontWeight: 500, display: "flex", alignItems: "center", gap: "6px" }}>
                <MapPin size={14} color="var(--muted)" /> {off.zone}
              </div>
              <div style={{ width: "15%" }}>
                <span style={{ padding: "4px 10px", borderRadius: "100px", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", border: `1px solid ${off.status === 'Active' ? 'rgba(16,185,129,0.3)' : off.status === 'In Field' ? 'rgba(245,158,11,0.3)' : 'var(--line)'}`, color: off.status === 'Active' ? '#10b981' : off.status === 'In Field' ? '#f59e0b' : 'var(--muted)', background: off.status === 'Active' ? 'rgba(16,185,129,0.05)' : off.status === 'In Field' ? 'rgba(245,158,11,0.05)' : 'var(--card)' }}>
                  {off.status}
                </span>
              </div>
              <div style={{ width: "15%", fontSize: 15, color: "var(--ink)", fontWeight: 700, textAlign: "center" }}>
                {off.accuracy}
              </div>
              <div style={{ width: "20%", display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "12px" }}>
                <div style={{ flex: 1, height: "6px", background: "var(--card)", borderRadius: "100px", overflow: "hidden", border: "1px solid var(--line)" }}>
                  <div style={{ height: "100%", width: `${(off.done / off.total) * 100}%`, background: "var(--orange)", borderRadius: "100px" }} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", width: "40px", textAlign: "right" }}>{off.done}/{off.total}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>
    </motion.div>
  );

  const renderReports = () => (
    <motion.div variants={containerVariants} initial="hidden" animate="show" style={{ display: "flex", flexDirection: "column", gap: "24px" }} key="reports">
      
      <motion.div variants={itemVariants} style={{ background: "linear-gradient(135deg, var(--card) 0%, var(--bg) 100%)", borderRadius: "24px", border: "1px solid var(--line)", padding: "40px", boxShadow: "var(--shadow-sm)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: 28, fontWeight: 800, color: "var(--ink)", margin: "0 0 8px 0", letterSpacing: "-0.02em" }}>Compliance Analytics & Reports</h2>
          <p style={{ fontSize: 15, color: "var(--muted)", margin: 0, maxWidth: "500px" }}>Generate, view, and export compliance audits across all jurisdictions. Data is synchronized in real-time from the PackWise V2 Rule Engine.</p>
        </div>
        <button 
          data-coming-soon="Custom Legal Metrology Report Builder"
          style={{ display: "flex", alignItems: "center", gap: "8px", padding: "12px 24px", borderRadius: "100px", border: "none", background: "var(--orange)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 20px rgba(255,87,34,0.3)" }}
        >
          <Sparkles size={16} /> Generate Custom Report
        </button>
      </motion.div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "24px" }}>
        
        {/* Left: Quick Stats */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <motion.div variants={itemVariants} style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "24px", boxShadow: "var(--shadow-sm)" }}>
             <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", margin: "0 0 20px 0" }}>Activity (Last 7 Days)</h3>
             <div style={{ height: "140px", display: "flex", alignItems: "flex-end", gap: "8px", justifyContent: "space-between", paddingTop: 10 }}>
               {[
                 { day: "Mon", val: 35 },
                 { day: "Tue", val: 48 },
                 { day: "Wed", val: 30 },
                 { day: "Thu", val: 65 },
                 { day: "Fri", val: 80 },
                 { day: "Sat", val: 20 },
                 { day: "Sun", val: 15 },
               ].map((d, i) => (
                 <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, flex: 1 }}>
                   <div style={{ width: "100%", height: 100, display: "flex", alignItems: "flex-end", position: "relative" }}>
                     <motion.div 
                       initial={{ height: 0 }}
                       animate={{ height: `${d.val}%` }}
                       transition={{ delay: i * 0.1, duration: 0.8, type: "spring", bounce: 0.4 }}
                       style={{ width: "100%", background: i === 4 ? "var(--orange)" : "var(--peri-ink)", opacity: i === 4 ? 1 : 0.6, borderRadius: "6px 6px 4px 4px", cursor: "pointer", transition: "opacity 0.2s" }}
                       onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
                       onMouseLeave={(e) => (e.currentTarget.style.opacity = i === 4 ? "1" : "0.6")}
                     />
                   </div>
                   <span style={{ fontSize: 11, fontWeight: 600, color: i === 4 ? "var(--ink)" : "var(--muted)" }}>{d.day}</span>
                 </div>
               ))}
             </div>
          </motion.div>

          <motion.div variants={itemVariants} style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "24px", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column" }}>
             <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", margin: "0 0 16px 0" }}>Compliance Ratio</h3>
             <div style={{ display: "flex", alignItems: "center", gap: 24, flex: 1 }}>
               <div style={{ position: "relative", width: 120, height: 120, flexShrink: 0 }}>
                 <svg viewBox="0 0 100 100" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                   {/* Background Circle */}
                   <circle cx="50" cy="50" r="40" fill="none" stroke="var(--line)" strokeWidth="12" />
                   {/* Pass Circle (85%) */}
                   <motion.circle 
                     cx="50" cy="50" r="40" fill="none" stroke="#10b981" strokeWidth="12" strokeLinecap="round"
                     strokeDasharray="251.2"
                     initial={{ strokeDashoffset: 251.2 }}
                     animate={{ strokeDashoffset: 251.2 * (1 - 0.85) }}
                     transition={{ duration: 1.5, ease: "easeOut" }}
                   />
                   {/* Fail Circle (15%) */}
                   <motion.circle 
                     cx="50" cy="50" r="40" fill="none" stroke="#ef4444" strokeWidth="12" strokeLinecap="round"
                     strokeDasharray="251.2"
                     initial={{ strokeDashoffset: 251.2 }}
                     animate={{ strokeDashoffset: 251.2 - (251.2 * 0.12) }}
                     transition={{ duration: 1.5, ease: "easeOut", delay: 0.5 }}
                     style={{ transformOrigin: "center", transform: "rotate(306deg)" }} 
                   />
                 </svg>
                 <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                   <span style={{ fontFamily: "var(--display)", fontSize: 24, fontWeight: 900, color: "var(--ink)", lineHeight: 1 }}>85%</span>
                   <span style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Pass</span>
                 </div>
               </div>
               
               <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
                 <div>
                   <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                     <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                       <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} />
                       <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>Compliant</span>
                     </div>
                     <span style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)" }}>1,248</span>
                   </div>
                   <div style={{ height: 4, background: "var(--line)", borderRadius: 4, overflow: "hidden" }}>
                     <motion.div initial={{ width: 0 }} animate={{ width: "85%" }} transition={{ duration: 1 }} style={{ height: "100%", background: "#10b981" }} />
                   </div>
                 </div>
                 <div>
                   <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                     <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                       <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }} />
                       <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>Flagged</span>
                     </div>
                     <span style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)" }}>214</span>
                   </div>
                   <div style={{ height: 4, background: "var(--line)", borderRadius: 4, overflow: "hidden" }}>
                     <motion.div initial={{ width: 0 }} animate={{ width: "15%" }} transition={{ duration: 1, delay: 0.2 }} style={{ height: "100%", background: "#ef4444" }} />
                   </div>
                 </div>
               </div>
             </div>
          </motion.div>
        </div>

        {/* Right: Reports List */}
        <motion.div variants={itemVariants} style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "32px", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
            <h3 style={{ fontSize: 20, fontFamily: "var(--display)", fontWeight: 800, color: "var(--ink)", margin: 0 }}>Available Reports</h3>
            <div style={{ display: "flex", gap: "8px" }}>
              <span data-coming-soon="PDF Report Batch Filter" style={{ padding: "6px 12px", borderRadius: "100px", border: "1px solid var(--line)", background: "var(--bg)", fontSize: 12, fontWeight: 600, color: "var(--ink)", cursor: "pointer" }}>PDF</span>
              <span data-coming-soon="CSV Export Matrix" style={{ padding: "6px 12px", borderRadius: "100px", border: "1px solid transparent", background: "transparent", fontSize: 12, fontWeight: 600, color: "var(--muted)", cursor: "pointer" }}>CSV</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1 }}>
            {REPORTS.map((rep, i) => (
              <motion.div key={i} whileHover={{ x: 4 }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px", background: "var(--bg)", borderRadius: "16px", border: "1px solid var(--line)" }}>
                <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
                  <div style={{ width: 48, height: 48, borderRadius: "12px", background: "var(--card)", color: "var(--orange)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <FileText size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", marginBottom: 4 }}>{rep.title}</div>
                    <div style={{ fontSize: 13, color: "var(--muted)", display: "flex", gap: "12px" }}>
                      <span>{rep.type}</span>
                      <span>•</span>
                      <span>{rep.date}</span>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>{rep.size}</span>
                  <button 
                    data-coming-soon={`Download ${rep.title}`}
                    style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }} 
                    className="hover:bg-[var(--ink)] hover:text-[var(--bg)] transition-colors"
                  >
                    <Download size={18} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

      </div>
    </motion.div>
  );

  const renderCases = () => {
    if (loading && inspections.length === 0) {
      return (
        <div className="flex flex-col gap-6 animate-pulse" key="cases-loading">
          <div style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "32px" }}>
            <div className="flex justify-between items-center mb-8">
              <div className="space-y-2">
                <div className="h-7 w-56 bg-[var(--line)] rounded-lg" />
                <div className="h-4 w-72 bg-[var(--line)] rounded" />
              </div>
              <div className="flex gap-3">
                <div className="h-9 w-28 bg-[var(--bg)] border border-[var(--line)] rounded-full" />
                <div className="h-9 w-36 bg-[var(--bg)] border border-[var(--line)] rounded-full" />
              </div>
            </div>
            <div className="flex flex-col gap-3">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="h-16 bg-[var(--bg)] rounded-2xl border border-[var(--line)]" />
              ))}
            </div>
          </div>
        </div>
      );
    }

    return (
      <motion.div variants={containerVariants} initial="hidden" animate="show" style={{ display: "flex", flexDirection: "column", gap: "24px" }} key="cases">
      <motion.div variants={itemVariants} style={{ background: "var(--card)", borderRadius: "24px", border: "1px solid var(--line)", padding: "32px", boxShadow: "var(--shadow-sm)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "32px" }}>
          <div>
            <h2 style={{ fontFamily: "var(--display)", fontSize: 24, fontWeight: 800, color: "var(--ink)", margin: "0 0 8px 0", letterSpacing: "-0.02em" }}>Active Cases & Inspections</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>Manage all incoming inspections and assign officers to pending tasks.</p>
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            <button onClick={() => setIsCreateCaseOpen(true)} style={{ padding: "8px 16px", borderRadius: "100px", border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, boxShadow: "var(--shadow-sm)" }}>
              <span style={{ fontSize: 16 }}>+</span> New Case
            </button>
            <button data-coming-soon="Status Filter Matrix" style={{ padding: "8px 16px", borderRadius: "100px", border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>All Status</button>
            {inspections.some(i => i.officer === "Unassigned") && (
              <button onClick={() => { setIsAssignCaseOpen(true); setSelectedAssignee(null); }} style={{ padding: "8px 16px", borderRadius: "100px", border: "none", background: "var(--ink)", color: "var(--bg)", fontSize: 13, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }}>Assign Open Cases</button>
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {/* Header */}
          <div style={{ display: "flex", padding: "0 16px", color: "var(--muted)", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            <div style={{ width: "15%" }}>Case ID</div>
            <div style={{ width: "25%" }}>Premise / Date</div>
            <div style={{ width: "20%" }}>Type</div>
            <div style={{ width: "20%" }}>Assigned Officer</div>
            <div style={{ width: "10%" }}>Status</div>
            <div style={{ width: "10%", textAlign: "right" }}>Action</div>
          </div>
          
          {/* Rows */}
          {inspections.map((ins, i) => (
            <motion.div key={i} whileHover={{ scale: 1.01 }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px", background: ins.status === "Flagged" ? "rgba(255,87,34,0.03)" : "var(--bg)", borderRadius: "16px", border: `1px solid ${ins.status === "Flagged" ? "rgba(255,87,34,0.2)" : "var(--line)"}` }}>
              
              <div style={{ width: "15%", fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{ins.id}</div>
              
              <div style={{ width: "25%" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{ins.premise}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <ClipboardList size={12} /> {ins.date} · {ins.time}
                </div>
              </div>

              <div style={{ width: "20%" }}>
                <span style={{ padding: "4px 10px", borderRadius: "100px", background: "var(--card)", border: "1px solid var(--line)", fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>{ins.type}</span>
              </div>

              <div style={{ width: "20%", display: "flex", alignItems: "center", gap: "10px" }}>
                {ins.officer === "Unassigned" ? (
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#f59e0b", display: "flex", alignItems: "center", gap: 6 }}>
                    <AlertTriangle size={14} /> Unassigned
                  </span>
                ) : (
                  <>
                    <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800 }}>{ins.initials}</div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{ins.officer}</div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>{ins.role}</div>
                    </div>
                  </>
                )}
              </div>

              <div style={{ width: "10%" }}>
                <span style={{ padding: "4px 10px", borderRadius: "100px", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", border: `1px solid ${ins.status === 'Approved' ? 'rgba(16,185,129,0.3)' : ins.status === 'Pending' ? 'rgba(245,158,11,0.3)' : 'rgba(255,87,34,0.3)'}`, color: ins.status === 'Approved' ? '#10b981' : ins.status === 'Pending' ? '#f59e0b' : 'var(--orange)', background: ins.status === 'Approved' ? 'rgba(16,185,129,0.05)' : ins.status === 'Pending' ? 'rgba(245,158,11,0.05)' : 'rgba(255,87,34,0.05)' }}>
                  {ins.status}
                </span>
              </div>

              <div style={{ width: "10%", display: "flex", justifyContent: "flex-end" }}>
                {ins.officer === "Unassigned" ? (
                  <button onClick={() => { setIsAssignCaseOpen(true); setSelectedAssignee(null); }} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid var(--orange)", background: "var(--orange)", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", boxShadow: "0 2px 8px rgba(255,87,34,0.2)" }}>Assign</button>
                ) : ins.status === "Flagged" ? (
                  <button onClick={() => setReviewCaseData(ins)} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 12, fontWeight: 700, cursor: "pointer", boxShadow: "var(--shadow-sm)" }}>Review</button>
                ) : (
                  <button onClick={() => setViewCaseData(ins)} style={{ padding: "6px 12px", borderRadius: "8px", border: "none", background: "transparent", color: "var(--muted)", fontSize: 12, fontWeight: 600, cursor: "pointer", textDecoration: "underline" }}>View</button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </motion.div>
    );
  };

  if (!mounted || !isAuthenticated) return null;

  return (
    <div 
      suppressHydrationWarning
      style={{ 
        background: "var(--bg)", 
        minHeight: "100vh", 
        padding: "24px", 
        display: "flex", 
        gap: "24px",
        fontFamily: "var(--font)",
        color: "var(--ink)",
        overflowX: "hidden"
      }}
    >
      
      {/* Hide Global Navbar if it exists on this route */}
      <style>{`#nav { display: none !important; }`}</style>

      {/* Floating Sidebar (Original Layout) */}
      <motion.nav 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        style={{
          width: "80px",
          background: "var(--card)",
          border: "1px solid var(--line)",
          borderRadius: "24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "32px 0",
          gap: "32px",
          boxShadow: "var(--shadow-sm)",
          zIndex: 10
        }}
      >
        {/* Logo */}
        <Link href="/" style={{ textDecoration: 'none' }} className="flex items-center justify-center">
          <div 
            style={{ 
              width: 44, 
              height: 44, 
              borderRadius: "14px", 
              overflow: "hidden", 
              display: "flex", 
              alignItems: "center", 
              justifyContent: "center", 
              cursor: "pointer",
              background: "var(--card)",
              border: "1px solid var(--line)",
              boxShadow: "0 4px 14px rgba(255,87,34,0.18)"
            }} 
            className="hover:scale-105 transition-transform"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src="/pw-logo.png" 
              alt="PackWise Logo" 
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} 
            />
          </div>
        </Link>
        
        {/* Icons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px", marginTop: "40px" }}>
          <div onClick={() => setActiveTab("Dashboard")} style={{ padding: "12px", background: activeTab === "Dashboard" ? "var(--bg)" : "transparent", borderRadius: "12px", color: activeTab === "Dashboard" ? "var(--orange)" : "var(--muted)", cursor: "pointer", transition: "0.2s" }}>
            <LayoutDashboard size={20} />
          </div>
          <div onClick={() => setActiveTab("Officers")} style={{ padding: "12px", background: activeTab === "Officers" ? "var(--bg)" : "transparent", borderRadius: "12px", color: activeTab === "Officers" ? "var(--orange)" : "var(--muted)", cursor: "pointer", transition: "0.2s" }}>
            <Users size={20} />
          </div>
          <div onClick={() => setActiveTab("Cases")} style={{ padding: "12px", background: activeTab === "Cases" ? "var(--bg)" : "transparent", borderRadius: "12px", color: activeTab === "Cases" ? "var(--orange)" : "var(--muted)", cursor: "pointer", transition: "0.2s" }}>
            <Scale size={20} />
          </div>
          <div onClick={() => setActiveTab("Reports")} style={{ padding: "12px", background: activeTab === "Reports" ? "var(--bg)" : "transparent", borderRadius: "12px", color: activeTab === "Reports" ? "var(--orange)" : "var(--muted)", cursor: "pointer", transition: "0.2s" }}>
            <FileText size={20} />
          </div>
        </div>
      </motion.nav>

      {/* Main Content Area */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", gap: "24px", overflowY: "auto" }}>
        
        {/* Top Floating Navbar (Original Layout) */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", position: "relative", zIndex: 20 }}
        >
          <div style={{ display: "flex", gap: "12px" }}>
            <div style={{ display: "flex", background: "var(--card)", padding: "6px", borderRadius: "100px", border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)" }}>
              {["Dashboard", "Officers", "Cases", "Reports"].map((tab) => (
                <button 
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  style={{ 
                    padding: "8px 20px", 
                    borderRadius: "100px", 
                    border: "none", 
                    background: activeTab === tab ? "var(--ink)" : "transparent", 
                    color: activeTab === tab ? "var(--bg)" : "var(--muted)", 
                    fontWeight: activeTab === tab ? 600 : 500, 
                    fontSize: 13,
                    cursor: "pointer",
                    transition: "all 0.2s"
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>
            
            {/* Global Live Search Bar */}
            <div ref={searchRef} style={{ position: "relative" }}>
              <motion.div
                animate={{ width: searchOpen ? 320 : 44 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                style={{ 
                  height: 44, 
                  background: "var(--card)", 
                  borderRadius: 100, 
                  border: `1px solid ${searchOpen ? "var(--orange)" : "var(--line)"}`, 
                  display: "flex", 
                  alignItems: "center", 
                  overflow: "hidden", 
                  boxShadow: searchOpen ? "0 0 0 3px rgba(255,87,34,0.1)" : "var(--shadow-sm)", 
                  transition: "border-color 0.2s, box-shadow 0.2s" 
                }}
              >
                <button
                  onClick={() => setSearchOpen(true)}
                  style={{ width: 44, height: 44, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", color: searchOpen ? "var(--orange)" : "var(--muted)" }}
                >
                  <Search size={18} />
                </button>
                <input
                  ref={inputRef}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => { if (e.key === "Escape") { setSearchOpen(false); setSearchQuery(""); } }}
                  placeholder="Search cases, officers, reports..."
                  style={{ flex: 1, border: "none", background: "transparent", outline: "none", fontSize: 13, fontWeight: 500, color: "var(--ink)", fontFamily: "var(--font)", paddingRight: 8 }}
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery("")} style={{ width: 30, height: 30, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", color: "var(--muted)", marginRight: 6 }}>
                    <X size={13} />
                  </button>
                )}
              </motion.div>

              {/* Search Results Dropdown Panel */}
              <AnimatePresence>
                {searchOpen && searchQuery.length > 1 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    style={{ position: "absolute", top: "calc(100% + 10px)", left: 0, width: 420, background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20, boxShadow: "0 20px 60px -10px rgba(0,0,0,0.15)", zIndex: 100, overflow: "hidden" }}
                  >
                    {!hasResults ? (
                      <div style={{ padding: 28, textAlign: "center", color: "var(--muted)", fontSize: 13, fontWeight: 600 }}>No results for &ldquo;{searchQuery}&rdquo;</div>
                    ) : (
                      <div style={{ maxHeight: 440, overflowY: "auto", paddingBottom: 8 }}>
                        
                        {/* Inspections Results */}
                        {matchedInspections.length > 0 && (
                          <>
                            <div style={{ padding: "16px 16px 8px", fontSize: 10, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", display: "flex", alignItems: "center", gap: 6 }}>
                              <ClipboardList size={12} /> Cases & Inspections
                            </div>
                            {matchedInspections.map(ins => (
                              <div key={ins.id}
                                onClick={() => { setActiveTab("Dashboard"); setSearchOpen(false); setSearchQuery(""); }}
                                style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}
                                onMouseEnter={e => (e.currentTarget.style.background = "var(--bg)")}
                                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                              >
                                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--bg)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, flexShrink: 0, color: "var(--ink)" }}>{ins.initials}</div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{ins.officer} <span style={{ color: "var(--muted)", fontWeight: 500 }}>· {ins.id}</span></div>
                                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{ins.premise} · {ins.time}</div>
                                </div>
                                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: ins.status === "Flagged" ? "rgba(255,87,34,0.1)" : ins.status === "Approved" ? "rgba(16,185,129,0.1)" : "rgba(139,92,246,0.1)", color: ins.status === "Flagged" ? "var(--orange)" : ins.status === "Approved" ? "#10b981" : "#8b5cf6" }}>{ins.status}</span>
                              </div>
                            ))}
                          </>
                        )}

                        {/* Officers Results */}
                        {matchedOfficers.length > 0 && (
                          <div style={{ borderTop: matchedInspections.length > 0 ? "1px solid var(--line)" : "none", marginTop: matchedInspections.length > 0 ? 8 : 0 }}>
                            <div style={{ padding: "16px 16px 8px", fontSize: 10, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", display: "flex", alignItems: "center", gap: 6 }}>
                              <Users size={12} /> Officers Directory
                            </div>
                            {matchedOfficers.map(off => (
                              <div key={off.name}
                                onClick={() => { setActiveTab("Officers"); setSearchOpen(false); setSearchQuery(""); }}
                                style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}
                                onMouseEnter={e => (e.currentTarget.style.background = "var(--bg)")}
                                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                              >
                                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--orange)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, color: "#fff", flexShrink: 0 }}>{off.initials}</div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{off.name}</div>
                                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{off.role} · {off.zone}</div>
                                </div>
                                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: off.status === "Active" ? "rgba(16,185,129,0.1)" : off.status === "In Field" ? "rgba(245,158,11,0.1)" : "var(--bg)", color: off.status === "Active" ? "#10b981" : off.status === "In Field" ? "#f59e0b" : "var(--muted)" }}>{off.status}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Reports Results */}
                        {matchedReports.length > 0 && (
                          <div style={{ borderTop: (matchedInspections.length > 0 || matchedOfficers.length > 0) ? "1px solid var(--line)" : "none", marginTop: (matchedInspections.length > 0 || matchedOfficers.length > 0) ? 8 : 0 }}>
                            <div style={{ padding: "16px 16px 8px", fontSize: 10, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", display: "flex", alignItems: "center", gap: 6 }}>
                              <FileText size={12} /> Compliance Reports
                            </div>
                            {matchedReports.map(rep => (
                              <div key={rep.id}
                                onClick={() => { setActiveTab("Reports"); setSearchOpen(false); setSearchQuery(""); }}
                                style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}
                                onMouseEnter={e => (e.currentTarget.style.background = "var(--bg)")}
                                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                              >
                                <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--bg)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--orange)", flexShrink: 0 }}><FileText size={16} /></div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{rep.title}</div>
                                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{rep.type} · {rep.date}</div>
                                </div>
                                <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>{rep.size}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            {/* Initials (Interactive Animated Stack) */}
            <motion.div 
              whileHover="hover"
              onClick={() => setIsAddOfficerOpen(true)}
              style={{ display: "flex", alignItems: "center", background: "var(--card)", padding: "6px 16px 6px 6px", borderRadius: "100px", border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)", cursor: "pointer" }}
            >
              <div style={{ display: "flex", marginRight: 12 }}>
                <motion.div variants={{ hover: { x: 0 } }} style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--orange)", border: "2px solid var(--card)", zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#fff" }}>PK</motion.div>
                <motion.div variants={{ hover: { x: 6 } }} style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--peri-ink)", border: "2px solid var(--card)", marginLeft: -12, zIndex: 2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#fff" }}>AS</motion.div>
                <motion.div variants={{ hover: { x: 12 } }} style={{ width: 32, height: 32, borderRadius: "50%", background: "#10b981", border: "2px solid var(--card)", marginLeft: -12, zIndex: 1, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#fff" }}>PD</motion.div>
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)", marginLeft: 6 }}>+ Add Officer</span>
            </motion.div>

            {/* Profile & Bell */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px", background: "var(--card)", padding: "6px", borderRadius: "100px", border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)" }}>
              
              {/* Account Profile */}
              <div style={{ position: "relative" }}>
                <div onClick={() => setIsAccountOpen(!isAccountOpen)} style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--orange)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "0.2s" }} className="hover:opacity-80">SV</div>
                <AnimatePresence>
                  {isAccountOpen && (
                    <motion.div initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} style={{ position: "absolute", top: 48, right: 0, width: 220, background: "var(--card)", borderRadius: 16, border: "1px solid var(--line)", boxShadow: "0 10px 40px rgba(0,0,0,0.1)", zIndex: 100, padding: 8, transformOrigin: "top right" }}>
                      <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--line)", marginBottom: 4 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>Supervisor Account</div>
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>supervisor@packwise.com</div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <button data-coming-soon="Supervisor System Settings" style={{ padding: "8px 12px", background: "transparent", border: "none", textAlign: "left", fontSize: 13, fontWeight: 600, color: "var(--ink)", borderRadius: 8, cursor: "pointer" }} className="hover:bg-[var(--bg)]">Settings</button>
                        <button onClick={() => { localStorage.clear(); window.location.href = "/login"; }} style={{ padding: "8px 12px", background: "rgba(255,87,34,0.1)", border: "none", textAlign: "left", fontSize: 13, fontWeight: 700, color: "var(--orange)", borderRadius: 8, cursor: "pointer" }} className="hover:bg-orange-500/20">Log Out</button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Notifications */}
              <div style={{ position: "relative" }}>
                <div 
                  onClick={() => setIsNotificationsOpen(!isNotificationsOpen)} 
                  style={{ width: 36, height: 36, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: isNotificationsOpen ? "var(--ink)" : "var(--muted)", background: isNotificationsOpen ? "var(--bg)" : "transparent", cursor: "pointer", position: "relative", transition: "0.2s" }} 
                  className="hover:text-[var(--ink)] hover:bg-[var(--bg)]"
                >
                  <Bell size={18} />
                  {unreadSupervisorCount > 0 && (
                    <div style={{ position: "absolute", top: 4, right: 4, minWidth: 15, height: 15, padding: "0 3px", borderRadius: 10, background: "var(--orange)", border: "2px solid var(--card)", fontSize: 8, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>
                      {unreadSupervisorCount}
                    </div>
                  )}
                </div>
                <AnimatePresence>
                  {isNotificationsOpen && (
                    <>
                      {/* Backdrop */}
                      <div 
                        onClick={() => setIsNotificationsOpen(false)} 
                        style={{ position: "fixed", inset: 0, zIndex: 90 }} 
                      />
                      <motion.div 
                        initial={{ opacity: 0, y: 10, scale: 0.95 }} 
                        animate={{ opacity: 1, y: 0, scale: 1 }} 
                        exit={{ opacity: 0, y: 10, scale: 0.95 }} 
                        style={{ position: "absolute", top: 48, right: 0, width: 360, background: "var(--card)", borderRadius: 20, border: "1px solid var(--line)", boxShadow: "0 14px 60px rgba(0,0,0,0.18)", zIndex: 100, overflow: "hidden", transformOrigin: "top right" }}
                      >
                        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg)" }}>
                          <div>
                            <span style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Supervisor Feed</span>
                            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{unreadSupervisorCount > 0 ? `${unreadSupervisorCount} unread case alert${unreadSupervisorCount > 1 ? 's' : ''}` : "All cases reviewed"}</div>
                          </div>
                          {unreadSupervisorCount > 0 && (
                            <span 
                              onClick={() => {
                                setSupervisorNotifs(prev => prev.map(n => ({ ...n, read: true })));
                                setUnreadSupervisorCount(0);
                              }}
                              style={{ fontSize: 11, fontWeight: 700, color: "var(--orange)", cursor: "pointer", background: "rgba(255,87,34,0.08)", padding: "3px 8px", borderRadius: 12 }}
                            >
                              Mark all read
                            </span>
                          )}
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", maxHeight: 380, overflowY: "auto" }}>
                          {supervisorNotifs.map((n, i) => (
                            <div 
                              key={n.id || i} 
                              onClick={() => {
                                setIsNotificationsOpen(false);
                                if (n.caseItem) {
                                  if (n.type === "critical") {
                                    setReviewCaseData(n.caseItem);
                                  } else {
                                    setViewCaseData(n.caseItem);
                                  }
                                  setActiveTab("Cases");
                                } else {
                                  setActiveTab("Cases");
                                }
                                setSupervisorNotifs(prev => prev.map(item => item.id === n.id ? { ...item, read: true } : item));
                              }}
                              style={{ padding: "14px 20px", borderBottom: i < supervisorNotifs.length - 1 ? "1px solid var(--line)" : "none", background: n.read ? "transparent" : "rgba(255,87,34,0.03)", display: "flex", gap: 14, cursor: "pointer", transition: "background 0.15s" }} 
                              className="hover:bg-[var(--bg)]"
                            >
                              <div style={{ 
                                width: 8, height: 8, borderRadius: "50%", 
                                background: n.type === "critical" ? "#ef4444" : n.type === "success" ? "#10b981" : "var(--orange)", 
                                marginTop: 6, flexShrink: 0,
                                boxShadow: !n.read ? `0 0 6px ${n.type === "critical" ? "#ef4444" : "var(--orange)"}` : "none"
                              }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: !n.read ? 800 : 600, color: "var(--ink)", marginBottom: 3 }}>{n.title}</div>
                                <div style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.4, marginBottom: 4 }}>{n.desc}</div>
                                <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{n.time}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div 
                          onClick={() => {
                            setIsNotificationsOpen(false);
                            setActiveTab("Cases");
                          }}
                          style={{ padding: 14, textAlign: "center", background: "var(--bg)", borderTop: "1px solid var(--line)", fontSize: 12, fontWeight: 800, color: "var(--orange)", cursor: "pointer" }} 
                          className="hover:underline"
                        >
                          View all cases & audit trail →
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </motion.header>

        {/* Dynamic Tab Content */}
        <AnimatePresence mode="wait">
          {activeTab === "Dashboard" && renderDashboard()}
          {activeTab === "Officers" && renderOfficers()}
          {activeTab === "Cases" && renderCases()}
          {activeTab === "Reports" && renderReports()}
        </AnimatePresence>

      </main>

      {/* Add Officer Modal */}
      <AnimatePresence>
        {isAddOfficerOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.4)", backdropFilter: "blur(8px)" }} onClick={() => setIsAddOfficerOpen(false)} />
            <motion.div initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.95 }} style={{ width: "90%", maxWidth: 480, background: "var(--card)", borderRadius: 24, padding: 32, position: "relative", zIndex: 101, boxShadow: "0 24px 60px rgba(0,0,0,0.2)", border: "1px solid var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <h3 style={{ fontSize: 24, fontWeight: 800, fontFamily: "var(--display)", margin: 0, color: "var(--ink)", letterSpacing: "-0.02em" }}>Add New Officer</h3>
                <button onClick={() => setIsAddOfficerOpen(false)} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", padding: 4 }}><X size={20} /></button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Full Name</label>
                  <input type="text" placeholder="e.g. Ramesh Patel" style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14, outline: "none", color: "var(--ink)", fontFamily: "var(--font)" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Role / Designation</label>
                  <select style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14, outline: "none", color: "var(--ink)", fontFamily: "var(--font)", appearance: "none" }}>
                    <option>Field Officer</option>
                    <option>Senior Inspector</option>
                    <option>Lead Auditor</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Zone Assignment</label>
                  <input type="text" placeholder="e.g. South Mumbai" style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14, outline: "none", color: "var(--ink)", fontFamily: "var(--font)" }} />
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
                <button onClick={() => setIsAddOfficerOpen(false)} style={{ flex: 1, padding: "14px", borderRadius: 100, border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", fontSize: 14, fontWeight: 700, cursor: "pointer", transition: "0.2s" }} className="hover:bg-[var(--bg)]">Cancel</button>
                <button onClick={() => setIsAddOfficerOpen(false)} style={{ flex: 1, padding: "14px", borderRadius: 100, border: "none", background: "var(--orange)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 15px rgba(255,87,34,0.3)", transition: "0.2s" }} className="hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(255,87,34,0.4)]">Add Officer</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Assign Case Modal */}
      <AnimatePresence>
        {isAssignCaseOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 110, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", backdropFilter: "blur(12px)" }} onClick={() => setIsAssignCaseOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} transition={{ type: "spring", damping: 25, stiffness: 300 }} style={{ width: "100%", maxWidth: 520, maxHeight: "90vh", display: "flex", flexDirection: "column", background: "var(--bg)", borderRadius: 32, padding: 8, position: "relative", zIndex: 111, boxShadow: "0 30px 80px rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ background: "var(--card)", borderRadius: 24, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative", flex: 1 }}>
                
                {/* Header Area with contained background */}
                <div style={{ padding: 32, background: "linear-gradient(135deg, rgba(255,87,34,0.1), rgba(255,193,7,0.05))", borderBottom: "1px solid var(--line)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <span style={{ padding: "4px 12px", borderRadius: 100, background: "rgba(245,158,11,0.1)", color: "#f59e0b", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", border: "1px solid rgba(245,158,11,0.2)" }}>Pending Assignment</span>
                      <h3 style={{ fontSize: 26, fontWeight: 900, fontFamily: "var(--display)", margin: "16px 0 4px 0", color: "var(--ink)", letterSpacing: "-0.03em" }}>INS-005</h3>
                      <p style={{ margin: 0, fontSize: 15, color: "var(--muted)", fontWeight: 500 }}>Big Bazaar (Malad) · Full Audit</p>
                    </div>
                    <button onClick={() => setIsAssignCaseOpen(false)} style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: "50%", width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)", cursor: "pointer", transition: "0.2s" }} className="hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30">
                      <X size={16} />
                    </button>
                  </div>
                </div>

                <div style={{ padding: 32, flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                    <h4 style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)", textTransform: "uppercase", letterSpacing: "0.05em", margin: 0 }}>Select Officer</h4>
                    <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
                  </div>
                  
                  <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
                    {OFFICERS.map((off, i) => {
                      const isSelected = selectedAssignee === off.initials;
                      return (
                        <motion.div 
                          key={i} 
                          onClick={() => setSelectedAssignee(off.initials)}
                          whileHover={{ scale: 1.01 }} 
                          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 16, background: isSelected ? "var(--orange)" : "var(--bg)", borderRadius: 16, cursor: "pointer", border: `1px solid ${isSelected ? "transparent" : "var(--line)"}`, transition: "0.2s", boxShadow: isSelected ? "0 8px 25px rgba(255,87,34,0.3)" : "none" }} 
                          className="group"
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                            <div style={{ width: 40, height: 40, borderRadius: "50%", background: isSelected ? "rgba(255,255,255,0.2)" : "var(--card)", color: isSelected ? "#fff" : "var(--ink)", border: isSelected ? "none" : "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, transition: "0.2s" }}>
                              {off.initials}
                            </div>
                            <div>
                              <div style={{ fontSize: 15, fontWeight: 700, color: isSelected ? "#fff" : "var(--ink)" }}>{off.name}</div>
                              <div style={{ fontSize: 12, color: isSelected ? "rgba(255,255,255,0.8)" : "var(--muted)", display: "flex", gap: 8, alignItems: "center" }}>
                                <span>{off.role}</span>
                                <span style={{ width: 4, height: 4, borderRadius: "50%", background: isSelected ? "rgba(255,255,255,0.4)" : "var(--line)" }} />
                                <span>{off.zone}</span>
                              </div>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: isSelected ? "#fff" : (off.done < 5 ? "#10b981" : "#f59e0b") }}>{off.done}/{off.total} tasks</span>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                  
                  <div style={{ display: "flex", gap: 16, marginTop: 40 }}>
                    <button 
                      onClick={handleConfirmAssignment} 
                      disabled={!selectedAssignee}
                      style={{ flex: 1, padding: "16px", borderRadius: 100, border: "none", background: selectedAssignee ? "var(--ink)" : "var(--bg)", color: selectedAssignee ? "var(--bg)" : "var(--muted)", fontSize: 15, fontWeight: 800, cursor: selectedAssignee ? "pointer" : "not-allowed", transition: "0.2s", boxShadow: selectedAssignee ? "0 10px 30px rgba(0,0,0,0.15)" : "none" }} 
                      className={selectedAssignee ? "hover:-translate-y-1" : ""}
                    >
                      {selectedAssignee ? "Confirm Assignment" : "Select an officer"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create New Case Modal */}
      <AnimatePresence>
        {isCreateCaseOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 110, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.4)", backdropFilter: "blur(8px)" }} onClick={() => setIsCreateCaseOpen(false)} />
            <motion.div initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.95 }} style={{ width: "90%", maxWidth: 520, background: "var(--card)", borderRadius: 24, padding: 32, position: "relative", zIndex: 111, boxShadow: "0 24px 60px rgba(0,0,0,0.2)", border: "1px solid var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <h3 style={{ fontSize: 24, fontWeight: 800, fontFamily: "var(--display)", margin: 0, color: "var(--ink)", letterSpacing: "-0.02em" }}>Create New Case</h3>
                <button onClick={() => setIsCreateCaseOpen(false)} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", padding: 4 }}><X size={20} /></button>
              </div>
              
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Premise / Location</label>
                  <input type="text" placeholder="e.g. DMart Malad West" style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14, outline: "none", color: "var(--ink)", fontFamily: "var(--font)" }} />
                </div>
                
                <div style={{ display: "flex", gap: 16 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Inspection Type</label>
                    <select style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14, outline: "none", color: "var(--ink)", fontFamily: "var(--font)", appearance: "none" }}>
                      <option>Visual Audit</option>
                      <option>Full Audit</option>
                      <option>Weighing Inspection</option>
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Priority</label>
                    <select style={{ width: "100%", padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14, outline: "none", color: "var(--ink)", fontFamily: "var(--font)", appearance: "none" }}>
                      <option>Standard</option>
                      <option>High Priority</option>
                      <option>Urgent Escalation</option>
                    </select>
                  </div>
                </div>
                
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Description / Notes</label>
                  <textarea placeholder="Reason for inspection..." style={{ width: "100%", height: 100, padding: "12px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14, outline: "none", color: "var(--ink)", fontFamily: "var(--font)", resize: "none" }} />
                </div>
              </div>
              
              <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
                <button onClick={() => setIsCreateCaseOpen(false)} style={{ flex: 1, padding: "14px", borderRadius: 100, border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", fontSize: 14, fontWeight: 700, cursor: "pointer", transition: "0.2s" }} className="hover:bg-[var(--bg)]">Cancel</button>
                <button onClick={() => setIsCreateCaseOpen(false)} style={{ flex: 1, padding: "14px", borderRadius: 100, border: "none", background: "var(--ink)", color: "var(--bg)", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 15px rgba(0,0,0,0.15)", transition: "0.2s" }} className="hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(0,0,0,0.2)]">Create Case</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* View Case Modal (Standard) */}
      <AnimatePresence>
        {viewCaseData && (
          <div style={{ position: "fixed", inset: 0, zIndex: 110, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.4)", backdropFilter: "blur(8px)" }} onClick={() => setViewCaseData(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ type: "spring", damping: 25, stiffness: 300 }} style={{ width: "100%", maxWidth: 620, maxHeight: "90vh", display: "flex", flexDirection: "column", background: "var(--card)", borderRadius: 32, padding: 32, position: "relative", zIndex: 111, boxShadow: "0 24px 60px rgba(0,0,0,0.2)", border: "1px solid var(--line)", overflowY: "auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
                <div>
                  <span style={{ padding: "4px 12px", borderRadius: 100, background: viewCaseData.status === "Approved" ? "rgba(16,185,129,0.1)" : "rgba(245,158,11,0.1)", color: viewCaseData.status === "Approved" ? "#10b981" : "#f59e0b", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", border: `1px solid ${viewCaseData.status === "Approved" ? "rgba(16,185,129,0.2)" : "rgba(245,158,11,0.2)"}` }}>{viewCaseData.status} Case</span>
                  <h3 style={{ fontSize: 26, fontWeight: 900, fontFamily: "var(--display)", margin: "16px 0 4px 0", color: "var(--ink)", letterSpacing: "-0.03em" }}>{viewCaseData.id}</h3>
                  <p style={{ margin: 0, fontSize: 15, color: "var(--muted)", fontWeight: 500 }}>{viewCaseData.premise} · {viewCaseData.type}</p>
                </div>
                <button onClick={() => setViewCaseData(null)} style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: "50%", width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)", cursor: "pointer", transition: "0.2s" }} className="hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30">
                  <X size={16} />
                </button>
              </div>

              {/* Product Scan Evidence Images (All Captured Angles) */}
              {(() => {
                const imgList = (viewCaseData.images && viewCaseData.images.length > 0)
                  ? viewCaseData.images
                  : viewCaseData.imageUrl
                  ? [{ url: viewCaseData.imageUrl, side: "Primary Evidence" }]
                  : [];
                const activeImg = imgList[selectedViewImgIdx] || imgList[0];

                if (imgList.length === 0) return null;

                return (
                  <div style={{ marginBottom: 24, borderRadius: 20, overflow: "hidden", border: "1px solid var(--line)", background: "var(--bg)", display: "flex", flexDirection: "column" }}>
                    <div style={{ position: "relative", minHeight: "220px", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--card)", padding: 12 }}>
                      <img 
                        src={activeImg?.url} 
                        alt={activeImg?.side || viewCaseData.premise || "Inspection Photo"} 
                        style={{ maxWidth: "100%", maxHeight: "260px", objectFit: "contain", borderRadius: 12 }} 
                      />
                      {activeImg?.url && (
                        <a
                          href={activeImg.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open Full Image"
                          style={{ position: "absolute", top: 12, right: 12, width: 32, height: 32, borderRadius: "50%", background: "rgba(0,0,0,0.6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                    
                    {/* Multi-image thumbnail selector */}
                    {imgList.length > 1 && (
                      <div style={{ display: "flex", gap: 8, padding: "10px 14px", background: "var(--bg)", borderTop: "1px solid var(--line)", overflowX: "auto" }}>
                        {imgList.map((img: any, idx: number) => (
                          <button
                            key={idx}
                            onClick={() => setSelectedViewImgIdx(idx)}
                            style={{
                              position: "relative",
                              width: 52,
                              height: 52,
                              borderRadius: 10,
                              overflow: "hidden",
                              border: selectedViewImgIdx === idx ? "2px solid var(--orange)" : "1px solid var(--line)",
                              cursor: "pointer",
                              padding: 0,
                              flexShrink: 0,
                              background: "var(--card)"
                            }}
                          >
                            <img src={img.url} alt={img.side} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            <span style={{ position: "absolute", bottom: 1, right: 1, background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: 8, fontWeight: 700, padding: "0 3px", borderRadius: 3 }}>
                              {img.side?.slice(0, 5) || `#${idx + 1}`}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div style={{ width: "100%", padding: "8px 14px", background: "var(--card)", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "var(--ink)" }}>{activeImg?.side || "Audited Package Label"}</span>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>Score: {viewCaseData.complianceScore ?? 100}%</span>
                    </div>
                  </div>
                );
              })()}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
                <div style={{ background: "var(--bg)", padding: 16, borderRadius: 16, border: "1px solid var(--line)" }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Date & Time</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{viewCaseData.date}</div>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>{viewCaseData.time}</div>
                </div>
                <div style={{ background: "var(--bg)", padding: 16, borderRadius: 16, border: "1px solid var(--line)" }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Officer Assigned</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800 }}>{viewCaseData.initials}</div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>{viewCaseData.officer}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Extracted Declarations Snapshot */}
              {viewCaseData.productData?.metrology && (
                <div style={{ background: "var(--bg)", borderRadius: 16, padding: 16, border: "1px solid var(--line)", marginBottom: 24 }}>
                  <h4 style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 12px 0" }}>Extracted Declarations</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {[
                      { l: "Brand", v: viewCaseData.productData?.metrology?.brand_name },
                      { l: "Commodity", v: viewCaseData.productData?.metrology?.generic_name_of_commodity },
                      { l: "Net Quantity", v: viewCaseData.productData?.metrology?.net_quantity },
                      { l: "MRP", v: viewCaseData.productData?.metrology?.mrp },
                      { l: "Mfg Date", v: viewCaseData.productData?.metrology?.mfg_date },
                      { l: "Origin", v: viewCaseData.productData?.metrology?.country_of_origin },
                    ].map((f, idx) => {
                      const val = typeof f.v === 'object' && f.v !== null ? f.v.value : f.v;
                      if (!val) return null;
                      return (
                        <div key={idx} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>{f.l}</span>
                          <span style={{ fontSize: 13, color: "var(--ink)", fontWeight: 700 }}>{String(val)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <h4 style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 16 }}>Inspection Log</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {[
                    { q: "Mandatory declarations clear & legible?", a: "Yes", pass: true },
                    { q: "Net quantity verified within tolerance?", a: "Yes", pass: true },
                    { q: "Retail price (MRP) properly affixed?", a: "Yes", pass: true }
                  ].map((item, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 12, borderBottom: i === 2 ? "none" : "1px solid var(--line)" }}>
                      <span style={{ fontSize: 13, color: "var(--ink)", fontWeight: 500 }}>{item.q}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{item.a}</span>
                        <CheckCircle size={14} color="#10b981" />
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 28, display: "flex", gap: 12, justifyContent: "flex-end" }}>
                  <button 
                    onClick={() => setViewCaseData(null)}
                    style={{ padding: "12px 20px", borderRadius: 100, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                  >
                    Close
                  </button>
                  <button 
                    onClick={() => handleSupervisorSignOff(viewCaseData)}
                    style={{ padding: "12px 24px", borderRadius: 100, background: "var(--ink)", border: "none", color: "var(--bg)", fontSize: 13, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 4px 15px rgba(0,0,0,0.15)" }}
                  >
                    <CheckCircle size={15} color="#10b981" /> Supervisor Sign-Off
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Review Case Modal (Flagged) */}
      <AnimatePresence>
        {reviewCaseData && (
          <div style={{ position: "fixed", inset: 0, zIndex: 110, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(12px)" }} onClick={() => setReviewCaseData(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ type: "spring", damping: 25, stiffness: 300 }} style={{ width: "100%", maxWidth: 660, maxHeight: "90vh", display: "flex", flexDirection: "column", background: "var(--card)", borderRadius: 32, position: "relative", zIndex: 111, boxShadow: "0 40px 100px rgba(255,87,34,0.15)", border: "1px solid rgba(255,87,34,0.3)", overflowY: "auto" }}>
              
              <div style={{ padding: 32, background: "linear-gradient(135deg, rgba(255,87,34,0.05), transparent)", borderBottom: "1px solid var(--line)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <span style={{ padding: "4px 12px", borderRadius: 100, background: "rgba(255,87,34,0.1)", color: "var(--orange)", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", border: "1px solid rgba(255,87,34,0.2)", display: "flex", alignItems: "center", gap: 6, width: "fit-content" }}>
                      <AlertTriangle size={12} /> Action Required
                    </span>
                    <h3 style={{ fontSize: 28, fontWeight: 900, fontFamily: "var(--display)", margin: "16px 0 4px 0", color: "var(--ink)", letterSpacing: "-0.03em" }}>{reviewCaseData.id}</h3>
                    <p style={{ margin: 0, fontSize: 15, color: "var(--muted)", fontWeight: 500 }}>{reviewCaseData.premise} · {reviewCaseData.type}</p>
                  </div>
                  <button onClick={() => setReviewCaseData(null)} style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: "50%", width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)", cursor: "pointer", transition: "0.2s" }} className="hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30">
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div style={{ padding: 32, flex: 1 }}>
                <div style={{ background: "rgba(255,87,34,0.05)", border: "1px solid rgba(255,87,34,0.2)", borderRadius: 16, padding: 20, marginBottom: 28 }}>
                  <h4 style={{ fontSize: 13, fontWeight: 800, color: "var(--orange)", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 12px 0" }}>Reason for Flag</h4>
                  <p style={{ margin: 0, fontSize: 14, color: "var(--ink)", lineHeight: 1.5 }}>
                    {reviewCaseData.violationsReason || `The officer (${reviewCaseData.officer}) reported non-compliance on packaged product declarations under Rule 6(1) of Legal Metrology (Packaged Commodities) Rules, 2011.`}
                  </p>
                </div>

                <h4 style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 16px 0" }}>Evidence Captured (All Angles)</h4>
                
                {/* Evidence Image Gallery */}
                {(() => {
                  const imgList = (reviewCaseData.images && reviewCaseData.images.length > 0)
                    ? reviewCaseData.images
                    : reviewCaseData.imageUrl
                    ? [{ url: reviewCaseData.imageUrl, side: "Primary Evidence" }]
                    : [];
                  const activeImg = imgList[selectedReviewImgIdx] || imgList[0];

                  if (imgList.length === 0) {
                    return (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 28 }}>
                        <div style={{ height: 140, borderRadius: 16, background: "var(--bg)", border: "1px dashed var(--line)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--muted)" }}>
                          <div style={{ width: 40, height: 40, borderRadius: 8, background: "rgba(255,87,34,0.1)", color: "var(--orange)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8 }}><ClipboardList size={20} /></div>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>Evidence_Front.jpg</span>
                        </div>
                        <div style={{ height: 140, borderRadius: 16, background: "var(--bg)", border: "1px dashed var(--line)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--muted)" }}>
                          <div style={{ width: 40, height: 40, borderRadius: 8, background: "rgba(255,87,34,0.1)", color: "var(--orange)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8 }}><ClipboardList size={20} /></div>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>Evidence_Back.jpg</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div style={{ marginBottom: 28, borderRadius: 20, overflow: "hidden", border: "1px solid rgba(255,87,34,0.3)", background: "var(--bg)", display: "flex", flexDirection: "column" }}>
                      <div style={{ position: "relative", minHeight: "220px", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--card)", padding: 12 }}>
                        <img 
                          src={activeImg?.url} 
                          alt={activeImg?.side || reviewCaseData.premise || "Inspection Evidence"} 
                          style={{ maxWidth: "100%", maxHeight: "260px", objectFit: "contain", borderRadius: 12 }} 
                        />
                        {activeImg?.url && (
                          <a
                            href={activeImg.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open Full Image"
                            style={{ position: "absolute", top: 12, right: 12, width: 32, height: 32, borderRadius: "50%", background: "rgba(0,0,0,0.6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
                          >
                            <ExternalLink size={14} />
                          </a>
                        )}
                      </div>

                      {/* Multi-image thumbnail selector */}
                      {imgList.length > 1 && (
                        <div style={{ display: "flex", gap: 8, padding: "10px 14px", background: "var(--bg)", borderTop: "1px solid rgba(255,87,34,0.15)", overflowX: "auto" }}>
                          {imgList.map((img: any, idx: number) => (
                            <button
                              key={idx}
                              onClick={() => setSelectedReviewImgIdx(idx)}
                              style={{
                                position: "relative",
                                width: 56,
                                height: 56,
                                borderRadius: 10,
                                overflow: "hidden",
                                border: selectedReviewImgIdx === idx ? "2.5px solid var(--orange)" : "1px solid var(--line)",
                                cursor: "pointer",
                                padding: 0,
                                flexShrink: 0,
                                background: "var(--card)"
                              }}
                            >
                              <img src={img.url} alt={img.side} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                              <span style={{ position: "absolute", bottom: 1, right: 1, background: "rgba(0,0,0,0.75)", color: "#fff", fontSize: 8, fontWeight: 700, padding: "0 3px", borderRadius: 3 }}>
                                {img.side?.slice(0, 5) || `#${idx + 1}`}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div style={{ width: "100%", padding: "10px 16px", background: "rgba(255,87,34,0.05)", borderTop: "1px solid rgba(255,87,34,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--orange)" }}>{activeImg?.side || "Product Label Evidence"}</span>
                        <span style={{ fontSize: 12, color: "var(--muted)" }}>Case {reviewCaseData.id}</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Supervisor Action Bar */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button 
                    onClick={() => handleDismissOverride(reviewCaseData)} 
                    style={{ flex: 1, padding: "14px 20px", borderRadius: 100, border: "1px solid var(--line)", background: "transparent", color: "var(--ink)", fontSize: 13, fontWeight: 800, cursor: "pointer", transition: "0.2s" }} 
                    className="hover:bg-[var(--bg)]"
                  >
                    Dismiss / Override
                  </button>
                  {reviewCaseData.officer === "Unassigned" && (
                    <button 
                      onClick={() => {
                        setIsAssignCaseOpen(true);
                        setReviewCaseData(null);
                      }}
                      style={{ flex: 1, padding: "14px 20px", borderRadius: 100, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 13, fontWeight: 800, cursor: "pointer", transition: "0.2s" }}
                    >
                      Assign Field Officer
                    </button>
                  )}
                  <button 
                    onClick={() => handleIssueNotice(reviewCaseData)} 
                    style={{ flex: 1.5, padding: "14px 22px", borderRadius: 100, border: "none", background: "var(--orange)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", boxShadow: "0 10px 30px rgba(255,87,34,0.25)", transition: "0.2s" }} 
                    className="hover:-translate-y-1"
                  >
                    Issue Legal Notice
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Official Legal Show Cause Notice Dialog */}
      <AnimatePresence>
        {noticeModalData && (
          <div style={{ position: "fixed", inset: 0, zIndex: 120, display: "flex", alignItems: "center", justifyContent: "center", padding: "clamp(10px, 2.5vw, 24px)" }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(10px)" }} onClick={() => setNoticeModalData(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ type: "spring", damping: 25, stiffness: 300 }} style={{ width: "100%", maxWidth: 680, maxHeight: "90vh", display: "flex", flexDirection: "column", background: "var(--card)", borderRadius: "clamp(18px, 3vw, 28px)", position: "relative", zIndex: 121, boxShadow: "0 30px 80px rgba(0,0,0,0.3)", border: "1px solid var(--line)", overflow: "hidden" }}>
              
              {/* Header */}
              <div style={{ padding: "clamp(16px, 3vw, 24px)", background: "linear-gradient(135deg, rgba(255,87,34,0.1), transparent)", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 12, background: "var(--orange)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(255,87,34,0.3)", flexShrink: 0 }}>
                    <Scale size={20} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: "clamp(15px, 2.5vw, 18px)", fontWeight: 800, fontFamily: "var(--display)", color: "var(--ink)", margin: 0 }}>Official Statutory Notice Issued</h3>
                    <p style={{ margin: "2px 0 0", fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>Ref: {noticeModalData.ref} · Case #{noticeModalData.caseId}</p>
                  </div>
                </div>
                <button onClick={() => setNoticeModalData(null)} style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: "50%", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)", cursor: "pointer", flexShrink: 0 }}>
                  <X size={16} />
                </button>
              </div>

              {/* Monospace Notice Draft Container */}
              <div style={{ padding: "clamp(16px, 3vw, 24px)", flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: "clamp(12px, 2vw, 20px)", fontFamily: "monospace", fontSize: 11, lineHeight: 1.6, whiteSpace: "pre-wrap", color: "var(--ink)", maxHeight: "380px", overflowY: "auto" }}>
                  {noticeModalData.draft}
                </div>
              </div>

              {/* Action Footer */}
              <div className="flex flex-col sm:flex-row gap-2.5 justify-end items-stretch sm:items-center p-4 sm:p-6 bg-[var(--bg)] border-t border-[var(--line)]">
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(noticeModalData.draft);
                    setNoticeCopied(true);
                    setTimeout(() => setNoticeCopied(false), 2500);
                  }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 18px", borderRadius: 100, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "0.2s" }}
                >
                  {noticeCopied ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                  {noticeCopied ? "Notice Copied!" : "Copy Notice Text"}
                </button>
                <button 
                  onClick={() => {
                    const printWindow = window.open('', '_blank');
                    if (printWindow) {
                      printWindow.document.write(`
                        <html>
                          <head>
                            <title>Statutory Notice - ${noticeModalData.ref}</title>
                            <style>
                              body { font-family: monospace; padding: 40px; line-height: 1.6; font-size: 13px; color: #111; }
                              .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 15px; margin-bottom: 25px; font-weight: bold; }
                              pre { white-space: pre-wrap; font-family: monospace; }
                            </style>
                          </head>
                          <body>
                            <div class="header">
                              DIRECTORATE OF LEGAL METROLOGY<br/>GOVERNMENT OF MAHARASHTRA
                            </div>
                            <pre>${noticeModalData.draft}</pre>
                          </body>
                        </html>
                      `);
                      printWindow.document.close();
                      printWindow.print();
                    }
                  }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 20px", borderRadius: 100, border: "none", background: "var(--orange)", color: "#fff", fontSize: 12, fontWeight: 800, cursor: "pointer", boxShadow: "0 4px 15px rgba(255,87,34,0.25)" }}
                >
                  <Printer size={14} /> Print / Save PDF
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Supervisor Toast */}
      <AnimatePresence>
        {supervisorToast.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ duration: 0.3 }}
            style={{
              position: "fixed",
              bottom: 32,
              right: 32,
              zIndex: 999,
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "14px 22px",
              background: "var(--card)",
              color: "var(--ink)",
              borderRadius: 16,
              border: "1px solid var(--line)",
              boxShadow: "0 20px 50px rgba(0,0,0,0.15)",
            }}
          >
            <div style={{ width: 32, height: 32, borderRadius: 10, background: "rgba(16, 185, 129, 0.12)", color: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <CheckCircle size={18} />
            </div>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{supervisorToast.message}</span>
            <button onClick={() => setSupervisorToast({ show: false, message: "", type: "success" })} style={{ marginLeft: 8, background: "none", border: "none", color: "var(--muted)", cursor: "pointer", display: "grid", placeItems: "center", width: 22, height: 22, borderRadius: 6 }}>
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
