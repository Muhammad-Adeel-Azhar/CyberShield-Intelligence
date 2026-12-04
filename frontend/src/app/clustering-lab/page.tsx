
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Database,
  GitBranch,
  Layers3,
  RefreshCw,
  Search,
  ShieldCheck,
  Target,
  TrendingDown,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ClusterRow = {
  cluster: string;
  rows: string;
  kev: string;
  kev_rate_pct: string;
  mean_cvss: string;
  mean_desc_words: string;
  mean_year: string;
  pct_network: string;
  pct_conf_high: string;
  lift_vs_overall: string;
};

type ElbowRow = {
  k: string;
  inertia: string;
  silhouette: string;
  inertia_drop_pct: string;
};

type DBSCANGridRow = {
  min_samples: string;
  eps: string;
  approx_core_pct: string;
  neighbours_per_row: string;
  clusters: string;
  noise_pct: string;
  largest_cluster_pct: string;
  note: string;
};

type KMeansSummary = {
  sample_rows: number;
  sample_kev: number;
  seed: number;
  k: number;
  inertia: number;
  silhouette: number;
  ari: number;
  nmi: number;
  ari_chance_p95: number;
  nmi_chance_p95: number;
  pca_variance_explained_2d: number;
  is_kev_used_as_input: boolean;
};

type DBSCANSummary = {
  sample_rows: number;
  sample_kev: number;
  seed: number;
  eps: number;
  min_samples: number;
  clusters: number;
  core_points: number;
  noise_points: number;
  ari: number;
  nmi: number;
  ari_clustered_only: number;
  nmi_clustered_only: number;
  ari_chance_p95: number;
  nmi_chance_p95: number;
  pca_variance_explained_2d: number;
  is_kev_used_as_input: boolean;
};

type ApiResponse = {
  source: string;
  evaluation: string;
  feature_count: number;
  is_kev_used_as_input: boolean;
  kmeans: {
    summary: KMeansSummary;
    clusters: ClusterRow[];
    elbow: ElbowRow[];
  };
  dbscan: {
    summary: DBSCANSummary;
    clusters: ClusterRow[];
    grid: DBSCANGridRow[];
  };
  figures: {
    kmeans_elbow: string;
    kmeans_pca: string;
    dbscan_kdistance: string;
    dbscan_pca: string;
  };
  caveat: string;
  error?: string;
};

const panel =
  "rounded-2xl border border-white/[0.08] bg-[#0b1422]/75 shadow-[0_18px_70px_rgba(0,0,0,0.22)] backdrop-blur-2xl";

const chartTooltipStyle = {
  background: "#101d30",
  border: "1px solid rgba(148,163,184,0.2)",
  borderRadius: 12,
  color: "#e2e8f0",
};

const numberValue = (value?: string | number | null) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatNumber = (
  value?: string | number | null,
  digits = 3
) => {
  const parsed = numberValue(value);
  return parsed === null ? "—" : parsed.toFixed(digits);
};

const formatInteger = (value?: string | number | null) => {
  const parsed = numberValue(value);
  return parsed === null ? "—" : parsed.toLocaleString();
};

const formatPercent = (value?: string | number | null, digits = 1) => {
  const parsed = numberValue(value);
  return parsed === null ? "—" : `${parsed.toFixed(digits)}%`;
};

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accent = "cyan",
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  accent?: "cyan" | "violet" | "blue" | "amber";
}) {
  const accents = {
    cyan: "text-cyan-300",
    violet: "text-violet-300",
    blue: "text-blue-300",
    amber: "text-amber-300",
  };

  return (
    <div className={`${panel} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <Icon size={19} className={accents[accent]} />
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-white">
        {value}
      </p>
      <p className="mt-2 text-xs leading-5 text-slate-500">{detail}</p>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5">
      <p className="text-[10px] font-bold tracking-[0.2em] text-cyan-300">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-xl font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-400">{description}</p>
    </div>
  );
}

function ClusterTable({
  rows,
  search,
  onSearchChange,
  title,
  description,
}: {
  rows: ClusterRow[];
  search: string;
  onSearchChange: (value: string) => void;
  title: string;
  description: string;
}) {
  const filtered = rows.filter((row) =>
    row.cluster.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className={`${panel} mb-6 overflow-hidden`}>
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Filter cluster ID..."
            className="w-full rounded-xl border border-white/10 bg-[#07111e] py-2.5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[950px] text-left text-sm">
          <thead className="bg-white/[0.025] text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-4">Cluster</th>
              <th className="px-5 py-4">Records</th>
              <th className="px-5 py-4">KEV records</th>
              <th className="px-5 py-4">KEV rate</th>
              <th className="px-5 py-4">Mean CVSS</th>
              <th className="px-5 py-4">Mean description words</th>
              <th className="px-5 py-4">Network %</th>
              <th className="px-5 py-4">High confidentiality %</th>
              <th className="px-5 py-4">KEV lift</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr
                key={row.cluster}
                className="border-t border-white/[0.055] transition hover:bg-white/[0.025]"
              >
                <td className="px-5 py-4 font-semibold text-cyan-200">
                  {row.cluster === "-1" ? "Noise (-1)" : row.cluster}
                </td>
                <td className="px-5 py-4 text-white">
                  {formatInteger(row.rows)}
                </td>
                <td className="px-5 py-4 text-slate-300">
                  {formatInteger(row.kev)}
                </td>
                <td className="px-5 py-4 text-amber-200">
                  {formatPercent(row.kev_rate_pct, 3)}
                </td>
                <td className="px-5 py-4 text-slate-300">
                  {formatNumber(row.mean_cvss)}
                </td>
                <td className="px-5 py-4 text-slate-300">
                  {formatNumber(row.mean_desc_words, 1)}
                </td>
                <td className="px-5 py-4 text-slate-300">
                  {formatPercent(row.pct_network)}
                </td>
                <td className="px-5 py-4 text-slate-300">
                  {formatPercent(row.pct_conf_high)}
                </td>
                <td className="px-5 py-4 text-violet-200">
                  {formatNumber(row.lift_vs_overall, 3)}×
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={9}
                  className="px-5 py-10 text-center text-sm text-slate-500"
                >
                  No matching clusters found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="border-t border-white/[0.06] px-5 py-3 text-xs text-slate-500">
        Showing {filtered.length} of {rows.length} cluster records.
      </div>
    </section>
  );
}

export default function ClusteringLabPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"kmeans" | "dbscan">("kmeans");
  const [kmeansSearch, setKmeansSearch] = useState("");
  const [dbscanSearch, setDbscanSearch] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/clustering-lab", {
        cache: "no-store",
      });

      const result: ApiResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load clustering results.");
      }

      if (!result.kmeans?.summary || !result.dbscan?.summary) {
        throw new Error("The clustering API returned incomplete experiment data.");
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const kmeansChartData = useMemo(
    () =>
      (data?.kmeans.elbow ?? []).map((row) => ({
        k: Number(row.k),
        inertia: Number(row.inertia),
        silhouette: Number(row.silhouette),
        drop: numberValue(row.inertia_drop_pct),
      })),
    [data]
  );

  const kmeansProfileData = useMemo(
    () =>
      (data?.kmeans.clusters ?? []).map((row) => ({
        cluster: `Cluster ${row.cluster}`,
        records: Number(row.rows),
        kev: Number(row.kev),
        kevRate: Number(row.kev_rate_pct),
      })),
    [data]
  );

  const dbscanProfileData = useMemo(
    () =>
      (data?.dbscan.clusters ?? []).map((row) => ({
        cluster: row.cluster === "-1" ? "Noise" : `Cluster ${row.cluster}`,
        records: Number(row.rows),
        kevRate: Number(row.kev_rate_pct),
      })),
    [data]
  );

  const dbscanGridData = useMemo(
    () =>
      (data?.dbscan.grid ?? []).map((row) => ({
        setting: `${row.min_samples} / ${row.eps}`,
        minSamples: Number(row.min_samples),
        eps: Number(row.eps),
        clusters: Number(row.clusters),
        noise: Number(row.noise_pct),
        largest: Number(row.largest_cluster_pct),
        core: Number(row.approx_core_pct),
      })),
    [data]
  );

  const totalKmeansRecords = data?.kmeans.clusters.reduce(
    (sum, row) => sum + (numberValue(row.rows) ?? 0),
    0
  ) ?? 0;

  const totalDbscanRecords = data?.dbscan.clusters.reduce(
    (sum, row) => sum + (numberValue(row.rows) ?? 0),
    0
  ) ?? 0;

  const activeSummary =
    activeTab === "kmeans" ? data?.kmeans.summary : data?.dbscan.summary;

  return (
    <WorkspaceShell title="Clustering Lab">
      <main className="mx-auto max-w-[1500px] px-4 pb-12 pt-8 sm:px-7 lg:px-10">
        {/* Page header */}
        <section className={`${panel} relative mb-6 overflow-hidden p-6 sm:p-8`}>
          <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-cyan-400/[0.09] blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-violet-500/[0.10] blur-[90px]" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-1.5 text-xs font-semibold tracking-[0.16em] text-cyan-200">
                <Layers3 size={14} />
                UNSUPERVISED ANALYSIS
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Clustering Lab
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
                Explore vulnerability patterns through K-Means and DBSCAN
                clustering, inspect cluster profiles, and evaluate the
                structure discovered in the research feature space.
              </p>
            </div>

            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.08] px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:border-cyan-300/40 hover:bg-cyan-300/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh experiment
            </button>
          </div>

          <div className="relative mt-7 flex flex-wrap gap-3">
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Dataset: <strong className="text-cyan-200">2016–2022 training sample</strong>
            </span>
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Sample: <strong className="text-cyan-200">20,000 records</strong>
            </span>
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Features: <strong className="text-cyan-200">162 transformed</strong>
            </span>
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Methods: <strong className="text-slate-200">K-Means + DBSCAN</strong>
            </span>
          </div>
        </section>

        {/* Loading */}
        {loading && (
          <div className={`${panel} flex min-h-64 flex-col items-center justify-center gap-4`}>
            <RefreshCw className="animate-spin text-cyan-300" size={30} />
            <p className="text-sm text-slate-400">
              Loading saved clustering experiments...
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className={`${panel} flex flex-col items-center justify-center gap-4 p-10 text-center`}>
            <AlertCircle size={34} className="text-rose-400" />
            <h2 className="text-lg font-semibold text-white">
              Could not load clustering experiments
            </h2>
            <p className="max-w-xl text-sm text-slate-400">{error}</p>
            <button
              onClick={loadData}
              className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-300/15"
            >
              Try again
            </button>
          </div>
        )}

        {/* Main content */}
        {!loading && !error && data && (
          <>
            {/* Research integrity notice */}
            <div className="mb-6 flex gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.045] p-4">
              <ShieldCheck className="mt-0.5 shrink-0 text-amber-300" size={20} />
              <div>
                <p className="text-sm font-semibold text-amber-100">
                  Research integrity and feature separation
                </p>
                <p className="mt-1 text-xs leading-6 text-slate-400">
                  KEV labels were excluded from clustering inputs and used
                  only after clustering for evaluation and cluster profiling.
                  These are descriptive unsupervised experiments, not
                  predictive classifiers or evidence of exploitation.
                </p>
              </div>
            </div>

            {/* Global metrics */}
            <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Training sample"
                value={formatInteger(data.kmeans.summary.sample_rows)}
                detail="Shared sample used by both clustering methods"
                icon={Database}
                accent="cyan"
              />
              <MetricCard
                label="Transformed features"
                value={String(data.feature_count)}
                detail="Preprocessed feature space"
                icon={GitBranch}
                accent="violet"
              />
              <MetricCard
                label="K-Means clusters"
                value={String(data.kmeans.summary.k)}
                detail={`Silhouette score: ${formatNumber(data.kmeans.summary.silhouette, 4)}`}
                icon={Target}
                accent="blue"
              />
              <MetricCard
                label="DBSCAN clusters"
                value={String(data.dbscan.summary.clusters)}
                detail={`${formatInteger(data.dbscan.summary.noise_points)} noise records`}
                icon={Activity}
                accent="amber"
              />
            </section>

            {/* Algorithm selector */}
            <section className={`${panel} mb-6 p-5 sm:p-6`}>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Experiment workspace
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Switch between the two saved clustering analyses.
                  </p>
                </div>

                <div className="flex rounded-xl border border-white/[0.08] bg-[#07111e] p-1">
                  <button
                    onClick={() => setActiveTab("kmeans")}
                    className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition ${
                      activeTab === "kmeans"
                        ? "bg-cyan-300/15 text-cyan-200 shadow-sm"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    K-Means
                  </button>
                  <button
                    onClick={() => setActiveTab("dbscan")}
                    className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition ${
                      activeTab === "dbscan"
                        ? "bg-violet-300/15 text-violet-200 shadow-sm"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    DBSCAN
                  </button>
                </div>
              </div>

              {activeSummary && (
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-5 sm:grid-cols-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      Algorithm
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {activeTab === "kmeans" ? "K-Means" : "DBSCAN"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      Sample KEV labels
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {formatInteger(activeSummary.sample_kev)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      Random seed
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {activeSummary.seed}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      KEV used as input
                    </p>
                    <p className="mt-1 text-sm font-semibold text-emerald-300">
                      No
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* K-MEANS */}
            {activeTab === "kmeans" && (
              <>
                <SectionHeading
                  eyebrow="ALGORITHM 01"
                  title="K-Means clustering"
                  description="Partition-based clustering with four selected groups, supported by an elbow search and cluster-level profiling."
                />

                <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <MetricCard
                    label="Selected K"
                    value={String(data.kmeans.summary.k)}
                    detail="Final number of clusters"
                    icon={Target}
                  />
                  <MetricCard
                    label="Inertia"
                    value={formatNumber(data.kmeans.summary.inertia, 1)}
                    detail="Within-cluster sum of squares"
                    icon={Activity}
                    accent="violet"
                  />
                  <MetricCard
                    label="Silhouette"
                    value={formatNumber(data.kmeans.summary.silhouette, 4)}
                    detail="Measured on a 5,000-row subsample"
                    icon={BarChart3}
                    accent="blue"
                  />
                  <MetricCard
                    label="Records profiled"
                    value={formatInteger(totalKmeansRecords)}
                    detail="Sum of the four cluster groups"
                    icon={Database}
                  />
                </section>

                <section className={`${panel} mb-6 p-5 sm:p-6`}>
                  <div className="mb-5">
                    <h3 className="text-lg font-semibold text-white">
                      Elbow analysis
                    </h3>
                    <p className="mt-1 text-xs leading-6 text-slate-400">
                      Inertia and silhouette scores across the tested K values.
                      The selected solution uses K = 4.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <div>
                      <p className="mb-3 text-xs font-semibold text-cyan-200">
                        Inertia by K
                      </p>
                      <div className="h-[280px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={kmeansChartData}>
                            <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                            <XAxis
                              dataKey="k"
                              tick={{ fill: "#94a3b8", fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                              label={{ value: "Number of clusters (K)", position: "insideBottom", offset: -5, fill: "#64748b", fontSize: 10 }}
                            />
                            <YAxis
                              tick={{ fill: "#94a3b8", fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(value) => Number(value).toLocaleString()}
                            />
                            <Tooltip
                              contentStyle={chartTooltipStyle}
                              formatter={(value) => [Number(value).toLocaleString(), "Inertia"]}
                            />
                            <Line
                              type="monotone"
                              dataKey="inertia"
                              stroke="#48d8ee"
                              strokeWidth={2.5}
                              dot={{ r: 3, fill: "#48d8ee" }}
                              activeDot={{ r: 6 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div>
                      <p className="mb-3 text-xs font-semibold text-violet-200">
                        Silhouette score by K
                      </p>
                      <div className="h-[280px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={kmeansChartData}>
                            <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                            <XAxis
                              dataKey="k"
                              tick={{ fill: "#94a3b8", fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              domain={[0, 0.25]}
                              tick={{ fill: "#94a3b8", fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip
                              contentStyle={chartTooltipStyle}
                              formatter={(value) => [Number(value).toFixed(4), "Silhouette"]}
                            />
                            <Line
                              type="monotone"
                              dataKey="silhouette"
                              stroke="#a78bfa"
                              strokeWidth={2.5}
                              dot={{ r: 3, fill: "#a78bfa" }}
                              activeDot={{ r: 6 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.06] px-3 py-2 text-xs text-cyan-200">
                      Selected K = 4
                    </span>
                    <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
                      Silhouette = {formatNumber(data.kmeans.summary.silhouette, 4)}
                    </span>
                  </div>
                </section>

                <section className={`${panel} mb-6 overflow-hidden`}>
                  <div className="border-b border-white/[0.07] p-5 sm:p-6">
                    <h3 className="text-lg font-semibold text-white">
                      K-Means experiment figures
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Saved visualizations generated by the clustering workflow.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-5 p-5 xl:grid-cols-2 sm:p-6">
                    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#07111e]">
                      <div className="border-b border-white/[0.06] px-4 py-3">
                        <p className="text-sm font-semibold text-white">Elbow plot</p>
                        <p className="mt-1 text-xs text-slate-500">Inertia across K = 2–15</p>
                      </div>
                      <img
                        src={data.figures.kmeans_elbow}
                        alt="K-Means elbow plot"
                        className="h-auto w-full object-contain"
                        loading="lazy"
                      />
                    </div>
                    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#07111e]">
                      <div className="border-b border-white/[0.06] px-4 py-3">
                        <p className="text-sm font-semibold text-white">PCA projection</p>
                        <p className="mt-1 text-xs text-slate-500">Two-dimensional cluster visualization</p>
                      </div>
                      <img
                        src={data.figures.kmeans_pca}
                        alt="K-Means PCA cluster projection"
                        className="h-auto w-full object-contain"
                        loading="lazy"
                      />
                    </div>
                  </div>
                </section>

                <section className={`${panel} mb-6 p-5 sm:p-6`}>
                  <h3 className="text-lg font-semibold text-white">
                    Cluster population and KEV profile
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Record counts and post-clustering KEV label counts for each group.
                  </p>
                  <div className="mt-5 h-[310px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={kmeansProfileData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                        <XAxis dataKey="cluster" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={chartTooltipStyle} />
                        <Legend wrapperStyle={{ color: "#cbd5e1", fontSize: 12 }} />
                        <Bar dataKey="records" name="Records" fill="#48d8ee" radius={[5, 5, 0, 0]} />
                        <Bar dataKey="kev" name="KEV records" fill="#a78bfa" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <ClusterTable
                  rows={data.kmeans.clusters}
                  search={kmeansSearch}
                  onSearchChange={setKmeansSearch}
                  title="K-Means cluster profiles"
                  description="Cluster composition, descriptive characteristics, and post-clustering KEV analysis."
                />

                <section className={`${panel} mb-6 overflow-hidden`}>
                  <div className="border-b border-white/[0.07] p-5 sm:p-6">
                    <h3 className="text-lg font-semibold text-white">
                      K-Means elbow results
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Full saved parameter search.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[550px] text-left text-sm">
                      <thead className="bg-white/[0.025] text-xs uppercase tracking-wider text-slate-400">
                        <tr>
                          <th className="px-5 py-4">K</th>
                          <th className="px-5 py-4">Inertia</th>
                          <th className="px-5 py-4">Silhouette</th>
                          <th className="px-5 py-4">Inertia drop</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.kmeans.elbow.map((row) => (
                          <tr key={row.k} className={`border-t border-white/[0.055] ${row.k === "4" ? "bg-cyan-300/[0.045]" : ""}`}>
                            <td className="px-5 py-3 font-semibold text-white">
                              {row.k}
                              {row.k === "4" && <span className="ml-2 text-[10px] text-cyan-300">SELECTED</span>}
                            </td>
                            <td className="px-5 py-3 text-slate-300">{formatInteger(row.inertia)}</td>
                            <td className="px-5 py-3 text-violet-200">{formatNumber(row.silhouette, 4)}</td>
                            <td className="px-5 py-3 text-slate-300">{row.inertia_drop_pct ? `${row.inertia_drop_pct}%` : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            {/* DBSCAN */}
            {activeTab === "dbscan" && (
              <>
                <SectionHeading
                  eyebrow="ALGORITHM 02"
                  title="DBSCAN density-based clustering"
                  description="Density-based grouping using the selected eps and min_samples settings, including detected noise records."
                />

                <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <MetricCard
                    label="Clusters detected"
                    value={String(data.dbscan.summary.clusters)}
                    detail="Non-noise clusters"
                    icon={Layers3}
                    accent="violet"
                  />
                  <MetricCard
                    label="Noise records"
                    value={formatInteger(data.dbscan.summary.noise_points)}
                    detail={`${formatPercent((data.dbscan.summary.noise_points / data.dbscan.summary.sample_rows) * 100)} of the sample`}
                    icon={AlertCircle}
                    accent="amber"
                  />
                  <MetricCard
                    label="Core points"
                    value={formatInteger(data.dbscan.summary.core_points)}
                    detail="Density-supported core observations"
                    icon={Activity}
                    accent="cyan"
                  />
                  <MetricCard
                    label="Selected epsilon"
                    value={formatNumber(data.dbscan.summary.eps, 3)}
                    detail={`min_samples = ${data.dbscan.summary.min_samples}`}
                    icon={Target}
                    accent="blue"
                  />
                </section>

                <section className={`${panel} mb-6 p-5 sm:p-6`}>
                  <div className="mb-5">
                    <h3 className="text-lg font-semibold text-white">
                      DBSCAN parameter selection
                    </h3>
                    <p className="mt-1 text-xs leading-6 text-slate-400">
                      The selected configuration uses min_samples = 50 and
                      eps = 1.636, producing 10 clusters and 15.8% noise.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#07111e]">
                      <div className="border-b border-white/[0.06] px-4 py-3">
                        <p className="text-sm font-semibold text-white">K-distance plot</p>
                        <p className="mt-1 text-xs text-slate-500">Saved density-neighbour distance diagnostic</p>
                      </div>
                      <img
                        src={data.figures.dbscan_kdistance}
                        alt="DBSCAN k-distance plot"
                        className="h-auto w-full object-contain"
                        loading="lazy"
                      />
                    </div>
                    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#07111e]">
                      <div className="border-b border-white/[0.06] px-4 py-3">
                        <p className="text-sm font-semibold text-white">PCA projection</p>
                        <p className="mt-1 text-xs text-slate-500">Two-dimensional cluster visualization</p>
                      </div>
                      <img
                        src={data.figures.dbscan_pca}
                        alt="DBSCAN PCA cluster projection"
                        className="h-auto w-full object-contain"
                        loading="lazy"
                      />
                    </div>
                  </div>
                </section>

                <section className={`${panel} mb-6 p-5 sm:p-6`}>
                  <h3 className="text-lg font-semibold text-white">
                    DBSCAN cluster population
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Cluster sizes, including the noise group labelled -1.
                  </p>
                  <div className="mt-5 h-[340px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dbscanProfileData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                        <XAxis dataKey="cluster" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={chartTooltipStyle} />
                        <Bar dataKey="records" name="Records" radius={[5, 5, 0, 0]}>
                          {dbscanProfileData.map((row) => (
                            <Cell
                              key={row.cluster}
                              fill={row.cluster === "Noise" ? "#f59e0b" : "#818cf8"}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section className={`${panel} mb-6 overflow-hidden`}>
                  <div className="border-b border-white/[0.07] p-5 sm:p-6">
                    <h3 className="text-lg font-semibold text-white">
                      DBSCAN parameter grid
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Results across min_samples and eps combinations.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left text-sm">
                      <thead className="bg-white/[0.025] text-[10px] uppercase tracking-wider text-slate-400">
                        <tr>
                          <th className="px-5 py-4">min_samples</th>
                          <th className="px-5 py-4">eps</th>
                          <th className="px-5 py-4">Core percentile</th>
                          <th className="px-5 py-4">Clusters</th>
                          <th className="px-5 py-4">Noise %</th>
                          <th className="px-5 py-4">Largest cluster %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dbscanGridData.map((row) => {
                          const selected =
                            row.minSamples === data.dbscan.summary.min_samples &&
                            Math.abs(row.eps - data.dbscan.summary.eps) < 0.0001;

                          return (
                            <tr
                              key={row.setting}
                              className={`border-t border-white/[0.055] ${selected ? "bg-violet-300/[0.07]" : "hover:bg-white/[0.025]"}`}
                            >
                              <td className="px-5 py-3 font-semibold text-white">
                                {row.minSamples}
                                {selected && <span className="ml-2 text-[10px] text-violet-300">SELECTED</span>}
                              </td>
                              <td className="px-5 py-3 text-cyan-200">{row.eps.toFixed(3)}</td>
                              <td className="px-5 py-3 text-slate-300">{row.core}%</td>
                              <td className="px-5 py-3 text-slate-300">{row.clusters}</td>
                              <td className="px-5 py-3 text-amber-200">{row.noise}%</td>
                              <td className="px-5 py-3 text-slate-300">{row.largest}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <ClusterTable
                  rows={data.dbscan.clusters}
                  search={dbscanSearch}
                  onSearchChange={setDbscanSearch}
                  title="DBSCAN cluster profiles"
                  description="Cluster-level characteristics, including the noise group (-1)."
                />
              </>
            )}

            {/* Evaluation and interpretation */}
            <SectionHeading
              eyebrow="POST-CLUSTERING EVALUATION"
              title="How well do the clusters align with KEV labels?"
              description="External evaluation metrics compare the unsupervised groups against KEV labels after clustering. These labels were not model inputs."
            />

            <section className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className={`${panel} p-5 sm:p-6`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-white">K-Means alignment</h3>
                  <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.06] px-2.5 py-1 text-[10px] text-cyan-200">K = 4</span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Adjusted Rand Index</p>
                    <p className="mt-2 text-2xl font-bold text-white">{formatNumber(data.kmeans.summary.ari, 6)}</p>
                    <p className="mt-1 text-[10px] text-slate-500">Chance p95: {formatNumber(data.kmeans.summary.ari_chance_p95, 6)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Normalized Mutual Information</p>
                    <p className="mt-2 text-2xl font-bold text-white">{formatNumber(data.kmeans.summary.nmi, 6)}</p>
                    <p className="mt-1 text-[10px] text-slate-500">Chance p95: {formatNumber(data.kmeans.summary.nmi_chance_p95, 6)}</p>
                  </div>
                </div>
              </div>

              <div className={`${panel} p-5 sm:p-6`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-white">DBSCAN alignment</h3>
                  <span className="rounded-lg border border-violet-300/15 bg-violet-300/[0.06] px-2.5 py-1 text-[10px] text-violet-200">10 clusters</span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Adjusted Rand Index</p>
                    <p className="mt-2 text-2xl font-bold text-white">{formatNumber(data.dbscan.summary.ari, 6)}</p>
                    <p className="mt-1 text-[10px] text-slate-500">Chance p95: {formatNumber(data.dbscan.summary.ari_chance_p95, 6)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Normalized Mutual Information</p>
                    <p className="mt-2 text-2xl font-bold text-white">{formatNumber(data.dbscan.summary.nmi, 6)}</p>
                    <p className="mt-1 text-[10px] text-slate-500">Chance p95: {formatNumber(data.dbscan.summary.nmi_chance_p95, 6)}</p>
                  </div>
                </div>
              </div>
            </section>

            <section className={`${panel} mb-6 p-5 sm:p-6`}>
              <div className="flex items-center gap-2">
                <TrendingDown size={19} className="text-amber-300" />
                <h3 className="text-lg font-semibold text-white">
                  Research interpretation
                </h3>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div>
                  <p className="text-sm font-semibold text-cyan-200">K-Means</p>
                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    The silhouette score of {formatNumber(data.kmeans.summary.silhouette, 4)}
                    indicates limited cluster separation. Its ARI and NMI are
                    close to zero, suggesting little alignment with KEV labels.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-violet-200">DBSCAN</p>
                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    DBSCAN identifies density-based groups and a noise
                    population, but its ARI and NMI also indicate very weak
                    alignment with the KEV labels.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-amber-200">Conclusion</p>
                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    These experiments are useful for descriptive exploration,
                    but the discovered clusters should not be treated as
                    reliable KEV classification or exploitation predictions.
                  </p>
                </div>
              </div>
            </section>

            {/* Methodology */}
            <section className={`${panel} mb-6 overflow-hidden`}>
              <div className="border-b border-white/[0.07] p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <GitBranch size={19} className="text-cyan-300" />
                  <h3 className="text-lg font-semibold text-white">
                    Experiment methodology
                  </h3>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-4">
                <div>
                  <p className="text-xs font-semibold text-slate-300">Data scope</p>
                  <p className="mt-2 text-xs leading-6 text-slate-500">
                    Shared 20,000-record sample drawn from training years
                    2016–2022. Both methods use the same sample and seed.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-300">Feature preparation</p>
                  <p className="mt-2 text-xs leading-6 text-slate-500">
                    Clustering uses 162 preprocessed features. KEV labels are
                    excluded from the input feature matrix.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-300">Dimensionality reduction</p>
                  <p className="mt-2 text-xs leading-6 text-slate-500">
                    PCA is used for two-dimensional visualization only.
                    The displayed projection explains approximately
                    {` ${formatPercent(data.kmeans.summary.pca_variance_explained_2d * 100)} `}
                    of variance.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-300">Evaluation</p>
                  <p className="mt-2 text-xs leading-6 text-slate-500">
                    KEV labels are used after clustering for external
                    evaluation and descriptive cluster profiling.
                  </p>
                </div>
              </div>
            </section>

            {/* Footer */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400" />
                Saved clustering artifacts loaded successfully
              </span>
              <span>CyberShield Intelligence · Academic research prototype</span>
            </div>
          </>
        )}
      </main>
    </WorkspaceShell>
  );
}
