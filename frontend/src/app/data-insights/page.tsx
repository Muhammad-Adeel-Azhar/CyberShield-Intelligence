
"use client";

import { useCallback, useEffect, useState } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CalendarDays,
  Database,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Loader2,
  Target,
} from "lucide-react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

type Distribution = Record<string, number>;

type Overview = {
  summary?: {
    total_records?: number;
    kev_records?: number;
    non_kev_records?: number;
    kev_rate?: number;
    mean_cvss_kev?: number | null;
  };
  year_range?: {
    min?: number;
    max?: number;
  };
  class_distribution?: {
    kev?: number;
    non_kev?: number;
  };
  severity_mix?: {
    kev?: Distribution;
    non_kev?: Distribution;
  };
  attack_vector_stats?: {
    attack_vector: string;
    records: number;
    kev: number;
    kev_rate: number;
  }[];
  cvss_distribution?: {
    range_start: number;
    range_end: number;
    count: number;
  }[];
  yearly_trend?: {
    year: number;
    vulnerabilities: number;
    kev: number;
  }[];
  top_cwe?: {
    cwe_category: string;
    count: number;
  }[];
  methodology?: string;
};

function number(value: number | undefined) {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function Panel({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#0b1424]/90 p-5 shadow-xl shadow-black/10">
      <div className="mb-6 flex items-start gap-3">
        <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-2 text-cyan-300">
          {icon}
        </div>
        <div>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0b1424] p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        <div className="rounded-xl bg-cyan-400/10 p-2 text-cyan-300">
          {icon}
        </div>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-white">
        {value}
      </p>
      <p className="mt-2 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

function HorizontalBars({
  items,
  emptyMessage,
  suffix = "",
}: {
  items: { label: string; value: number }[];
  emptyMessage: string;
  suffix?: string;
}) {
  const maximum = Math.max(...items.map((item) => item.value), 1);

  if (!items.length) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={`${item.label}-${index}`}>
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <span className="truncate text-slate-300">{item.label}</span>
            <span className="font-mono text-slate-400">
              {number(item.value)}
              {suffix}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-700"
              style={{
                width: `${Math.max(
                  (item.value / maximum) * 100,
                  item.value > 0 ? 1 : 0
                )}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function TrendChart({
  items,
}: {
  items: NonNullable<Overview["yearly_trend"]>;
}) {
  if (!items.length) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        Yearly trend data unavailable.
      </p>
    );
  }

  const max = Math.max(...items.map((item) => item.vulnerabilities), 1);

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[650px] items-end gap-3 border-b border-white/[0.08] pb-3">
        {items.map((item) => (
          <div
            key={item.year}
            className="group flex min-w-0 flex-1 flex-col items-center gap-2"
          >
            <div className="flex h-[190px] w-full items-end justify-center gap-1">
              <div
                className="w-5 rounded-t-md bg-gradient-to-t from-blue-700 to-cyan-400 transition-all duration-700 group-hover:brightness-125"
                style={{
                  height: `${Math.max(
                    (item.vulnerabilities / max) * 170,
                    2
                  )}px`,
                }}
                title={`${item.year}: ${number(item.vulnerabilities)} vulnerabilities`}
              />
              <div
                className="w-3 rounded-t-md bg-amber-400 transition-all duration-700"
                style={{
                  height: `${Math.max((item.kev / max) * 170, 2)}px`,
                }}
                title={`${item.year}: ${number(item.kev)} KEV records`}
              />
            </div>
            <span className="text-[10px] text-slate-500">{item.year}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-5 text-xs text-slate-400">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm bg-cyan-400" />
          Total vulnerabilities
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm bg-amber-400" />
          KEV records
        </span>
      </div>
    </div>
  );
}

export default function Page() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const fetchInsights = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/dashboard/overview`,
        {
          cache: "no-store",
          signal,
        }
      );

      if (!response.ok) {
        throw new Error(`API returned HTTP ${response.status}`);
      }

      const result = (await response.json()) as Overview;

      if (!result.summary || !result.class_distribution) {
        throw new Error("Required analytics fields are missing from the API.");
      }

      setData(result);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;

      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve analytics data."
      );
      setData(null);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchInsights(controller.signal);
    return () => controller.abort();
  }, [fetchInsights]);

  const summary = data?.summary;
  const classes = data?.class_distribution;
  const severity = data?.severity_mix;

  const classItems = [
    { label: "KEV", value: classes?.kev ?? 0 },
    { label: "Non-KEV", value: classes?.non_kev ?? 0 },
  ];

  const severityItems = [
    {
      label: "Low",
      kev: severity?.kev?.Low,
      nonKev: severity?.non_kev?.Low,
    },
    {
      label: "Medium",
      kev: severity?.kev?.Medium,
      nonKev: severity?.non_kev?.Medium,
    },
    {
      label: "High",
      kev: severity?.kev?.High,
      nonKev: severity?.non_kev?.High,
    },
    {
      label: "Critical",
      kev: severity?.kev?.Critical,
      nonKev: severity?.non_kev?.Critical,
    },
  ];

  const attackItems =
    data?.attack_vector_stats?.map((item) => ({
      label: item.attack_vector,
      value: item.records,
    })) ?? [];

  const cvssItems =
    data?.cvss_distribution?.map((item) => ({
      label: `${item.range_start.toFixed(1)} – ${item.range_end.toFixed(1)}`,
      value: item.count,
    })) ?? [];

  const cweItems =
    data?.top_cwe?.map((item) => ({
      label: item.cwe_category,
      value: item.count,
    })) ?? [];

  return (
    <WorkspaceShell title="Data Insights">
      <main className="min-h-screen space-y-6 bg-[#060d19] p-4 text-white md:p-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold tracking-[0.25em] text-cyan-400">
              <Activity size={14} />
              DATASET ANALYTICS
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              Data Insights
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Explore real vulnerability distributions, severity patterns,
              attack vectors, and research-focused analytics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                error
                  ? "border-red-400/20 bg-red-400/10 text-red-300"
                  : loading
                    ? "border-yellow-400/20 bg-yellow-400/10 text-yellow-300"
                    : "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  error
                    ? "bg-red-400"
                    : loading
                      ? "bg-yellow-400"
                      : "bg-emerald-400"
                }`}
              />
              {error ? "API OFFLINE" : loading ? "CONNECTING" : "LIVE API"}
            </div>

            <button
              onClick={() => fetchInsights()}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.09] disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-400/[0.07] p-4 text-sm text-red-300">
            <AlertCircle size={18} />
            <div>
              <p className="font-semibold">Unable to load live analytics</p>
              <p className="mt-1 text-xs">{error}</p>
              <p className="mt-2 text-xs text-slate-400">
                Check that FastAPI is running at {API_BASE_URL}.
              </p>
            </div>
          </div>
        )}

        {loading && !data ? (
          <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0b1424]">
            <Loader2 size={32} className="animate-spin text-cyan-400" />
            <p className="text-sm text-slate-400">
              Loading actual dataset analytics...
            </p>
          </div>
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Vulnerability Records"
                value={number(summary?.total_records)}
                detail="Modeling dataset records"
                icon={<Database size={18} />}
              />
              <StatCard
                label="Known Exploited Vulnerabilities"
                value={number(summary?.kev_records)}
                detail="Records marked as KEV"
                icon={<ShieldAlert size={18} />}
              />
              <StatCard
                label="Non-KEV Records"
                value={number(summary?.non_kev_records)}
                detail="Records not marked as KEV"
                icon={<ShieldCheck size={18} />}
              />
              <StatCard
                label="KEV Rate"
                value={
                  summary?.kev_rate != null
                    ? `${summary.kev_rate.toFixed(2)}%`
                    : "Unavailable"
                }
                detail="Percentage of modeling records"
                icon={<TrendingUp size={18} />}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0b1424] p-5 lg:col-span-2">
                <div className="flex items-center gap-3">
                  <CalendarDays className="text-cyan-300" size={19} />
                  <div>
                    <p className="text-sm font-semibold">Dataset Coverage</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Actual publication-year range
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex items-end gap-5">
                  <div>
                    <p className="text-3xl font-bold">
                      {data.yearly_trend?.length
                       ? Math.min(...data.yearly_trend.map((item) => item.year))
                       : "Unavailable"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">First year</p>
                  </div>
                  <div className="pb-3 text-slate-600">—</div>
                  <div>
                    <p className="text-3xl font-bold text-cyan-300">
                      {data.yearly_trend?.length
                        ? Math.max(...data.yearly_trend.map((item) => item.year))
                        : "Unavailable"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Latest year</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0b1424] p-5">
                <p className="text-xs text-slate-400">
                  Mean CVSS of KEV
                </p>
                <p className="mt-4 text-3xl font-bold">
                  {summary?.mean_cvss_kev != null
                    ? summary.mean_cvss_kev.toFixed(2)
                    : "Unavailable"}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Calculated from KEV records
                </p>
              </div>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <Panel
                title="KEV vs Non-KEV Distribution"
                subtitle="Actual classification record counts"
                icon={<ShieldCheck size={18} />}
              >
                <HorizontalBars
                  items={classItems}
                  emptyMessage="Class distribution unavailable."
                />
              </Panel>

              <Panel
                title="Severity Distribution"
                subtitle="Severity percentages, separated by KEV status"
                icon={<BarChart3 size={18} />}
              >
                {severityItems.some(
                  (item) =>
                    item.kev !== undefined || item.nonKev !== undefined
                ) ? (
                  <div className="space-y-5">
                    {severityItems.map((item) => (
                      <div key={item.label}>
                        <p className="mb-2 text-xs font-semibold text-slate-300">
                          {item.label}
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                              <span>KEV</span>
                              <span>
                                {item.kev != null
                                  ? `${item.kev.toFixed(2)}%`
                                  : "Unavailable"}
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{
                                  width: `${Math.min(item.kev ?? 0, 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                              <span>Non-KEV</span>
                              <span>
                                {item.nonKev != null
                                  ? `${item.nonKev.toFixed(2)}%`
                                  : "Unavailable"}
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full bg-cyan-400"
                                style={{
                                  width: `${Math.min(item.nonKev ?? 0, 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Severity distribution unavailable.
                  </p>
                )}
              </Panel>

              <Panel
                title="Attack Vector Analysis"
                subtitle="Vulnerability records by attack vector"
                icon={<Target size={18} />}
              >
                <HorizontalBars
                  items={attackItems}
                  emptyMessage="Attack vector statistics unavailable."
                />
                {data.attack_vector_stats?.length ? (
                  <div className="mt-5 border-t border-white/[0.08] pt-4">
                    <p className="mb-3 text-xs font-semibold text-slate-400">
                      KEV rate by attack vector
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {data.attack_vector_stats.map((item) => (
                        <div
                          key={item.attack_vector}
                          className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                        >
                          <p className="text-[10px] text-slate-500">
                            {item.attack_vector}
                          </p>
                          <p className="mt-1 text-lg font-bold text-cyan-300">
                            {item.kev_rate.toFixed(2)}%
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Panel>

              <Panel
                title="CVSS Score Distribution"
                subtitle="Actual CVSS score ranges and record counts"
                icon={<TrendingUp size={18} />}
              >
                <HorizontalBars
                  items={cvssItems}
                  emptyMessage="CVSS distribution unavailable."
                />
              </Panel>
            </div>

            <Panel
              title="Yearly Vulnerability Trend"
              subtitle="Published vulnerability records and KEV records by year"
              icon={<CalendarDays size={18} />}
            >
              <TrendChart items={data.yearly_trend ?? []} />
            </Panel>

            <Panel
              title="Top CWE Categories"
              subtitle="Most frequently recorded weakness categories"
              icon={<ShieldAlert size={18} />}
            >
              <HorizontalBars
                items={cweItems}
                emptyMessage="CWE category statistics unavailable."
              />
            </Panel>

            <div className="flex flex-col justify-between gap-2 border-t border-white/[0.08] pt-4 text-[11px] text-slate-500 sm:flex-row">
              <p>Data source: CyberShield FastAPI analytics endpoint</p>
              <p>Last updated: {lastUpdated || "Not available"}</p>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0b1424] p-10 text-center">
            <Database size={32} className="mx-auto text-slate-500" />
            <p className="mt-4 text-sm font-semibold">
              No analytics data available
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Analytics will appear when the API connection is restored.
            </p>
          </div>
        )}
      </main>
    </WorkspaceShell>
  );
}
