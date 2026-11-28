"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Bell,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Command,
  Cpu,
  Database,
  FileSearch,
  Fingerprint,
  Gauge,
  Globe2,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  Network,
  Radar,
  ScanSearch,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  TrendingUp,
  Workflow,
  X,
  Zap,
  CircleDot,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import CyberGlobe from "@/components/CyberGlobe";

const navigation = [
  { label: "Overview", id: "overview", icon: LayoutDashboard },
  { label: "Vulnerability Intel", id: "intelligence", icon: Radar },
  { label: "Predictions", id: "predictions", icon: BrainCircuit },
  { label: "Model Comparison", id: "models", icon: BarChart3 },
  { label: "Model Monitoring", id: "monitoring", icon: Activity },
];

const monthlyData = [
  { month: "JAN", detected: 32, analyzed: 46 },
  { month: "FEB", detected: 46, analyzed: 58 },
  { month: "MAR", detected: 39, analyzed: 53 },
  { month: "APR", detected: 64, analyzed: 76 },
  { month: "MAY", detected: 52, analyzed: 69 },
  { month: "JUN", detected: 78, analyzed: 91 },
  { month: "JUL", detected: 68, analyzed: 84 },
  { month: "AUG", detected: 94, analyzed: 108 },
  { month: "SEP", detected: 76, analyzed: 96 },
  { month: "OCT", detected: 108, analyzed: 121 },
  { month: "NOV", detected: 91, analyzed: 113 },
  { month: "DEC", detected: 125, analyzed: 139 },
];

const models = [
  { name: "K-Nearest Neighbors", short: "KNN", score: 0.0336, color: "#55e6ff" },
  { name: "Random Forest", short: "RF", score: 0.0289, color: "#8c83ff" },
  { name: "Gradient Boosting", short: "GB", score: 0.0248, color: "#46c9b7" },
  { name: "Decision Tree", short: "DT", score: 0.0234, color: "#e5b86b" },
  { name: "Multi-Layer Perceptron", short: "MLP", score: 0.0218, color: "#ed8bb8" },
  { name: "AdaBoost", short: "ADA", score: 0.0213, color: "#719bff" },
];

const metrics = [
  {
    label: "Research dataset",
    value: "CVE",
    detail: "Historical vulnerability records",
    icon: Database,
    accent: "cyan",
    tag: "DATASET",
  },
  {
    label: "ML classifiers",
    value: "06",
    detail: "Models evaluated",
    icon: BrainCircuit,
    accent: "violet",
    tag: "MODELS",
  },
  {
    label: "Validation period",
    value: "2023",
    detail: "Model selection period",
    icon: CalendarDays,
    accent: "blue",
    tag: "VALIDATION",
  },
  {
    label: "Final test period",
    value: "2024",
    detail: "Held-out evaluation period",
    icon: ShieldCheck,
    accent: "green",
    tag: "FINAL TEST",
  },
];

const modules = [
  {
    id: "intelligence",
    number: "01",
    title: "Vulnerability Intelligence",
    description:
      "Explore historical CVE records and the research dataset used by the platform.",
    icon: ScanSearch,
    color: "cyan",
    status: "DATA EXPLORATION",
  },
  {
    id: "predictions",
    number: "02",
    title: "AI Prediction Engine",
    description:
      "Review the machine-learning classification workflow and prediction outputs.",
    icon: BrainCircuit,
    color: "violet",
    status: "ML CLASSIFICATION",
  },
  {
    id: "monitoring",
    number: "03",
    title: "Model Monitoring",
    description:
      "Inspect model evaluation results and historical performance indicators.",
    icon: Activity,
    color: "blue",
    status: "MODEL ANALYSIS",
  },
];

function GlassPanel({
  children,
  className = "",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.075] bg-[#0b1422]/75 shadow-[0_18px_70px_rgba(0,0,0,0.22)] backdrop-blur-2xl ${className}`}
    >
      {children}
    </section>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  right,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-cyan-300/75">
            {eyebrow}
          </span>
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 max-w-2xl text-xs leading-5 text-slate-400 sm:text-sm">
            {description}
          </p>
        )}
      </div>
      {right}
    </div>
  );
}

function MetricCard({
  metric,
  index,
}: {
  metric: (typeof metrics)[number];
  index: number;
}) {
  const Icon = metric.icon;

  const accentClasses: Record<string, string> = {
    cyan: "text-cyan-300 bg-cyan-400/10 border-cyan-300/15",
    violet: "text-violet-300 bg-violet-400/10 border-violet-300/15",
    blue: "text-blue-300 bg-blue-400/10 border-blue-300/15",
    green: "text-emerald-300 bg-emerald-400/10 border-emerald-300/15",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.45, delay: index * 0.07 }}
      whileHover={{ y: -4 }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.075] bg-[#0c1727]/80 p-4 transition-colors duration-300 hover:border-cyan-300/20 sm:p-5"
    >
      <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-cyan-400/[0.035] blur-3xl transition-all group-hover:bg-cyan-400/[0.09]" />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400">{metric.label}</p>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-[2.1rem]">
            {metric.value}
          </div>
        </div>

        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl border ${accentClasses[metric.accent]}`}
        >
          <Icon size={18} />
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
        <span className="text-[11px] text-slate-500">{metric.detail}</span>
        <span className="text-[9px] font-semibold tracking-[0.15em] text-slate-600">
          {metric.tag}
        </span>
      </div>
    </motion.div>
  );
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-white/10 bg-[#081321]/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
      <p className="mb-2 text-[10px] font-semibold tracking-[0.18em] text-slate-400">
        {label}
      </p>
      {payload.map((item) => (
        <div key={item.name} className="flex items-center gap-2 py-0.5">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: item.color }}
          />
          <span className="text-xs text-slate-400">{item.name}</span>
          <span className="ml-3 text-xs font-semibold text-white">
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}


export default function DashboardPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredModels = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return models;
    return models.filter(
      (model) =>
        model.name.toLowerCase().includes(query) ||
        model.short.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const navigateTo = (id: string) => {
    const routes: Record<string, string> = {
      intelligence: "/vulnerability-explorer",
      predictions: "/ml-prediction",
      models: "/model-comparison",
      monitoring: "/model-monitoring",
    };
    router.push(routes[id] ?? "/dashboard");
  };

  return (
    <WorkspaceShell
      title="Executive Dashboard"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
    >
          <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-7 sm:px-7 lg:px-10 lg:pt-9">
            {/* Hero */}
            <section
              id="overview"
              className="relative mb-9 scroll-mt-28 overflow-hidden rounded-[26px] border border-white/[0.085] bg-[#091525]/75 shadow-[0_25px_100px_rgba(0,0,0,0.28)]"
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_45%,rgba(29,113,190,0.15),transparent_48%),linear-gradient(110deg,rgba(10,25,44,0.96),rgba(7,15,28,0.84))]" />
              <div className="pointer-events-none absolute inset-0 opacity-[0.14] [background-image:linear-gradient(rgba(110,160,210,0.13)_1px,transparent_1px),linear-gradient(90deg,rgba(110,160,210,0.13)_1px,transparent_1px)] [background-size:44px_44px]" />

              <div className="relative grid min-h-[490px] items-center lg:grid-cols-[0.88fr_1.12fr]">
                {/* Hero copy */}
                <div className="relative z-10 px-6 pb-0 pt-8 sm:px-9 lg:px-11 lg:py-12">
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.65 }}
                  >
                    <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/[0.055] px-3 py-1.5">
                      <Sparkles size={12} className="text-cyan-300" />
                      <span className="text-[9px] font-semibold tracking-[0.2em] text-cyan-200">
                        AI-POWERED CYBERSECURITY RESEARCH
                      </span>
                    </div>

                    <h2 className="mt-7 max-w-[560px] text-[2.4rem] font-semibold leading-[1.08] tracking-[-0.055em] text-white sm:text-5xl xl:text-[3.65rem]">
                      Intelligence
                      <br />
                      for a{" "}
                      <span className="bg-gradient-to-r from-cyan-300 via-blue-300 to-violet-300 bg-clip-text text-transparent">
                        safer digital
                      </span>
                      <br />
                      world.
                    </h2>

                    <p className="mt-5 max-w-[430px] text-[13px] leading-7 text-slate-400 sm:text-sm">
                      Explore vulnerability intelligence, machine-learning
                      classification, and model evaluation through one
                      unified research environment.
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigateTo("intelligence")}
                        className="group inline-flex items-center gap-2 rounded-xl border border-cyan-200/20 bg-gradient-to-r from-cyan-400/20 to-blue-500/20 px-4 py-3 text-[11px] font-semibold text-cyan-100 shadow-[0_0_28px_rgba(34,211,238,0.09)] transition-all hover:border-cyan-200/40 hover:shadow-[0_0_35px_rgba(34,211,238,0.18)]"
                      >
                        Explore intelligence
                        <ArrowUpRight
                          size={14}
                          className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateTo("models")}
                        className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.025] px-4 py-3 text-[11px] font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                      >
                        Compare models
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-white/[0.07] pt-5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
                          <LockKeyhole size={13} />
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Research-focused
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-400/10 text-violet-300">
                          <Cpu size={13} />
                        </span>
                        <span className="text-[10px] text-slate-400">
                          ML-powered
                        </span>
                      </div>
                    </div>
                  </motion.div>
                </div>

                {/* Globe visual */}
                <div className="relative min-w-0 px-2 pb-2 pt-0 sm:px-5 lg:px-0 lg:py-3">
                  <div className="pointer-events-none absolute left-1/2 top-1/2 h-[350px] w-[350px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/[0.13] blur-[100px] sm:h-[470px] sm:w-[470px]" />

                  <div className="relative mx-auto w-full max-w-[690px]">
                    {/* Outer scanning frame */}
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{
                        duration: 85,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-cyan-300/[0.13]"
                    />

                    <motion.div
                      animate={{ rotate: -360 }}
                      transition={{
                        duration: 110,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[98%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-violet-300/[0.10]"
                    />

                    <div className="relative z-10">
                      <CyberGlobe />
                    </div>

                    {/* Globe HUD */}
                    <div className="pointer-events-none absolute left-[5%] top-[12%] z-20 hidden rounded-xl border border-cyan-300/15 bg-[#071321]/75 px-3 py-2 backdrop-blur-xl sm:block">
                      <div className="flex items-center gap-2">
                        <Globe2 size={13} className="text-cyan-300" />
                        <span className="text-[9px] font-semibold tracking-[0.17em] text-cyan-100">
                          GLOBAL INTELLIGENCE
                        </span>
                      </div>
                      <p className="mt-1 text-[8px] tracking-[0.12em] text-slate-500">
                        3D VISUALIZATION
                      </p>
                    </div>

                    <div className="pointer-events-none absolute bottom-[12%] right-[3%] z-20 hidden rounded-xl border border-violet-300/15 bg-[#071321]/75 px-3 py-2 backdrop-blur-xl sm:block">
                      <div className="flex items-center gap-2">
                        <Network size={13} className="text-violet-300" />
                        <span className="text-[9px] font-semibold tracking-[0.17em] text-violet-100">
                          NETWORK LAYERS
                        </span>
                      </div>
                      <p className="mt-1 text-[8px] tracking-[0.12em] text-slate-500">
                        DECORATIVE VISUALIZATION
                      </p>
                    </div>

                    {/* Corner markers */}
                    {[
                      "left-5 top-5",
                      "right-5 top-5 rotate-90",
                      "bottom-5 left-5 -rotate-90",
                      "bottom-5 right-5 rotate-180",
                    ].map((position, index) => (
                      <div
                        key={index}
                        className={`pointer-events-none absolute z-20 h-5 w-5 ${position}`}
                      >
                        <div className="absolute left-0 top-0 h-3 w-3 border-l border-t border-cyan-300/50" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Hero bottom strip */}
              <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-black/10 px-6 py-3 sm:px-9">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span className="text-[9px] font-medium tracking-[0.16em] text-slate-400">
                    HISTORICAL ANALYSIS ENVIRONMENT
                  </span>
                </div>
                <span className="text-[9px] tracking-[0.14em] text-slate-600">
                  CYBERSHIELD INTELLIGENCE PLATFORM
                </span>
              </div>
            </section>

            {/* Metric cards */}
            <section className="mb-10">
              <SectionHeading
                eyebrow="Platform overview"
                title="Research at a glance"
                description="A snapshot of the dataset, model evaluation periods, and research scope."
                right={
                  <div className="hidden items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">
                    <Clock3 size={12} className="text-slate-500" />
                    <span className="text-[9px] tracking-[0.1em] text-slate-500">
                      HISTORICAL DATA
                    </span>
                  </div>
                }
              />

              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
                {metrics.map((metric, index) => (
                  <MetricCard
                    key={metric.label}
                    metric={metric}
                    index={index}
                  />
                ))}
              </div>
            </section>

            {/* Analytics */}
            <section className="mb-10">
              <SectionHeading
                eyebrow="Data intelligence"
                title="Vulnerability analytics"
                description="Illustrative monthly activity visualization for the dashboard interface."
                right={
                  <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2">
                    <SlidersHorizontal size={12} className="text-slate-500" />
                    <span className="text-[9px] font-medium tracking-[0.12em] text-slate-400">
                      MONTHLY VIEW
                    </span>
                    <ChevronDown size={12} className="text-slate-600" />
                  </div>
                }
              />

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_0.85fr]">
                <GlassPanel className="p-4 sm:p-6">
                  <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Monthly activity overview
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        Sample visualization · Not measured dataset totals
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-cyan-400" />
                        <span className="text-[10px] text-slate-400">
                          Detected
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-violet-400" />
                        <span className="text-[10px] text-slate-400">
                          Analyzed
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="h-[260px] w-full sm:h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={monthlyData}
                        margin={{ top: 12, right: 5, left: -20, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="detectedGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#39dff5"
                              stopOpacity={0.28}
                            />
                            <stop
                              offset="95%"
                              stopColor="#39dff5"
                              stopOpacity={0}
                            />
                          </linearGradient>
                          <linearGradient
                            id="analyzedGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#9885ff"
                              stopOpacity={0.17}
                            />
                            <stop
                              offset="95%"
                              stopColor="#9885ff"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>

                        <CartesianGrid
                          stroke="rgba(148,163,184,0.09)"
                          strokeDasharray="4 6"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="month"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#64748b",
                            fontSize: 9,
                            letterSpacing: 1,
                          }}
                          dy={10}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "#64748b", fontSize: 9 }}
                        />
                        <Tooltip
                          content={<CustomTooltip />}
                          cursor={{
                            stroke: "rgba(103,232,249,0.2)",
                            strokeDasharray: "4 4",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="analyzed"
                          name="Analyzed"
                          stroke="#9885ff"
                          strokeWidth={2}
                          fill="url(#analyzedGradient)"
                          activeDot={{
                            r: 4,
                            fill: "#9885ff",
                            stroke: "#0b1422",
                            strokeWidth: 2,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="detected"
                          name="Detected"
                          stroke="#39dff5"
                          strokeWidth={2.5}
                          fill="url(#detectedGradient)"
                          activeDot={{
                            r: 4,
                            fill: "#39dff5",
                            stroke: "#0b1422",
                            strokeWidth: 2,
                          }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </GlassPanel>

                {/* Research methodology panel */}
                <GlassPanel className="flex flex-col p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Evaluation timeline
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        Dataset split strategy
                      </p>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-400/[0.08] text-violet-300">
                      <Workflow size={17} />
                    </div>
                  </div>

                  <div className="mt-7 space-y-0">
                    <div className="relative flex gap-4 pb-7">
                      <div className="absolute bottom-0 left-[13px] top-7 w-px bg-gradient-to-b from-cyan-400/50 to-blue-400/30" />
                      <div className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-400/10">
                        <Database size={12} className="text-cyan-300" />
                      </div>
                      <div className="pt-0.5">
                        <p className="text-xs font-semibold text-white">
                          Training dataset
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          2016 – 2022
                        </p>
                        <span className="mt-2 inline-block rounded-md border border-cyan-300/10 bg-cyan-300/[0.06] px-2 py-1 text-[8px] font-semibold tracking-[0.13em] text-cyan-200">
                          MODEL TRAINING
                        </span>
                      </div>
                    </div>

                    <div className="relative flex gap-4 pb-7">
                      <div className="absolute bottom-0 left-[13px] top-7 w-px bg-gradient-to-b from-blue-400/40 to-violet-400/30" />
                      <div className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-blue-300/30 bg-blue-400/10">
                        <SlidersHorizontal
                          size={12}
                          className="text-blue-300"
                        />
                      </div>
                      <div className="pt-0.5">
                        <p className="text-xs font-semibold text-white">
                          Validation dataset
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          2023
                        </p>
                        <span className="mt-2 inline-block rounded-md border border-blue-300/10 bg-blue-300/[0.06] px-2 py-1 text-[8px] font-semibold tracking-[0.13em] text-blue-200">
                          MODEL SELECTION
                        </span>
                      </div>
                    </div>

                    <div className="relative flex gap-4">
                      <div className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-violet-300/30 bg-violet-400/10">
                        <ShieldCheck size={12} className="text-violet-300" />
                      </div>
                      <div className="pt-0.5">
                        <p className="text-xs font-semibold text-white">
                          Final test dataset
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          2024
                        </p>
                        <span className="mt-2 inline-block rounded-md border border-violet-300/10 bg-violet-300/[0.06] px-2 py-1 text-[8px] font-semibold tracking-[0.13em] text-violet-200">
                          HELD-OUT EVALUATION
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto border-t border-white/[0.07] pt-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-emerald-400" />
                      <span className="text-[10px] text-slate-400">
                        Final test period kept separate from model selection
                      </span>
                    </div>
                  </div>
                </GlassPanel>
              </div>
            </section>

            {/* Model comparison */}
            <section id="models" className="mb-10 scroll-mt-28">
              <SectionHeading
                eyebrow="Machine learning"
                title="Model performance"
                description="Six classifiers evaluated using validation Average Precision (AP)."
                right={
                  <div className="rounded-lg border border-cyan-300/10 bg-cyan-300/[0.045] px-3 py-2">
                    <span className="text-[9px] font-semibold tracking-[0.14em] text-cyan-200">
                      VALIDATION · 2023
                    </span>
                  </div>
                }
              />

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.3fr_0.7fr]">
                <GlassPanel className="p-5 sm:p-6">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Classifier comparison
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        Average Precision · Higher is better
                      </p>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2">
                      <Gauge size={13} className="text-cyan-300" />
                      <span className="text-[9px] text-slate-400">
                        AP SCORE
                      </span>
                    </div>
                  </div>

                  <div className="mb-4 flex h-9 items-center gap-3 rounded-lg border border-white/[0.06] bg-black/15 px-3 md:hidden">
                    <Search size={14} className="text-slate-500" />
                    <input
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Filter classifiers..."
                      className="min-w-0 flex-1 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-5">
                    {filteredModels.map((model, index) => (
                      <motion.div
                        key={model.short}
                        initial={{ opacity: 0, x: -12 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: index * 0.06 }}
                      >
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className="flex h-8 w-9 shrink-0 items-center justify-center rounded-lg border text-[9px] font-bold"
                              style={{
                                color: model.color,
                                borderColor: `${model.color}30`,
                                backgroundColor: `${model.color}12`,
                              }}
                            >
                              {model.short}
                            </div>
                            <span className="truncate text-xs font-medium text-slate-300">
                              {model.name}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-semibold text-white">
                            {model.score.toFixed(4)}
                          </span>
                        </div>

                        <div className="h-[7px] overflow-hidden rounded-full bg-white/[0.055]">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{
                              width: `${(model.score / models[0].score) * 100}%`,
                            }}
                            viewport={{ once: true }}
                            transition={{
                              duration: 0.9,
                              delay: index * 0.08,
                              ease: "easeOut",
                            }}
                            className="h-full rounded-full"
                            style={{
                              background: `linear-gradient(90deg, ${model.color}90, ${model.color})`,
                              boxShadow: `0 0 14px ${model.color}40`,
                            }}
                          />
                        </div>
                      </motion.div>
                    ))}

                    {filteredModels.length === 0 && (
                      <div className="rounded-xl border border-dashed border-white/10 py-10 text-center">
                        <Search
                          size={20}
                          className="mx-auto mb-2 text-slate-600"
                        />
                        <p className="text-xs text-slate-400">
                          No matching classifier found.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="mt-2 text-[10px] text-cyan-300 hover:text-cyan-200"
                        >
                          Clear search
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-7 flex items-start gap-2 border-t border-white/[0.07] pt-4">
                    <CircleDot
                      size={13}
                      className="mt-0.5 shrink-0 text-cyan-300"
                    />
                    <p className="text-[10px] leading-5 text-slate-500">
                      Average Precision is emphasized because the
                      classification task has a substantial class imbalance.
                      These are validation results, not final test results.
                    </p>
                  </div>
                </GlassPanel>

                <div className="flex flex-col gap-4">
                  <GlassPanel className="relative flex-1 p-5 sm:p-6">
                    <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-cyan-400/[0.08] blur-3xl" />

                    <div className="relative flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Top validation result
                        </p>
                        <p className="mt-1 text-[10px] text-slate-500">
                          Highest Average Precision
                        </p>
                      </div>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-300/15 bg-cyan-300/[0.08] text-cyan-300">
                        <TrendingUp size={17} />
                      </div>
                    </div>

                    <div className="relative mt-7">
                      <p className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">
                        K-NEAREST NEIGHBORS
                      </p>
                      <div className="mt-2 flex items-end gap-2">
                        <span className="text-5xl font-semibold tracking-[-0.06em] text-white">
                          0.0336
                        </span>
                        <span className="mb-1.5 text-[10px] text-slate-500">
                          AP
                        </span>
                      </div>
                      <div className="mt-5 h-px bg-gradient-to-r from-cyan-300/40 via-blue-400/20 to-transparent" />
                      <p className="mt-4 text-[11px] leading-5 text-slate-400">
                        KNN achieved the highest validation Average
                        Precision among the six evaluated classifiers.
                      </p>
                    </div>
                  </GlassPanel>

                  <GlassPanel className="p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-300/[0.08] text-violet-300">
                        <ShieldAlert size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Evaluation note
                        </p>
                        <p className="mt-1 text-[10px] text-slate-500">
                          Metric interpretation
                        </p>
                      </div>
                    </div>
                    <p className="mt-4 text-[11px] leading-5 text-slate-400">
                      A low AP score should be interpreted in the context of
                      the rare positive class and the dataset&apos;s
                      class distribution. Compare metrics together rather
                      than treating one score as a complete measure of model
                      quality.
                    </p>
                  </GlassPanel>
                </div>
              </div>
            </section>

            {/* Intelligence modules */}
            <section id="intelligence" className="mb-10 scroll-mt-28">
              <SectionHeading
                eyebrow="Platform capabilities"
                title="Intelligence modules"
                description="The main research areas available in the CyberShield platform."
              />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {modules.map((module, index) => {
                  const Icon = module.icon;
                  const colorMap: Record<string, string> = {
                    cyan: "text-cyan-300 border-cyan-300/15 bg-cyan-300/[0.08]",
                    violet:
                      "text-violet-300 border-violet-300/15 bg-violet-300/[0.08]",
                    blue: "text-blue-300 border-blue-300/15 bg-blue-300/[0.08]",
                  };

                  return (
                    <motion.button
                      key={module.id}
                      type="button"
                      onClick={() => navigateTo(module.id)}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.45, delay: index * 0.08 }}
                      whileHover={{ y: -5 }}
                      className="group relative overflow-hidden rounded-2xl border border-white/[0.075] bg-[#0b1524]/80 p-5 text-left transition-colors hover:border-cyan-300/20 sm:p-6"
                    >
                      <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-cyan-400/[0.035] blur-3xl transition-all group-hover:bg-cyan-400/[0.09]" />

                      <div className="relative flex items-start justify-between">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border ${colorMap[module.color]}`}
                        >
                          <Icon size={20} />
                        </div>
                        <span className="font-mono text-[10px] text-slate-700">
                          / {module.number}
                        </span>
                      </div>

                      <div className="relative mt-6">
                        <h3 className="text-sm font-semibold text-white transition-colors group-hover:text-cyan-100">
                          {module.title}
                        </h3>
                        <p className="mt-2 min-h-[48px] text-[11px] leading-5 text-slate-500">
                          {module.description}
                        </p>
                      </div>

                      <div className="relative mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                        <span className="text-[8px] font-semibold tracking-[0.15em] text-slate-600">
                          {module.status}
                        </span>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] text-slate-500 transition-all group-hover:border-cyan-300/20 group-hover:bg-cyan-300/10 group-hover:text-cyan-200">
                          <ArrowUpRight size={14} />
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </section>

            {/* Prediction and monitoring anchors */}
            <section
              id="predictions"
              className="mb-5 scroll-mt-28 grid grid-cols-1 gap-4 lg:grid-cols-2"
            >
              <GlassPanel className="p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-300/[0.08] text-violet-300">
                    <BrainCircuit size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Prediction research
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Machine-learning classification
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-[11px] leading-6 text-slate-400">
                  The prediction workflow uses historical vulnerability
                  information to classify whether a CVE appears in the dated
                  CISA Known Exploited Vulnerabilities snapshot used for the
                  research label.
                </p>
                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.07] pt-4">
                  <Zap size={13} className="text-violet-300" />
                  <span className="text-[10px] text-slate-500">
                    Research classification target
                  </span>
                </div>
              </GlassPanel>

              <GlassPanel
                id="monitoring"
                className="scroll-mt-28 p-5 sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-300/15 bg-blue-300/[0.08] text-blue-300">
                    <Activity size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Model monitoring
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Historical evaluation environment
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-[11px] leading-6 text-slate-400">
                  Review evaluation outputs and model behavior using the
                  available research results. This section does not represent
                  live production monitoring or real-time threat detection.
                </p>
                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.07] pt-4">
                  <FileSearch size={13} className="text-blue-300" />
                  <span className="text-[10px] text-slate-500">
                    Validation and test analysis
                  </span>
                </div>
              </GlassPanel>
            </section>

            {/* Footer */}
            <footer className="mt-9 flex flex-col justify-between gap-4 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck size={15} className="text-cyan-300" />
                  <span className="text-[10px] font-semibold tracking-[0.17em] text-slate-300">
                    CYBERSHIELD INTELLIGENCE
                  </span>
                </div>
                <p className="mt-2 text-[10px] text-slate-600">
                  Cybersecurity vulnerability research and machine-learning
                  analysis platform.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-[9px] tracking-[0.1em] text-slate-500">
                  HISTORICAL DATA
                </span>
                <span className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-[9px] tracking-[0.1em] text-slate-500">
                  ML RESEARCH
                </span>
                <span className="text-[9px] text-slate-700">
                  © 2026
                </span>
              </div>
            </footer>
          </div>
    </WorkspaceShell>
  );
}
