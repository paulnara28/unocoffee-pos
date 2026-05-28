/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { LoggedInUser, CashierUser, OwnerUser } from "../types";
import { Coffee, Lock, User, KeyRound, Eye, EyeOff, Sparkles, CheckCircle, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface LoginProps {
  onLoginSuccess: (user: LoggedInUser) => void;
  cashiers: CashierUser[];
  owners?: OwnerUser[];
}

export default function Login({ onLoginSuccess, cashiers = [], owners = [] }: LoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isTypingDemo, setIsTypingDemo] = useState(false);
  const [shakeTrigger, setShakeTrigger] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const normUser = username.trim().toLowerCase();

    // Check dynamic owners first
    const foundOwner = owners.find(
      (o) => o.id.trim().toLowerCase() === normUser && o.password === password
    );

    if (foundOwner) {
      onLoginSuccess({ username: foundOwner.username, role: "owner", loginId: foundOwner.id });
    } else {
      const foundCashier = cashiers.find(
        (c) => c.id.trim().toLowerCase() === normUser && c.password === password
      );
      if (foundCashier) {
        onLoginSuccess({ username: foundCashier.username, role: "kasir", loginId: foundCashier.id });
      } else if (normUser === "owner" && password === "owner12") {
        // Fallback fallback credentials
        onLoginSuccess({ username: "Owner", role: "owner", loginId: "owner" });
      } else {
        setError("Username atau password salah. Silakan periksa kembali!");
        setShakeTrigger(true);
        // Reset shake state after animation runs
        setTimeout(() => setShakeTrigger(false), 500);
      }
    }
  };

  // Helper to simulate typed auto-fill for demo accounts
  const handleAutoFill = (user: string, pass: string) => {
    if (isTypingDemo) return;
    setIsTypingDemo(true);
    setError("");
    
    // Quick clean animation clear
    setUsername("");
    setPassword("");

    let currUser = "";
    let currPass = "";
    
    const userTarget = user;
    const passTarget = pass;
    let uIdx = 0;
    let pIdx = 0;

    // Fast interval for typewriter simulation
    const typeUser = setInterval(() => {
      if (uIdx < userTarget.length) {
        currUser += userTarget[uIdx];
        setUsername(currUser);
        uIdx++;
      } else {
        clearInterval(typeUser);
        
        const typePass = setInterval(() => {
          if (pIdx < passTarget.length) {
            currPass += passTarget[pIdx];
            setPassword(currPass);
            pIdx++;
          } else {
            clearInterval(typePass);
            setIsTypingDemo(false);
          }
        }, 60);
      }
    }, 40);
  };

  return (
    <div id="login-container" className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 font-sans relative overflow-hidden select-none py-12">
      
      {/* Dynamic drifting background particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div 
          animate={{ 
            x: [0, 40, -40, 0], 
            y: [0, -50, 50, 0],
            rotate: [0, 180, 360]
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute top-1/4 left-10 w-48 h-48 bg-indigo-500/5 border-4 border-dashed border-indigo-500/10 rounded-full"
        />
        <motion.div 
          animate={{ 
            x: [0, -30, 30, 0], 
            y: [0, 40, -40, 0],
            rotate: [360, 180, 0]
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-1/4 right-10 w-56 h-56 bg-emerald-500/5 border-4 border-indigo-500/10 rounded-[4rem]"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ 
          opacity: 1, 
          scale: 1,
          x: shakeTrigger ? [0, -8, 8, -8, 8, 0] : 0
        }}
        transition={{ 
          scale: { type: "spring", stiffness: 300, damping: 25 },
          x: { duration: 0.4 }
        }}
        className="w-full max-w-md bg-white border-4 border-slate-950 rounded-2xl shadow-[12px_12px_0px_0px_rgba(15,23,42,1)] overflow-hidden z-10"
      >
        {/* Premium Header Decoration */}
        <div className="p-8 bg-slate-900 text-white text-center relative border-b-4 border-slate-950 overflow-hidden">
          {/* Neon Grid decoration */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:14px_24px] opacity-20 pointer-events-none"></div>
          
          <motion.div 
            whileHover={{ scale: 1.1, rotate: 12 }}
            className="mx-auto w-16 h-16 bg-white text-slate-900 rounded-xl flex items-center justify-center mb-4 border-3 border-indigo-500 shadow-[4px_4px_0px_0px_rgba(99,102,241,1)] cursor-grab"
          >
            <Coffee className="w-8 h-8 text-slate-900" />
          </motion.div>
          
          <h1 className="text-2xl font-display font-black tracking-tight uppercase relative">
            UNO<span className="text-yellow-400"> COFFEE</span> EXPRESS
          </h1>
          <p className="text-[10px] text-indigo-200 mt-1.5 uppercase tracking-widest font-mono font-black border border-indigo-500/30 px-3 py-1 rounded-full bg-slate-800/60 inline-flex items-center gap-1">
            ⚡ POINT OF SALE SYSTEM ⚡
          </p>
        </div>

        <div className="p-6 md:p-8 space-y-6">
          <form id="login-form" onSubmit={handleSubmit} className="space-y-4">
            <AnimatePresence mode="wait">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="p-3 bg-red-50 border-2 border-red-500 text-red-950 rounded-lg text-xs font-bold flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold text-red-700 block uppercase">LOGIN GAGAL</span>
                    <span>{error}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Username Input Field */}
            <div>
              <label className="block text-[10px] font-black text-slate-950 uppercase tracking-wider mb-1.5 flex justify-between items-center">
                <span>USERNAME</span>
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none transition-transform group-focus-within:scale-110">
                  <User className="h-4 w-4 text-slate-400 group-focus-within:text-indigo-600" />
                </div>
                <input
                  id="username-input"
                  type="text"
                  required
                  disabled={isTypingDemo}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-11 pr-3 py-3 border-2 border-slate-950 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100 focus:border-indigo-600 text-xs font-bold text-slate-900 placeholder:text-slate-400 font-mono transition-all"
                  placeholder="owner / id kasir"
                />
              </div>
            </div>

            {/* Password Input Field */}
            <div>
              <label className="block text-[10px] font-black text-slate-950 uppercase tracking-wider mb-1.5 flex justify-between items-center">
                <span>PASSWORD</span>
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="h-4 w-4 text-slate-400 group-focus-within:text-indigo-600" />
                </div>
                <input
                  id="password-input"
                  type={showPassword ? "text" : "password"}
                  required
                  disabled={isTypingDemo}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-11 pr-11 py-3 border-2 border-slate-950 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100 focus:border-indigo-600 text-xs font-bold text-slate-900 placeholder:text-slate-400 font-mono transition-all"
                  placeholder="••••••••"
                />
                
                {/* Visual Eye Button Toggle */}
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-900 focus:outline-none cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Auth Action Submission Button */}
            <button
              id="submit-login-button"
              type="submit"
              disabled={isTypingDemo}
              className={`w-full font-black py-3 px-4 rounded-xl border-2 border-slate-950 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] hover:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[2px] hover:translate-y-[2px] transition-all flex items-center justify-center gap-2 cursor-pointer ${
                isTypingDemo ? "bg-slate-200 text-slate-500 cursor-wait border-slate-300" : "bg-indigo-600 hover:bg-slate-950 text-white"
              }`}
            >
              <KeyRound className="w-4 h-4 animate-pulse" />
              <span className="uppercase tracking-wider text-xs font-mono">MASUK KE SISTEM POS</span>
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
