
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  AlertCircle,
  CalendarDays,
  Clock3,
  Database,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Loader2,
  Filter,
  ChevronDown,
} from "lucide-react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

type MonthlyAddition = {
  month: string;
  additions: number;
};

type RecentAddition = {
  cve_id: string;
  date_added: string;
  severity: string;
  vendor: string | null;
};

type YearlyTrend = {
  year: number;
  vulnerabilities: number;
  kev: number;
};

type TimelineData = {
  kev_activity?: {
    monthly_additions?: MonthlyAddition[];
    recent_additions?: RecentAddition[];
  };
  yearly_trend?: YearlyTrend[];
  summary?: {
    total_records?: number;
    kev_records?: number;
    non_kev_records?: number;
  };
};

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatMonth(value: string) {
  const date = new Date(`${value}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}

function formatDate(value: string) {
  if (!value) return "Unavailable";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function Panel({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  children: ReactNode;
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
  icon: ReactNode;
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

function SeverityBadge({ severity }: { severity: string }) {
  const normalized = severity.toUpperCase();

  const styles: Record<string, string> = {
    CRITICAL: "border-red-400/20 bg-red-400/10 text-red-300",
    HIGH: "border-orange-400/20 bg-orange-400/10 text-orange-300",
    MEDIUM: "border-yellow-400/20 bg-yellow-400/10 text-yellow-300",
    LOW: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  };

  return (
    <span
      className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold tracking-wide ${
        styles[normalized] ??
        "border-white/10 bg-white/5 text-slate-300"
      }`}
    >
      {normalized || "UNKNOWN"}
    </span>
  );
}

export default function Page() {
  const [data, setData] = useState<TimelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");

  const fetchTimeline = useCallback(async (signal?: AbortSignal) => {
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

      const result = (await response.json()) as TimelineData;

      if (!result.kev_activity) {
        throw new Error(
          "KEV activity data is missing from the API response."
        );
      }

      setData(result);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load timeline data."
      );

      setData(null);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchTimeline(controller.signal);

    return () => controller.abort();
  }, [fetchTimeline]);

  const monthlyData = useMemo(() => {
    const records = data?.kev_activity?.monthly_additions ?? [];

    return records.filter((item) => {
      if (startDate && item.month < startDate) return false;
      if (endDate && item.month > endDate) return false;

      return true;
    });
  }, [data, startDate, endDate]);

  const recentEvents = useMemo(() => {
    const records = data?.kev_activity?.recent_additions ?? [];

    return records.filter((item) => {
      if (startDate && item.date_added < startDate) return false;
      if (endDate && item.date_added > endDate) return false;

      if (
        severityFilter !== "ALL" &&
        item.severity.toUpperCase() !== severityFilter
      ) {
        return false;
      }

      return true;
    });
  }, [data, startDate, endDate, severityFilter]);

  const yearlyData = useMemo(() => {
    const records = data?.yearly_trend ?? [];

    return records.filter((item) => {
      const yearStart = `${item.year}-01-01`;
      const yearEnd = `${item.year}-12-31`;

      if (startDate && yearEnd < startDate) return false;
      if (endDate && yearStart > endDate) return false;

      return true;
    });
  }, [data, startDate, endDate]);

  const totalAdditions = monthlyData.reduce(
    (sum, item) => sum + item.additions,
    0
  );

  const highestMonth = monthlyData.length
    ? monthlyData.reduce((highest, item) =>
        item.additions > highest.additions ? item : highest
      )
    : null;

  const totalMonthlyRecords = data?.kev_activity?.monthly_additions?.length ?? 0;

  const latestMonth = data?.kev_activity?.monthly_additions?.at(-1);

  const maxMonthly = Math.max(
    ...monthlyData.map((item) => item.additions),
    1
  );

  const maxYearly = Math.max(
    ...yearlyData.map((item) => item.vulnerabilities),
    1
  );

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setSeverityFilter("ALL");
  };

  return (
    <WorkspaceShell title="Intelligence Timeline">
      <main className="min-h-screen space-y-6 bg-[#060d19] p-4 text-white md:p-7">

        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold tracking-[0.25em] text-cyan-400">
              <Activity size={14} />
              HISTORICAL INTELLIGENCE
            </div>

            <h1 className="text-3xl font-bold tracking-tight">
              Vulnerability Intelligence Timeline
            </h1>

            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Investigate historical vulnerability publication patterns
              and known exploited vulnerability additions.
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
              onClick={() => fetchTimeline()}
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

        {/* ERROR */}

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-400/[0.07] p-4 text-sm text-red-300">
            <AlertCircle size={18} />

            <div>
              <p className="font-semibold">
                Unable to load timeline data
              </p>

              <p className="mt-1 text-xs">{error}</p>

              <p className="mt-2 text-xs text-slate-400">
                Check FastAPI at {API_BASE_URL}.
              </p>
            </div>
          </div>
        )}

        {/* LOADING */}

        {loading && !data ? (
          <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0b1424]">
            <Loader2
              size={32}
              className="animate-spin text-cyan-400"
            />

            <p className="text-sm text-slate-400">
              Loading historical intelligence...
            </p>
          </div>
        ) : data ? (
          <>
            {/* DATE FILTERS */}

            <Panel
              title="Timeline Filters"
              subtitle="Filter historical activity using actual event dates"
              icon={<Filter size={18} />}
            >
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label className="mb-2 block text-xs text-slate-400">
                    Start date
                  </label>

                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#101d30] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs text-slate-400">
                    End date
                  </label>

                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#101d30] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs text-slate-400">
                    Event severity
                  </label>

                  <div className="relative">
                    <select
                      value={severityFilter}
                      onChange={(e) =>
                        setSeverityFilter(e.target.value)
                      }
                      className="w-full appearance-none rounded-xl border border-white/10 bg-[#101d30] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                    >
                      <option value="ALL">All severities</option>
                      <option value="CRITICAL">Critical</option>
                      <option value="HIGH">High</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="LOW">Low</option>
                    </select>

                    <ChevronDown
                      size={15}
                      className="pointer-events-none absolute right-3 top-3.5 text-slate-400"
                    />
                  </div>
                </div>

                <div className="flex items-end">
                  <button
                    onClick={clearFilters}
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.09]"
                  >
                    Clear filters
                  </button>
                </div>
              </div>

              <p className="mt-4 text-[11px] text-slate-500">
                Date filters apply to monthly KEV additions, yearly
                publication trends, and the recent events returned by
                the API.
              </p>
            </Panel>

            {/* SUMMARY CARDS */}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="KEV Additions in Selected Period"
                value={formatNumber(totalAdditions)}
                detail={`${monthlyData.length} monthly data points`}
                icon={<ShieldAlert size={18} />}
              />

              <StatCard
                label="Months Available"
                value={formatNumber(totalMonthlyRecords)}
                detail="Monthly KEV history returned by API"
                icon={<CalendarDays size={18} />}
              />

              <StatCard
                label="Highest Addition Month"
                value={
                  highestMonth
                    ? formatNumber(highestMonth.additions)
                    : "Unavailable"
                }
                detail={
                  highestMonth
                    ? formatMonth(highestMonth.month)
                    : "No matching months"
                }
                icon={<TrendingUp size={18} />}
              />

              <StatCard
                label="Latest Recorded Month"
                value={
                  latestMonth
                    ? formatNumber(latestMonth.additions)
                    : "Unavailable"
                }
                detail={
                  latestMonth
                    ? formatMonth(latestMonth.month)
                    : "No monthly data"
                }
                icon={<Clock3 size={18} />}
              />
            </div>

            {/* MONTHLY KEV TIMELINE */}

            <Panel
              title="Monthly KEV Addition Timeline"
              subtitle="Known exploited vulnerabilities added to the KEV catalog each month"
              icon={<Activity size={18} />}
            >
              {monthlyData.length ? (
                <>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-2xl font-bold text-white">
                        {formatNumber(totalAdditions)}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Total additions in selected period
                      </p>
                    </div>

                    <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-xs text-cyan-300">
                      {monthlyData.length} months
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <div className="flex min-w-[750px] items-end gap-2 border-b border-white/[0.08] pb-3">
                      {monthlyData.map((item) => {
                        const height =
                          (item.additions / maxMonthly) * 180;

                        return (
                          <div
                            key={item.month}
                            className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
                          >
                            <span className="text-[9px] text-slate-400 opacity-0 transition group-hover:opacity-100">
                              {item.additions}
                            </span>

                            <div
                              className="w-full max-w-7 rounded-t-md bg-gradient-to-t from-blue-700 to-cyan-400 transition-all duration-500 group-hover:brightness-125"
                              style={{
                                height: `${Math.max(height, item.additions > 0 ? 3 : 0)}px`,
                              }}
                              title={`${formatMonth(item.month)}: ${item.additions} additions`}
                            />

                            <span className="text-[9px] text-slate-500 [writing-mode:vertical-rl] sm:[writing-mode:horizontal-tb]">
                              {formatMonth(item.month)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">
                  No monthly additions found for this date range.
                </p>
              )}
            </Panel>

            {/* YEARLY PUBLICATION TREND */}

            <Panel
              title="Yearly Vulnerability Publication Trend"
              subtitle="Published vulnerability records and KEV records by year"
              icon={<TrendingUp size={18} />}
            >
              {yearlyData.length ? (
                <>
                  <div className="overflow-x-auto">
                    <div className="flex min-w-[650px] items-end gap-4 border-b border-white/[0.08] pb-3">
                      {yearlyData.map((item) => (
                        <div
                          key={item.year}
                          className="group flex min-w-0 flex-1 flex-col items-center gap-2"
                        >
                          <div className="flex h-[190px] w-full items-end justify-center">
                            <div
                              className="w-full max-w-10 rounded-t-md bg-gradient-to-t from-blue-700 to-cyan-400 transition-all duration-500 group-hover:brightness-125"
                              style={{
                                height: `${Math.max(
                                  (item.vulnerabilities / maxYearly) * 170,
                                  2
                                )}px`,
                              }}
                              title={`${item.year}: ${formatNumber(item.vulnerabilities)} vulnerabilities`}
                            />
                          </div>

                          <span className="text-[10px] text-slate-500">
                            {item.year}
                          </span>

                          <span className="text-[10px] text-cyan-300">
                            {formatNumber(item.vulnerabilities)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="mt-4 text-[11px] text-slate-500">
                    The chart displays yearly publication counts.
                    KEV counts are available in the underlying API data.
                  </p>
                </>
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">
                  No yearly trend records for this date range.
                </p>
              )}
            </Panel>

            {/* RECENT KEV EVENTS */}

            <Panel
              title="Recent KEV Additions"
              subtitle={`Showing matching records from the ${data.kev_activity?.recent_additions?.length ?? 0} recent events returned by the API`}
              icon={<ShieldCheck size={18} />}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  {recentEvents.length} matching records
                </p>

                <span className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] text-slate-400">
                  Source: NVD / KEV metadata
                </span>
              </div>

              {recentEvents.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[10px] uppercase tracking-wider text-slate-500">
                        <th className="px-3 py-3 font-semibold">CVE ID</th>
                        <th className="px-3 py-3 font-semibold">
                          Date Added
                        </th>
                        <th className="px-3 py-3 font-semibold">Vendor</th>
                        <th className="px-3 py-3 font-semibold">
                          Severity
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentEvents.map((item) => (
                        <tr
                          key={item.cve_id}
                          className="border-b border-white/[0.05] transition hover:bg-white/[0.025]"
                        >
                          <td className="px-3 py-4">
                            <span className="font-mono text-xs font-semibold text-cyan-300">
                              {item.cve_id}
                            </span>
                          </td>

                          <td className="px-3 py-4 text-xs text-slate-300">
                            {formatDate(item.date_added)}
                          </td>

                          <td className="px-3 py-4 text-xs text-slate-300">
                            {item.vendor || "Not listed"}
                          </td>

                          <td className="px-3 py-4">
                            <SeverityBadge severity={item.severity} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">
                  No recent KEV records match the selected filters.
                </p>
              )}
            </Panel>

            {/* DATA SOURCE */}

            <div className="rounded-2xl border border-white/[0.08] bg-[#0b1424] p-5">
              <div className="flex items-center gap-3">
                <Database size={18} className="text-cyan-300" />

                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Timeline Data Source
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    CyberShield FastAPI dashboard overview
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 text-xs text-slate-400 sm:grid-cols-2">
                <p>
                  Monthly KEV history:{" "}
                  <span className="text-slate-200">
                    {totalMonthlyRecords} records
                  </span>
                </p>

                <p>
                  Recent KEV events:{" "}
                  <span className="text-slate-200">
                    {data.kev_activity?.recent_additions?.length ?? 0} records
                  </span>
                </p>

                <p>
                  Publication trend years:{" "}
                  <span className="text-slate-200">
                    {data.yearly_trend?.length ?? 0} records
                  </span>
                </p>

                <p>
                  Last updated:{" "}
                  <span className="text-slate-200">
                    {lastUpdated || "Unavailable"}
                  </span>
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0b1424] p-10 text-center">
            <Database size={32} className="mx-auto text-slate-500" />

            <p className="mt-4 text-sm font-semibold text-white">
              No timeline data available
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Timeline analytics will appear when the API connection is restored.
            </p>
          </div>
        )}
      </main>
    </WorkspaceShell>
  );
}
