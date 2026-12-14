"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { EASE } from "@/lib/motion";
import Navbar from "@/components/Navbar";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    setTimeout(() => {
      if (username === "inspector" && password === "demo") {
        localStorage.setItem("userRole", "inspector");
        router.push("/officer");
      } else if (username === "supervisor" && password === "demo") {
        localStorage.setItem("userRole", "supervisor");
        router.push("/supervisor");
      } else if (username === "consumer" && password === "demo") {
        localStorage.setItem("userRole", "consumer");
        router.push("/");
      } else {
        setError("Invalid credentials. Try 'inspector', 'supervisor', or 'consumer'.");
        setIsLoading(false);
      }
    }, 800);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg)] transition-colors duration-500 font-[family-name:var(--font-sans)]">
      
      {/* Absolute Navbar so it floats over the full page */}
      <div className="absolute top-0 left-0 w-full z-50">
        <Navbar />
      </div>
      
      {/* Left Panel: Immersive Full-Bleed Branding */}
      <div className="hidden md:flex flex-1 relative bg-[var(--bg-2)] border-r border-[var(--line)] overflow-hidden flex-col justify-center px-12 lg:px-24 xl:px-32 pt-20">
        {/* Animated Mesh Background specific to the left panel */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
          <motion.div 
            animate={{ x: ["-5%", "5%", "-5%"], y: ["-5%", "5%", "-5%"] }}
            transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
            className="absolute top-[-10%] left-[-20%] w-[80%] h-[80%] rounded-full bg-gradient-to-br from-[rgba(255,87,34,0.15)] to-transparent blur-[80px]"
          />
          <motion.div 
            animate={{ x: ["5%", "-5%", "5%"], y: ["5%", "-5%", "5%"] }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="absolute bottom-[-10%] right-[-20%] w-[80%] h-[80%] rounded-full bg-gradient-to-tl from-[rgba(255,193,7,0.1)] to-transparent blur-[80px]"
          />
          <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width=%2224%22%20height=%2224%22%20xmlns=%22http://www.w3.org/2000/svg%22%3E%3Ccircle%20cx=%222%22%20cy=%222%22%20r=%221%22%20fill=%22currentColor%22%20fill-opacity=%220.05%22/%3E%3C/svg%3E')] text-[var(--ink)]" />
          <div className="grain opacity-30" />
        </div>
        
        <div className="relative z-10 max-w-[480px]">
          <img
            src="/pw-logo.png"
            alt="PackWise Logo"
            className="w-14 h-14 rounded-2xl object-contain mb-10 shadow-[0_10px_30px_rgba(255,87,34,0.3)]"
          />
          <h2 className="font-[family-name:var(--display)] text-[clamp(40px,5vw,64px)] font-extrabold text-[var(--ink)] leading-[1.05] tracking-[-0.03em] mb-6">
            Compliance, <br/>Redefined.
          </h2>
          <p className="text-[var(--muted)] text-[clamp(16px,1.5vw,20px)] leading-relaxed max-w-[400px]">
            Log in to access real-time AI analytics, manage violations, and secure consumer trust.
          </p>

          {/* Decorative System Status */}
          <div className="mt-16 p-6 rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-[0_10px_40px_rgba(0,0,0,0.05)] backdrop-blur-md">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_12px_#10b981]" />
              <span className="text-sm font-bold text-[var(--ink)] uppercase tracking-wider">System Status: Operational</span>
            </div>
            <div className="h-1.5 bg-[var(--bg)] rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: "0%" }} 
                animate={{ width: "100%" }} 
                transition={{ duration: 2.5, ease: "easeInOut", repeat: Infinity }}
                className="h-full bg-[var(--orange)]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel: Full-Bleed Login Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 lg:p-24 bg-[var(--card)] relative z-10 pt-32 md:pt-12">
        <div className="w-full max-w-[440px]">
          <div className="mb-12">
            <h1 className="font-[family-name:var(--display)] text-4xl font-extrabold text-[var(--ink)] tracking-tight mb-3">
              Welcome back
            </h1>
            <p className="text-[var(--muted)] text-[16px]">
              Enter your credentials to continue to the portal.
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-6">
            {/* Modern Floating Label Input: Username */}
            <div className="relative w-full group">
              <input
                type="text"
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder=" "
                required
                className="peer w-full h-[64px] bg-[var(--bg-2)] hover:bg-[var(--bg)] text-[var(--ink)] border-2 border-[var(--line)] focus:border-[var(--orange)] focus:bg-[var(--card)] rounded-2xl px-5 pt-6 pb-2 text-[16px] font-semibold outline-none transition-all duration-300 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] focus:shadow-[0_4px_20px_rgba(255,87,34,0.15)]"
              />
              <label 
                htmlFor="username"
                className="absolute left-5 top-5 text-[var(--muted)] text-[15px] font-medium pointer-events-none transition-all duration-300 origin-[0] peer-focus:-translate-y-3 peer-focus:scale-[0.8] peer-focus:text-[var(--orange)] peer-[:not(:placeholder-shown)]:-translate-y-3 peer-[:not(:placeholder-shown)]:scale-[0.8]"
              >
                ID
              </label>
              <div className="absolute right-5 top-1/2 -translate-y-1/2 text-[var(--muted)] peer-focus:text-[var(--orange)] transition-colors duration-300">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              </div>
            </div>

            {/* Modern Floating Label Input: Password */}
            <div className="relative w-full group">
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder=" "
                required
                className="peer w-full h-[64px] bg-[var(--bg-2)] hover:bg-[var(--bg)] text-[var(--ink)] border-2 border-[var(--line)] focus:border-[var(--orange)] focus:bg-[var(--card)] rounded-2xl px-5 pt-6 pb-2 text-[16px] font-semibold outline-none transition-all duration-300 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] focus:shadow-[0_4px_20px_rgba(255,87,34,0.15)] pr-20"
              />
              <label 
                htmlFor="password"
                className="absolute left-5 top-5 text-[var(--muted)] text-[15px] font-medium pointer-events-none transition-all duration-300 origin-[0] peer-focus:-translate-y-3 peer-focus:scale-[0.8] peer-focus:text-[var(--orange)] peer-[:not(:placeholder-shown)]:-translate-y-3 peer-[:not(:placeholder-shown)]:scale-[0.8]"
              >
                Secure Password
              </label>
              <div className="absolute right-5 top-1/2 -translate-y-1/2 flex items-center gap-3">
                <a href="#" data-coming-soon="Password Recovery" className="text-[12px] font-bold text-[var(--orange)] hover:text-orange-600 transition-colors bg-[var(--orange)]/10 px-2 py-1 rounded-md opacity-0 peer-focus:opacity-100 peer-[:not(:placeholder-shown)]:opacity-100 transition-opacity">
                  Forgot?
                </a>
                <div className="text-[var(--muted)] peer-focus:text-[var(--orange)] transition-colors duration-300">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                </div>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }} 
                  animate={{ opacity: 1, height: 'auto' }} 
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-4 bg-red-500/10 text-red-500 text-[14px] font-semibold rounded-xl border border-red-500/20 mt-1 flex items-center gap-2">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                    {error}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button 
              type="submit" 
              disabled={isLoading}
              className="mt-4 w-full py-4.5 rounded-xl bg-[var(--orange)] text-white text-[16px] font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] hover:-translate-y-[1px] hover:shadow-[0_12px_30px_rgba(255,87,34,0.35)] shadow-[0_8px_20px_rgba(255,87,34,0.25)] disabled:opacity-80 disabled:cursor-wait"
            >
              {isLoading ? (
                <div className="w-[20px] h-[20px] border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  Sign In to Portal
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M12 5l7 7-7 7"/>
                  </svg>
                </>
              )}
            </button>
          </form>

          <div className="mt-10 pt-8 border-t border-[var(--line)] flex flex-col gap-4 text-center">
            <div className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider">Demo Accounts — click to fill</div>
            <div className="flex gap-3 justify-center flex-wrap">
              <button
                type="button"
                onClick={() => { setUsername("inspector"); setPassword("demo"); }}
                className="px-4 py-2 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-[13px] text-[var(--ink)] font-semibold shadow-sm cursor-pointer transition-all hover:border-[var(--orange)] hover:text-[var(--orange)] hover:shadow-[0_4px_14px_rgba(255,87,34,0.15)] active:scale-95"
              >
                inspector / demo
              </button>
              <button
                type="button"
                onClick={() => { setUsername("supervisor"); setPassword("demo"); }}
                className="px-4 py-2 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-[13px] text-[var(--ink)] font-semibold shadow-sm cursor-pointer transition-all hover:border-[var(--orange)] hover:text-[var(--orange)] hover:shadow-[0_4px_14px_rgba(255,87,34,0.15)] active:scale-95"
              >
                supervisor / demo
              </button>
              <button
                type="button"
                onClick={() => { setUsername("consumer"); setPassword("demo"); }}
                className="px-4 py-2 rounded-full bg-[var(--bg-2)] border border-[var(--line)] text-[13px] text-[var(--ink)] font-semibold shadow-sm cursor-pointer transition-all hover:border-[var(--orange)] hover:text-[var(--orange)] hover:shadow-[0_4px_14px_rgba(255,87,34,0.15)] active:scale-95"
              >
                consumer / demo
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
