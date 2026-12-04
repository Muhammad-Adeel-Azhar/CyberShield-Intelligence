
"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import WorkspaceShell from "@/components/WorkspaceShell";
import CyberGlobe from "@/components/CyberGlobe";

import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Cpu,
  Database,
  FileSearch,
  Globe2,
  LayoutDashboard,
  LockKeyhole,
  Network,
  Radar,
  ScanSearch,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Workflow,
  Zap,
  RefreshCw,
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

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type DashboardData = {
  summary: {
    total_records: number;
    kev_records: number;
    non_kev_records: number;
    kev_rate: number;
    mean_cvss_kev: number | null;
  };
  yearly_trend: {
    year: number;
    vulnerabilities: number;
    kev: number;
  }[];
  year_range: {
    minimum: number;
    maximum: number;
  };
  class_distribution: {
    kev: number;
    non_kev: number;
  };
  severity_mix: Record<string, Record<string, number>>;
};

type Metric = {
  label: string;
  value: string;
  detail: string;
  icon: typeof Database;
  accent: string;
  tag: string;
};

type TooltipPayload = {
  name: string;
  value: number;
  color: string;
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

/* -------------------------------------------------------------------------- */
/* Navigation and module descriptions                                         */
/* -------------------------------------------------------------------------- */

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
      "Inspect available model evaluation results and historical performance indicators.",
    icon: Activity,
    color: "blue",
    status: "MODEL ANALYSIS",
  },
];

/* -------------------------------------------------------------------------- */
/* Formatting                                                                 */
/* -------------------------------------------------------------------------- */

const numberFormatter = new Intl.NumberFormat("en-US");

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "Unavailable";
  }

  return numberFormatter.format(value);
}

function formatDecimal(
  value: number | null | undefined,
  digits = 2
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "Unavailable";
  }

  return value.toFixed(digits);
}

function formatPercentage(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "Unavailable";
  }

  return `${value.toFixed(2)}%`;
}

/* -------------------------------------------------------------------------- */
/* Shared components                                                          */
/* -------------------------------------------------------------------------- */

function GlassPanel({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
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
  right?: ReactNode;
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
  metric: Metric;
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
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-400">
            {metric.label}
          </p>

          <div className="mt-3 break-words text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {metric.value}
          </div>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accentClasses[metric.accent]}`}
        >
          <Icon size={18} />
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
        <span className="text-[11px] text-slate-500">
          {metric.detail}
        </span>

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
  payload?: TooltipPayload[];
  label?: string | number;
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

          <span className="text-xs text-slate-400">
            {item.name}
          </span>

          <span className="ml-3 text-xs font-semibold text-white">
            {formatNumber(item.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function LoadingPanel() {
  return (
    <GlassPanel className="flex min-h-[190px] items-center justify-center p-6">
      <div className="text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-cyan-300/20 border-t-cyan-300" />
        <p className="text-xs font-medium text-slate-300">
          Loading actual research data
        </p>
        <p className="mt-1 text-[10px] text-slate-500">
          Connecting to the CyberShield API
        </p>
      </div>
    </GlassPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Main dashboard                                                             */
/* -------------------------------------------------------------------------- */

export default function DashboardPage() {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [dashboardData, setDashboardData] =
    useState<DashboardData | null>(null);

  const [apiLoading, setApiLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  /* ------------------------------------------------------------------------ */
  /* Fetch actual dashboard data                                              */
  /* ------------------------------------------------------------------------ */

  useEffect(() => {
    const controller = new AbortController();

    async function fetchDashboardData() {
      setApiLoading(true);
      setApiError(null);

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/dashboard/overview`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
            headers: {
              Accept: "application/json",
            },
          }
        );

        if (!response.ok) {
          throw new Error(
            `Dashboard API returned HTTP ${response.status}`
          );
        }

        const result: DashboardData = await response.json();

        if (
          !result ||
          !result.summary ||
          !Array.isArray(result.yearly_trend) ||
          !result.class_distribution ||
          !result.year_range
        ) {
          throw new Error(
            "The dashboard API returned an unexpected data structure."
          );
        }

        setDashboardData(result);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setDashboardData(null);

        setApiError(
          error instanceof Error
            ? error.message
            : "Unable to retrieve dashboard data."
        );
      } finally {
        if (!controller.signal.aborted) {
          setApiLoading(false);
        }
      }
    }

    fetchDashboardData();

    return () => controller.abort();
  }, [refreshKey]);

  /* ------------------------------------------------------------------------ */
  /* Real API-derived metrics                                                 */
  /* ------------------------------------------------------------------------ */

  const metrics = useMemo<Metric[]>(() => {
    if (!dashboardData) return [];

    const summary = dashboardData.summary;

    return [
      {
        label: "Total CVE records",
        value: formatNumber(summary.total_records),
        detail: "Records in research dataset",
        icon: Database,
        accent: "cyan",
        tag: "DATASET",
      },
      {
        label: "Known exploited",
        value: formatNumber(summary.kev_records),
        detail: "Records labelled as KEV",
        icon: ShieldAlert,
        accent: "violet",
        tag: "KEV",
      },
      {
        label: "Non-KEV records",
        value: formatNumber(summary.non_kev_records),
        detail: "Records not labelled as KEV",
        icon: Activity,
        accent: "blue",
        tag: "NON-KEV",
      },
      {
        label: "KEV percentage",
        value: formatPercentage(summary.kev_rate),
        detail: "Share of dataset records",
        icon: TrendingUp,
        accent: "green",
        tag: "DISTRIBUTION",
      },
      {
        label: "Mean KEV CVSS",
        value: formatDecimal(summary.mean_cvss_kev),
        detail: "Mean CVSS base score for KEV",
        icon: Cpu,
        accent: "cyan",
        tag: "CVSS",
      },
    ];
  }, [dashboardData]);

  const filteredTrend = useMemo(() => {
    if (!dashboardData) return [];

    return [...dashboardData.yearly_trend].sort(
      (a, b) => a.year - b.year
    );
  }, [dashboardData]);

  const navigateTo = (id: string) => {
    const routes: Record<string, string> = {
      intelligence: "/vulnerability-explorer",
      predictions: "/ml-prediction",
      models: "/model-comparison",
      monitoring: "/model-monitoring",
    };

    router.push(routes[id] ?? "/dashboard");
  };

  const refreshData = () => {
    setRefreshKey((current) => current + 1);
  };

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <WorkspaceShell
      title="Executive Dashboard"
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-7 sm:px-7 lg:px-10 lg:pt-9">

        {/* API status */}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                apiLoading
                  ? "animate-pulse bg-amber-400"
                  : apiError
                    ? "bg-red-400"
                    : "bg-emerald-400"
              }`}
            />

            <span className="text-[10px] font-semibold tracking-[0.15em] text-slate-400">
              {apiLoading
                ? "CONNECTING TO API"
                : apiError
                  ? "DATA SOURCE UNAVAILABLE"
                  : "LIVE API CONNECTION"}
            </span>
          </div>

          <button
            type="button"
            onClick={refreshData}
            disabled={apiLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-[10px] text-slate-400 transition hover:border-cyan-300/20 hover:text-cyan-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={12}
              className={apiLoading ? "animate-spin" : ""}
            />
            Refresh data
          </button>
        </div>

        {/* API error */}

        {apiError && (
          <GlassPanel className="mb-6 border-red-400/20 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  size={20}
                  className="mt-0.5 text-red-300"
                />

                <div>
                  <p className="text-sm font-semibold text-white">
                    Dashboard data could not be loaded
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {apiError}
                  </p>

                  <p className="mt-2 text-[10px] text-slate-500">
                    Confirm that your FastAPI server is running and that
                    the dashboard endpoint is accessible.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={refreshData}
                className="rounded-lg border border-red-300/20 bg-red-400/10 px-4 py-2 text-xs font-medium text-red-200 transition hover:bg-red-400/15"
              >
                Retry connection
              </button>
            </div>
          </GlassPanel>
        )}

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

          <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-black/10 px-6 py-3 sm:px-9">
            <div className="flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiError ? "bg-red-400" : "bg-emerald-400"
                }`}
              />

              <span className="text-[9px] font-medium tracking-[0.16em] text-slate-400">
                {apiError
                  ? "DATA CONNECTION UNAVAILABLE"
                  : "HISTORICAL RESEARCH ENVIRONMENT"}
              </span>
            </div>

            <span className="text-[9px] tracking-[0.14em] text-slate-600">
              CYBERSHIELD INTELLIGENCE PLATFORM
            </span>
          </div>
        </section>

        {/* Actual dataset metrics */}

        <section className="mb-10">
          <SectionHeading
            eyebrow="Platform overview"
            title="Research at a glance"
            description="Statistics calculated from the connected vulnerability research dataset."
            right={
              <div className="hidden items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">
                <Clock3 size={12} className="text-slate-500" />

                <span className="text-[9px] tracking-[0.1em] text-slate-500">
                  API DATA
                </span>
              </div>
            }
          />

          {apiLoading && !dashboardData ? (
            <LoadingPanel />
          ) : dashboardData ? (
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-5">
              {metrics.map((metric, index) => (
                <MetricCard
                  key={metric.label}
                  metric={metric}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <GlassPanel className="p-6">
              <p className="text-sm text-slate-300">
                Dataset metrics are unavailable because the API
                connection has not succeeded.
              </p>
            </GlassPanel>
          )}
        </section>

        {/* Actual yearly analytics */}

        <section className="mb-10">
          <SectionHeading
            eyebrow="Data intelligence"
            title="Vulnerability analytics"
            description="Yearly vulnerability counts returned by the connected research dataset."
            right={
              <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2">
                <SlidersHorizontal size={12} className="text-slate-500" />

                <span className="text-[9px] font-medium tracking-[0.12em] text-slate-400">
                  YEARLY VIEW
                </span>
              </div>
            }
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_0.85fr]">
            <GlassPanel className="p-4 sm:p-6">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-white">
                    Yearly vulnerability trend
                  </p>

                  <p className="mt-1 text-[10px] text-slate-500">
                    Actual yearly records and KEV counts from the API
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-cyan-400" />

                    <span className="text-[10px] text-slate-400">
                      Total vulnerabilities
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-violet-400" />

                    <span className="text-[10px] text-slate-400">
                      KEV records
                    </span>
                  </div>
                </div>
              </div>

              {apiLoading && !dashboardData ? (
                <LoadingPanel />
              ) : filteredTrend.length > 0 ? (
                <div className="h-[260px] w-full sm:h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={filteredTrend}
                      margin={{
                        top: 12,
                        right: 5,
                        left: -20,
                        bottom: 0,
                      }}
                    >
                      <defs>
                        <linearGradient
                          id="vulnerabilityGradient"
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
                          id="kevGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#9885ff"
                            stopOpacity={0.22}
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
                        dataKey="year"
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: "#64748b",
                          fontSize: 9,
                        }}
                        dy={10}
                      />

                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: "#64748b",
                          fontSize: 9,
                        }}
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
                        dataKey="vulnerabilities"
                        name="Total vulnerabilities"
                        stroke="#39dff5"
                        strokeWidth={2.5}
                        fill="url(#vulnerabilityGradient)"
                        activeDot={{
                          r: 4,
                          fill: "#39dff5",
                          stroke: "#0b1422",
                          strokeWidth: 2,
                        }}
                      />

                      <Area
                        type="monotone"
                        dataKey="kev"
                        name="KEV records"
                        stroke="#9885ff"
                        strokeWidth={2}
                        fill="url(#kevGradient)"
                        activeDot={{
                          r: 4,
                          fill: "#9885ff",
                          stroke: "#0b1422",
                          strokeWidth: 2,
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex min-h-[260px] items-center justify-center text-center">
                  <p className="text-xs text-slate-500">
                    No yearly trend records were returned by the API.
                  </p>
                </div>
              )}
            </GlassPanel>

            {/* Actual dataset coverage */}

            <GlassPanel className="flex flex-col p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">
                    Dataset coverage
                  </p>

                  <p className="mt-1 text-[10px] text-slate-500">
                    Published-year range from the API
                  </p>
                </div>

                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-400/[0.08] text-violet-300">
                  <Workflow size={17} />
                </div>
              </div>

              {dashboardData ? (
                <>
                  <div className="mt-8">
                    <p className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">
                      DATASET YEAR RANGE
                    </p>

                    <div className="mt-3 flex items-center gap-3">
                      <span className="text-3xl font-semibold tracking-tight text-white">
                        {dashboardData.year_range.minimum}
                      </span>

                      <div className="h-px flex-1 bg-gradient-to-r from-cyan-300/50 to-violet-300/50" />

                      <span className="text-3xl font-semibold tracking-tight text-white">
                        {dashboardData.year_range.maximum}
                      </span>
                    </div>
                  </div>

                  <div className="mt-7 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                      <span className="text-[11px] text-slate-400">
                        Earliest published year
                      </span>

                      <span className="text-xs font-semibold text-white">
                        {dashboardData.year_range.minimum}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                      <span className="text-[11px] text-slate-400">
                        Latest published year
                      </span>

                      <span className="text-xs font-semibold text-white">
                        {dashboardData.year_range.maximum}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        Trend records returned
                      </span>

                      <span className="text-xs font-semibold text-white">
                        {formatNumber(dashboardData.yearly_trend.length)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-auto border-t border-white/[0.07] pt-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        size={13}
                        className="text-emerald-400"
                      />

                      <span className="text-[10px] text-slate-400">
                        Coverage derived from dataset metadata
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <p className="mt-8 text-xs text-slate-500">
                  Dataset coverage is unavailable until the API responds.
                </p>
              )}
            </GlassPanel>
          </div>
        </section>

        {/* Actual KEV class distribution */}

        <section className="mb-10">
          <SectionHeading
            eyebrow="Dataset composition"
            title="KEV class distribution"
            description="Actual labelled record counts returned by the dashboard API."
          />

          {dashboardData ? (
            <GlassPanel className="p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Known Exploited Vulnerabilities
                      </p>

                      <p className="mt-1 text-[10px] text-slate-500">
                        KEV-labelled records
                      </p>
                    </div>

                    <span className="text-lg font-semibold text-violet-300">
                      {formatNumber(
                        dashboardData.class_distribution.kev
                      )}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.055]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-violet-300"
                      style={{
                        width: `${
                          dashboardData.summary.total_records > 0
                            ? Math.min(
                                100,
                                (dashboardData.class_distribution.kev /
                                  dashboardData.summary.total_records) *
                                  100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Non-KEV records
                      </p>

                      <p className="mt-1 text-[10px] text-slate-500">
                        Records not labelled as KEV
                      </p>
                    </div>

                    <span className="text-lg font-semibold text-cyan-300">
                      {formatNumber(
                        dashboardData.class_distribution.non_kev
                      )}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.055]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-cyan-300"
                      style={{
                        width: `${
                          dashboardData.summary.total_records > 0
                            ? Math.min(
                                100,
                                (dashboardData.class_distribution.non_kev /
                                  dashboardData.summary.total_records) *
                                  100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-start gap-2 border-t border-white/[0.07] pt-4">
                <ShieldAlert
                  size={13}
                  className="mt-0.5 shrink-0 text-cyan-300"
                />

                <p className="text-[10px] leading-5 text-slate-500">
                  Class counts are read directly from the API response.
                  Percentages in the bars are calculated from the returned
                  total-record count.
                </p>
              </div>
            </GlassPanel>
          ) : (
            <GlassPanel className="p-6">
              <p className="text-xs text-slate-500">
                Class distribution is unavailable until dataset data loads.
              </p>
            </GlassPanel>
          )}
        </section>

        {/* Model evaluation data availability */}

        <section id="models" className="mb-10 scroll-mt-28">
          <SectionHeading
            eyebrow="Machine learning"
            title="Model evaluation"
            description="Evaluation figures will be displayed only after they are retrieved from actual model reports."
          />

          <GlassPanel className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-300/[0.08] text-violet-300">
                  <BrainCircuit size={20} />
                </div>

                <div>
                  <p className="text-sm font-semibold text-white">
                    Evaluation report integration
                  </p>

                  <p className="mt-1 max-w-xl text-xs leading-6 text-slate-400">
                    The dashboard overview endpoint does not currently
                    provide model comparison scores or verified
                    training, validation and test periods.
                  </p>
                </div>
              </div>

              <span className="rounded-lg border border-amber-300/15 bg-amber-300/[0.06] px-3 py-2 text-[9px] font-semibold tracking-[0.13em] text-amber-200">
                NOT CONNECTED
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  title: "Model scores",
                  detail: "Unavailable from this endpoint",
                  icon: TrendingUp,
                },
                {
                  title: "Evaluation periods",
                  detail: "Not yet verified from reports",
                  icon: Clock3,
                },
                {
                  title: "Model comparison",
                  detail: "Requires actual report data",
                  icon: BarChart3,
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-white/[0.06] bg-black/15 p-4"
                  >
                    <Icon size={16} className="mb-3 text-slate-500" />

                    <p className="text-xs font-semibold text-slate-300">
                      {item.title}
                    </p>

                    <p className="mt-1 text-[10px] text-slate-500">
                      {item.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 border-t border-white/[0.07] pt-4">
              <button
                type="button"
                onClick={() => navigateTo("models")}
                className="inline-flex items-center gap-2 text-[11px] font-medium text-cyan-300 transition hover:text-cyan-200"
              >
                Open Model Comparison
                <ArrowUpRight size={13} />
              </button>
            </div>
          </GlassPanel>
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
                  transition={{
                    duration: 0.45,
                    delay: index * 0.08,
                  }}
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

        {/* Prediction and monitoring */}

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
              information to classify whether a CVE appears in the
              dated CISA Known Exploited Vulnerabilities snapshot used
              for the research label.
            </p>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
              <span className="flex items-center gap-2 text-[10px] text-slate-500">
                <Zap size={13} className="text-violet-300" />
                Research classification target
              </span>

              <button
                type="button"
                onClick={() => navigateTo("predictions")}
                className="text-[10px] font-medium text-cyan-300 hover:text-cyan-200"
              >
                Open module
              </button>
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
              Review evaluation outputs and model behavior using
              available research results. This dashboard does not
              represent live production monitoring or real-time
              threat detection.
            </p>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
              <span className="flex items-center gap-2 text-[10px] text-slate-500">
                <FileSearch size={13} className="text-blue-300" />
                Evaluation report integration
              </span>

              <button
                type="button"
                onClick={() => navigateTo("monitoring")}
                className="text-[10px] font-medium text-cyan-300 hover:text-cyan-200"
              >
                Open module
              </button>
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
