"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Clock, X, AlertCircle } from "lucide-react";

interface ComingSoonEventDetail {
  title?: string;
  message?: string;
}

export function triggerComingSoon(title: string = "Feature Coming Soon", message: string = "This feature is currently under active development for the next update.") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<ComingSoonEventDetail>("packwise-coming-soon", {
        detail: { title, message },
      })
    );
  }
}

export default function ComingSoonToast() {
  const [toast, setToast] = useState<{
    show: boolean;
    title: string;
    message: string;
  }>({
    show: false,
    title: "Feature Coming Soon",
    message: "This feature is currently under active development.",
  });

  useEffect(() => {
    // 1. Listen for custom dispatch events
    const handleEvent = (e: Event) => {
      const customEvent = e as CustomEvent<ComingSoonEventDetail>;
      const title = customEvent.detail?.title || "Feature Coming Soon";
      const message = customEvent.detail?.message || "This module is currently being finalized for the next release.";
      setToast({ show: true, title, message });
    };

    window.addEventListener("packwise-coming-soon", handleEvent);

    // 2. Global click delegator ONLY for elements explicitly marked with [data-coming-soon] or .coming-soon-btn
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("[data-coming-soon], .coming-soon-btn");
      if (target) {
        // If element is an anchor without a real destination or a button without custom action
        const customTitle = target.getAttribute("data-coming-soon") || target.textContent?.trim() || "Feature Coming Soon";
        triggerComingSoon(
          customTitle.length > 40 ? "Feature Coming Soon" : customTitle,
          "This capability is scheduled in the upcoming PackWise Legal Metrology release."
        );
      }
    };

    document.addEventListener("click", handleClick);

    return () => {
      window.removeEventListener("packwise-coming-soon", handleEvent);
      document.removeEventListener("click", handleClick);
    };
  }, []);

  // Auto dismiss after 4.5 seconds
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast((prev) => ({ ...prev, show: false }));
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  return (
    <AnimatePresence>
      {toast.show && (
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 400, damping: 28 }}
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 999999,
            maxWidth: "380px",
            background: "rgba(18, 18, 20, 0.94)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            border: "1px solid rgba(255, 87, 34, 0.35)",
            borderRadius: "18px",
            padding: "16px 20px",
            boxShadow: "0 20px 50px -10px rgba(0, 0, 0, 0.5), 0 0 30px rgba(255, 87, 34, 0.15)",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "flex-start",
            gap: "14px",
          }}
        >
          {/* Icon Badge */}
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, rgba(255, 87, 34, 0.25), rgba(255, 152, 0, 0.15))",
              border: "1px solid rgba(255, 87, 34, 0.4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              marginTop: "2px",
            }}
          >
            <Sparkles size={18} color="#FF6B35" />
          </div>

          {/* Content */}
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  background: "rgba(255, 87, 34, 0.2)",
                  color: "#FF8C5A",
                  padding: "2px 8px",
                  borderRadius: "100px",
                  border: "1px solid rgba(255, 87, 34, 0.3)",
                }}
              >
                Coming Soon
              </span>
            </div>
            <h4
              style={{
                fontFamily: "var(--font-inter-tight, inherit)",
                fontSize: "14px",
                fontWeight: 800,
                color: "#FFFFFF",
                margin: "0 0 4px 0",
                lineHeight: 1.3,
              }}
            >
              {toast.title}
            </h4>
            <p
              style={{
                fontSize: "12px",
                color: "#A1A1AA",
                margin: 0,
                lineHeight: 1.4,
              }}
            >
              {toast.message}
            </p>
          </div>

          {/* Dismiss Button */}
          <button
            onClick={() => setToast((prev) => ({ ...prev, show: false }))}
            aria-label="Close"
            style={{
              background: "none",
              border: "none",
              color: "#71717A",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "6px",
              transition: "color 0.2s",
            }}
          >
            <X size={16} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
