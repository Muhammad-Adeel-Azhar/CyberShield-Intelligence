"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const SPLASH_MS = 4000;

export default function SplashScreen({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShow(false), SPLASH_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.div
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#071019]"
          >
            {/* soft glow behind the shield */}
            <div className="pointer-events-none absolute h-[520px] w-[520px] rounded-full bg-cyan-400/10 blur-[120px]" />

            <motion.img
              src="/cybershield-icon.png"
              alt="CyberShield Intelligence logo"
              initial={{ opacity: 0, scale: 0.85, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              className="relative h-[240px] w-auto drop-shadow-[0_0_40px_rgba(45,212,191,0.35)]"
            />

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, duration: 0.9, ease: "easeOut" }}
              className="relative mt-10 text-5xl font-bold tracking-[0.18em] text-white md:text-6xl"
            >
              CYBERSHIELD
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.5, duration: 0.9, ease: "easeOut" }}
              className="relative mt-3 text-xl font-medium tracking-[0.7em] text-cyan-300 md:text-2xl"
            >
              INTELLIGENCE
            </motion.p>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 2.2, duration: 0.9 }}
              className="relative mt-6 text-xs tracking-[0.35em] text-slate-400"
            >
              ML-POWERED VULNERABILITY INTELLIGENCE
            </motion.p>

            <div className="relative mt-12 h-[3px] w-[280px] overflow-hidden rounded bg-white/10">
              <motion.div
                className="h-full bg-gradient-to-r from-teal-300 to-cyan-400"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: SPLASH_MS / 1000, ease: "linear" }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {children}
    </>
  );
}