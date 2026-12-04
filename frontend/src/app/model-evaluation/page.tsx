
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  RefreshCw,
  Search,
  ShieldCheck,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type EvaluationResult = {
  decision_rule: string;
  model: string;
  accuracy: string;
  precision: string;
  recall: string;
  f1: string;
  tp: string;
  fp: string;
  fn: string;
  tn: string;
  flagged: string;
};

type ApiResponse = {
  source: string;
  evaluation: string;
  count: number;
  test_records: number;
  positive_records: number;
  negative_records: number;
  results: EvaluationResult[];
  error?: string;
};

const numeric = (value: string) => {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
};

const metric = (value: string, digits = 4) =>
  numeric(value).toFixed(digits);

const panel =
  "rounded-2xl border border-white/[0.08] bg-[#0b1422]/75 shadow-[0_18px_70px_rgba(0,0,0,0.22)] backdrop-blur-2xl";

export default function ModelEvaluationPage() {
  const [results, setResults] = useState<EvaluationResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedRule, setSelectedRule] = useState("all");

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/model-evaluation", {
        cache: "no-store",
      });

      const data: ApiResponse = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load evaluation results.");
      }

      if (!Array.isArray(data.results) || data.results.length === 0) {
        throw new Error("No evaluation records were returned.");
      }

      setResults(data.results);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unexpected loading error."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const rules = useMemo(
    () => [...new Set(results.map((item) => item.decision_rule))],
    [results]
  );

  const filtered = useMemo(
    () =>
      results.filter((item) => {
        const matchesSearch = item.model
          .toLowerCase()
          .includes(search.toLowerCase());

        const matchesRule =
          selectedRule === "all" || item.decision_rule === selectedRule;

        return matchesSearch && matchesRule;
      }),
    [results, search, selectedRule]
  );

  const tunedKNN = results.find(
    (item) =>
      item.model === "kNN" &&
      item.decision_rule === "validation-tuned threshold"
  );

  const defaultTree = results.find(
    (item) =>
      item.model === "Decision Tree" &&
      item.decision_rule.startsWith("default rule")
  );

  const bestF1 = useMemo(
    () => [...results].sort((a, b) => numeric(b.f1) - numeric(a.f1))[0],
    [results]
  );

  const chartData = useMemo(
    () =>
      filtered.map((item) => ({
        name: `${item.model} (${item.decision_rule.startsWith("default") ? "Default" : "Tuned"})`,
        Precision: numeric(item.precision),
        Recall: numeric(item.recall),
        F1: numeric(item.f1),
      })),
    [filtered]
  );

  const selectedConfusion = tunedKNN;

  return (
    <WorkspaceShell title="Model Evaluation">
      <main className="mx-auto max-w-[1500px] px-4 pb-12 pt-8 sm:px-7 lg:px-10">
        {/* Header */}
        <section className={`${panel} relative mb-6 overflow-hidden p-6 sm:p-8`}>
          <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-cyan-400/[0.09] blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-violet-500/[0.10] blur-[90px]" />

          <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-1.5 text-xs font-semibold tracking-[0.16em] text-cyan-200">
                <Target size={14} />
                FINAL TEST EVALUATION
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Model Evaluation
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
                Examine held-out 2024 classification results, compare
                default model decisions with validation-selected thresholds,
                and assess the impact of severe class imbalance.
              </p>
            </div>

            <button
              onClick={loadResults}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.08] px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-300/[0.14] disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh results
            </button>
          </div>

          <div className="relative mt-7 flex flex-wrap gap-3">
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Test year: <strong className="text-cyan-200">2024</strong>
            </span>
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Records: <strong className="text-cyan-200">39,629</strong>
            </span>
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Positive KEV labels: <strong className="text-cyan-200">161</strong>
            </span>
          </div>
        </section>

        {loading && (
          <div className={`${panel} flex min-h-56 flex-col items-center justify-center gap-4`}>
            <RefreshCw className="animate-spin text-cyan-300" size={30} />
            <p className="text-sm text-slate-400">Loading evaluation results...</p>
          </div>
        )}

        {!loading && error && (
          <div className={`${panel} flex flex-col items-center gap-4 p-10 text-center`}>
            <AlertTriangle className="text-rose-400" size={34} />
            <h2 className="text-lg font-semibold text-white">
              Evaluation data unavailable
            </h2>
            <p className="max-w-xl text-sm text-slate-400">{error}</p>
            <button
              onClick={loadResults}
              className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-200"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && results.length > 0 && (
          <>
            {/* Evaluation warning */}
            <div className="mb-6 flex gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.045] p-4">
              <AlertTriangle className="mt-0.5 shrink-0 text-amber-300" size={19} />
              <div>
                <p className="text-sm font-semibold text-amber-100">
                  Historical test-set evaluation artifact
                </p>
                <p className="mt-1 text-xs leading-6 text-slate-400">
                  The 2024 test results were previously generated and are
                  being displayed from the saved CSV. Thresholds were selected
                  on 2023 validation data. This page does not rerun evaluation.
                  Only kNN and Decision Tree have model-specific test results
                  in this artifact; the majority baseline is included for
                  comparison.
                </p>
              </div>
            </div>

            {/* Overview cards */}
            <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className={`${panel} p-5`}>
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-wider text-slate-400">
                    Test records
                  </p>
                  <Database size={19} className="text-cyan-300" />
                </div>
                <p className="mt-4 text-3xl font-bold text-white">39,629</p>
                <p className="mt-2 text-xs text-slate-500">
                  2024 held-out dataset
                </p>
              </div>

              <div className={`${panel} p-5`}>
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-wider text-slate-400">
                    Positive labels
                  </p>
                  <Target size={19} className="text-amber-300" />
                </div>
                <p className="mt-4 text-3xl font-bold text-white">161</p>
                <p className="mt-2 text-xs text-slate-500">
                  KEV-positive records
                </p>
              </div>

              <div className={`${panel} p-5`}>
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-wider text-slate-400">
                    Best recorded F1
                  </p>
                  <TrendingUp size={19} className="text-violet-300" />
                </div>
                <p className="mt-4 text-3xl font-bold text-white">
                  {bestF1 ? metric(bestF1.f1) : "—"}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {bestF1?.model} · {bestF1?.decision_rule}
                </p>
              </div>

              <div className={`${panel} p-5`}>
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-wider text-slate-400">
                    Class prevalence
                  </p>
                  <Activity size={19} className="text-blue-300" />
                </div>
                <p className="mt-4 text-3xl font-bold text-white">
                  0.406%
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  161 of 39,629 records
                </p>
              </div>
            </section>

            {/* Decision rule filter */}
            <section className={`${panel} mb-6 p-5 sm:p-6`}>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Evaluation results
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Compare all saved test-set decisions
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search model..."
                      className="w-full rounded-xl border border-white/10 bg-[#07111e] py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-cyan-300/40 sm:w-48"
                    />
                  </div>

                  <select
                    value={selectedRule}
                    onChange={(event) => setSelectedRule(event.target.value)}
                    className="rounded-xl border border-white/10 bg-[#07111e] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-cyan-300/40"
                  >
                    <option value="all">All decision rules</option>
                    {rules.map((rule) => (
                      <option key={rule} value={rule}>{rule}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-white/[0.025] text-xs uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-4">Decision rule</th>
                      <th className="px-4 py-4">Model</th>
                      <th className="px-4 py-4">Accuracy</th>
                      <th className="px-4 py-4">Precision</th>
                      <th className="px-4 py-4">Recall</th>
                      <th className="px-4 py-4">F1</th>
                      <th className="px-4 py-4">Flagged</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item, index) => (
                      <tr key={`${item.model}-${item.decision_rule}-${index}`} className="border-t border-white/[0.055] hover:bg-white/[0.025]">
                        <td className="max-w-[230px] px-4 py-4 text-xs text-slate-400">
                          {item.decision_rule}
                        </td>
                        <td className="px-4 py-4 font-semibold text-white">
                          {item.model}
                        </td>
                        <td className="px-4 py-4 text-slate-300">{metric(item.accuracy)}</td>
                        <td className="px-4 py-4 text-cyan-200">{metric(item.precision)}</td>
                        <td className="px-4 py-4 text-slate-300">{metric(item.recall)}</td>
                        <td className="px-4 py-4 font-semibold text-violet-200">{metric(item.f1)}</td>
                        <td className="px-4 py-4 text-slate-300">{item.flagged}</td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                          No matching evaluation records.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Metric chart */}
            <section className={`${panel} mb-6 p-5 sm:p-6`}>
              <h2 className="text-lg font-semibold text-white">
                Precision, recall and F1 comparison
              </h2>
              <p className="mb-5 mt-1 text-xs text-slate-400">
                Results are plotted from the saved test evaluation rows.
              </p>

              <div className="h-[360px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 55 }}>
                    <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                      height={75}
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 1]}
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#101d30",
                        border: "1px solid rgba(148,163,184,0.2)",
                        borderRadius: 12,
                        color: "#e2e8f0",
                      }}
                      formatter={(value) => [Number(value).toFixed(4), "Score"]}
                    />
                    <Legend wrapperStyle={{ color: "#cbd5e1", fontSize: 12 }} />
                    <Bar dataKey="Precision" fill="#48d8ee" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Recall" fill="#818cf8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="F1" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Confusion matrix */}
            {selectedConfusion && (
              <section className={`${panel} mb-6 p-5 sm:p-6`}>
                <div className="mb-5">
                  <h2 className="text-lg font-semibold text-white">
                    Confusion matrix
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    kNN · validation-tuned threshold
                  </p>
                </div>

                <div className="mx-auto max-w-xl">
                  <div className="mb-2 grid grid-cols-[110px_1fr_1fr] gap-2 text-center text-xs text-slate-400">
                    <div />
                    <div>Predicted negative</div>
                    <div>Predicted positive</div>
                  </div>

                  <div className="grid grid-cols-[110px_1fr_1fr] gap-2">
                    <div className="flex items-center justify-center text-xs text-slate-400">
                      Actual negative
                    </div>
                    <div className="rounded-xl border border-emerald-300/15 bg-emerald-400/[0.09] p-4 text-center">
                      <p className="text-2xl font-bold text-emerald-200">{selectedConfusion.tn}</p>
                      <p className="mt-1 text-xs text-slate-400">True Negative</p>
                    </div>
                    <div className="rounded-xl border border-rose-300/15 bg-rose-400/[0.08] p-4 text-center">
                      <p className="text-2xl font-bold text-rose-200">{selectedConfusion.fp}</p>
                      <p className="mt-1 text-xs text-slate-400">False Positive</p>
                    </div>

                    <div className="flex items-center justify-center text-xs text-slate-400">
                      Actual positive
                    </div>
                    <div className="rounded-xl border border-rose-300/15 bg-rose-400/[0.08] p-4 text-center">
                      <p className="text-2xl font-bold text-rose-200">{selectedConfusion.fn}</p>
                      <p className="mt-1 text-xs text-slate-400">False Negative</p>
                    </div>
                    <div className="rounded-xl border border-emerald-300/15 bg-emerald-400/[0.09] p-4 text-center">
                      <p className="text-2xl font-bold text-emerald-200">{selectedConfusion.tp}</p>
                      <p className="mt-1 text-xs text-slate-400">True Positive</p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Interpretation */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className={`${panel} p-5`}>
                <div className="mb-3 flex items-center gap-2 text-cyan-200">
                  <CheckCircle2 size={18} />
                  <h3 className="text-sm font-semibold">kNN tuned result</h3>
                </div>
                <p className="text-2xl font-bold text-white">0.04718 F1</p>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  The validation-tuned kNN threshold gives the highest F1
                  among the recorded rows, with 23 true positives and
                  791 false positives.
                </p>
              </div>

              <div className={`${panel} p-5`}>
                <div className="mb-3 flex items-center gap-2 text-violet-200">
                  <Activity size={18} />
                  <h3 className="text-sm font-semibold">Decision Tree default</h3>
                </div>
                <p className="text-2xl font-bold text-white">65.84% recall</p>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  The default Decision Tree detects 106 of 161 positive
                  records, but produces 9,804 false positives.
                </p>
              </div>

              <div className={`${panel} p-5`}>
                <div className="mb-3 flex items-center gap-2 text-amber-200">
                  <AlertTriangle size={18} />
                  <h3 className="text-sm font-semibold">Accuracy limitation</h3>
                </div>
                <p className="text-2xl font-bold text-white">99.59%</p>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  The majority baseline achieves this accuracy while
                  detecting zero positive cases. Accuracy alone is therefore
                  not a reliable measure of useful KEV detection.
                </p>
              </div>
            </section>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400" />
                Loaded from saved test_results.csv
              </span>
              <span>CyberShield Intelligence · Academic research prototype</span>
            </div>
          </>
        )}
      </main>
    </WorkspaceShell>
  );
}
