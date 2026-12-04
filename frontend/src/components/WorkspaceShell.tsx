"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BrainCircuit,
  ChartNoAxesCombined,
  ChevronRight,
  Command,
  Database,
  Fingerprint,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  Network,
  Radar,
  ScanSearch,
  Search,
  ShieldCheck,
  Workflow,
  X,
  Bell,
} from "lucide-react";

const navigation = [
  { label: "Executive Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Vulnerability Explorer", href: "/vulnerability-explorer", icon: ScanSearch },
  { label: "Data Insights", href: "/data-insights", icon: ChartNoAxesCombined },
  { label: "Vulnerability Intelligence Timeline", href: "/intelligence-timeline", icon: Activity },
  { label: "Vendor Intelligence", href: "/vendor-intelligence", icon: Database },
  { label: "ML Prediction", href: "/ml-prediction", icon: BrainCircuit },
  { label: "Clustering Lab", href: "/clustering-lab", icon: Network },
  { label: "Model Evaluation", href: "/model-evaluation", icon: Workflow },
  { label: "Model Monitoring", href: "/model-monitoring", icon: Radar },
  { label: "Model Comparison", href: "/model-comparison", icon: ChartNoAxesCombined },
];

type WorkspaceShellProps = {
  children: ReactNode;
  title: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
};

export default function WorkspaceShell({
  children,
  title,
  searchValue,
  onSearchChange,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showResearchInfo, setShowResearchInfo] = useState(false);

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#050a12] text-slate-100 selection:bg-cyan-400/25">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-64 -top-64 h-[650px] w-[650px] rounded-full bg-blue-600/[0.075] blur-[150px]" />
        <div className="absolute right-[-260px] top-[20%] h-[650px] w-[650px] rounded-full bg-cyan-500/[0.055] blur-[160px]" />
        <div className="absolute bottom-[-300px] left-[30%] h-[600px] w-[600px] rounded-full bg-violet-600/[0.055] blur-[160px]" />
        <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(120,160,200,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(120,160,200,0.08)_1px,transparent_1px)] [background-size:70px_70px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#050a12]/10 to-[#050a12]" />
      </div>

      <div className="relative flex min-h-screen">
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.button
              type="button"
              aria-label="Close navigation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
            />
          )}
        </AnimatePresence>

        <aside className={`fixed inset-y-0 left-0 z-50 flex w-[285px] flex-col border-r border-white/[0.07] bg-[#07111f]/95 backdrop-blur-2xl transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}>
          <div className="flex h-[82px] items-center justify-between border-b border-white/[0.07] px-5">
            <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
              <Image
                src="/cybershield-logo.png"
                alt="CyberShield Intelligence logo"
                width={48}
                height={48}
                priority
                className="h-11 w-11 rounded-xl object-contain"
              />
              <div>
                <p className="text-[13px] font-bold tracking-[0.08em] text-white">CYBERSHIELD</p>
                <p className="mt-0.5 text-[9px] font-medium tracking-[0.25em] text-cyan-300/70">INTELLIGENCE</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-white lg:hidden"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-6">
            <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.23em] text-slate-500">WORKSPACE MODULES</p>
            <nav className="space-y-1">
              {navigation.map((item, index) => {
                const Icon = item.icon;
                const selected = pathname === item.href || (pathname === "/" && item.href === "/dashboard");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`group relative flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200 ${
                      selected
                        ? "border border-cyan-300/[0.13] bg-gradient-to-r from-cyan-400/[0.13] to-blue-500/[0.055] text-cyan-200 shadow-[inset_2px_0_0_#54e7f6]"
                        : "border border-transparent text-slate-400 hover:bg-white/[0.035] hover:text-slate-100"
                    }`}
                  >
                    <Icon size={16} className={selected ? "shrink-0 text-cyan-300" : "shrink-0 text-slate-400 group-hover:text-cyan-300"} />
                    <span className="text-[12.5px] font-medium leading-4">{item.label}</span>
                    {selected && <ChevronRight size={13} className="ml-auto shrink-0 text-cyan-300/70" />}
                    {!selected && <span className="ml-auto text-[10px] text-slate-500">{String(index + 1).padStart(2, "0")}</span>}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-7 border-t border-white/[0.06] pt-5">
              <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.23em] text-slate-500">RESEARCH ENVIRONMENT</p>
              <div className="space-y-1 px-3">
                <div className="flex items-center gap-3 py-2 text-slate-400">
                  <Database size={15} /><span className="text-[12px]">CVE research dataset</span>
                </div>
                <div className="flex items-center gap-3 py-2 text-slate-400">
                  <Workflow size={15} /><span className="text-[12px]">Model evaluation pipeline</span>
                </div>
                <div className="flex items-center gap-3 py-2 text-slate-400">
                  <Command size={15} /><span className="text-[12px]">Historical research workspace</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4">
            <div className="relative overflow-hidden rounded-2xl border border-cyan-300/10 bg-gradient-to-br from-cyan-400/[0.09] via-blue-500/[0.045] to-violet-500/[0.07] p-4">
              <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-cyan-400/10 blur-2xl" />
              <div className="relative flex items-center gap-2">
                <LockKeyhole size={13} className="text-cyan-300" />
                <span className="text-[9px] font-semibold tracking-[0.15em] text-cyan-200">RESEARCH MODE</span>
              </div>
              <p className="relative mt-2 text-[10px] leading-5 text-slate-400">Historical vulnerability analysis and model evaluation.</p>
              <div className="relative mt-3 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="text-[9px] font-medium tracking-[0.12em] text-slate-500">HISTORICAL DATASET</span>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between px-1">
              <span className="text-[10px] tracking-[0.12em] text-slate-500">CYBERSHIELD · v1.0</span>
              <Fingerprint size={13} className="text-slate-500" />
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-white/[0.065] bg-[#070e19]/80 px-4 backdrop-blur-2xl sm:px-7 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5 text-slate-300 lg:hidden"
                aria-label="Open menu"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>Workspace</span><ChevronRight size={11} /><span className="truncate text-slate-300">{title}</span>
                </div>
                <h1 className="mt-1 truncate text-sm font-semibold tracking-wide text-white sm:text-base">{title}</h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              {onSearchChange && (
                <div className="hidden h-10 w-[220px] items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 transition-colors focus-within:border-cyan-300/30 md:flex xl:w-[270px]">
                  <Search size={15} className="shrink-0 text-slate-500" />
                  <input
                    value={searchValue ?? ""}
                    onChange={(event) => onSearchChange(event.target.value)}
                    placeholder="Search classifiers..."
                    className="min-w-0 flex-1 bg-transparent text-[11px] text-slate-200 outline-none placeholder:text-slate-600"
                  />
                </div>
              )}
              <div className="hidden items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="text-[10px] font-medium text-slate-400">Historical dataset</span>
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowResearchInfo((value) => !value)}
                  aria-label="Research information"
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-slate-400 transition hover:border-cyan-300/20 hover:text-cyan-200"
                >
                  <Bell size={17} />
                </button>
                <AnimatePresence>
                  {showResearchInfo && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.97 }}
                      className="absolute right-0 top-12 z-50 w-[260px] rounded-2xl border border-white/10 bg-[#0b1727] p-4 shadow-2xl"
                    >
                      <p className="text-xs font-semibold text-white">Research environment</p>
                      <p className="mt-2 text-[11px] leading-5 text-slate-400">This platform presents historical analysis. It does not receive live threat alerts.</p>
                      <button type="button" onClick={() => setShowResearchInfo(false)} className="mt-3 text-[10px] font-semibold text-cyan-300">Close</button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <div className="hidden h-9 w-9 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-400/[0.09] sm:flex">
                <Fingerprint size={17} className="text-violet-300" />
              </div>
            </div>
          </header>

          <div className="relative z-10">{children}</div>
        </div>
      </div>
    </main>
  );
}