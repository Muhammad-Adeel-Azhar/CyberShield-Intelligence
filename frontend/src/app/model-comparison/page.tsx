
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Database,
  Gauge,
  RefreshCw,
  Search,
  ShieldCheck,
  Trophy,
  Zap,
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

type ModelResult = {
  validation_rank: string;
  model: string;
  avg_precision: string;
  roc_auc: string;
  best_f1: string;
  best_f1_threshold: string;
  best_f1_precision: string;
  best_f1_recall: string;
  train_seconds: string;
  prediction_ms_per_record: string;
  disk_size_mb: string;
  memory_increment_mb: string;
  benchmark_records: string;
};

type TestRanking = {
  model: string;
  average_precision: string;
  roc_auc: string;
  validation_threshold: string;
};

type TestResult = {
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
};

type ValidationResponse = {
  evaluation: string;
  models: ModelResult[];
  error?: string;
};

type TestResponse = {
  evaluation: string;
  records: number;
  kev_records: number;
  threshold_source: string;
  historical_test_access: boolean;
  model_count: number;
  ranking: TestRanking[];
  results: TestResult[];
  error?: string;
};

const numberValue = (value?: string | number | null) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatNumber = (
  value: string | number | null | undefined,
  digits = 4
) => {
  const parsed = numberValue(value);
  return parsed === null ? "—" : parsed.toFixed(digits);
};

const formatDuration = (value: string) => {
  const parsed = numberValue(value);
  return parsed === null ? "—" : `${parsed.toFixed(2)} s`;
};

const formatMemory = (value: string) => {
  const parsed = numberValue(value);
  return parsed === null ? "—" : `${parsed.toFixed(2)} MB`;
};

const panel =
  "rounded-2xl border border-white/[0.08] bg-[#0b1422]/75 shadow-[0_18px_70px_rgba(0,0,0,0.22)] backdrop-blur-2xl";

export default function ModelComparisonPage() {
  const [models, setModels] = useState<ModelResult[]>([]);
  const [testData, setTestData] = useState<TestResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [testError, setTestError] = useState("");
  const [search, setSearch] = useState("");

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError("");
    setTestError("");

    const [validationResponse, testResponse] = await Promise.allSettled([
      fetch("/api/model-comparison", { cache: "no-store" }),
      fetch("/api/model-comparison/test", { cache: "no-store" }),
    ]);

    try {
      if (validationResponse.status === "rejected") {
        throw new Error("Unable to connect to the validation results API.");
      }

      const response = validationResponse.value;
      const result: ValidationResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load validation results.");
      }

      if (!Array.isArray(result.models) || result.models.length === 0) {
        throw new Error("No validation comparison records were returned.");
      }

      setModels(result.models);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unexpected validation error."
      );
    }

    try {
      if (testResponse.status === "rejected") {
        throw new Error("Unable to connect to the historical test API.");
      }

      const response = testResponse.value;
      const result: TestResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load historical test results.");
      }

      if (
        !Array.isArray(result.ranking) ||
        !Array.isArray(result.results) ||
        result.ranking.length !== 6
      ) {
        throw new Error("The six-model historical test reports are incomplete.");
      }

      setTestData(result);
    } catch (err) {
      setTestData(null);
      setTestError(
        err instanceof Error ? err.message : "Unexpected historical test error."
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const filteredModels = useMemo(
    () =>
      models.filter((model) =>
        model.model.toLowerCase().includes(search.toLowerCase())
      ),
    [models, search]
  );

  const chartData = useMemo(
    () =>
      models.map((model) => ({
        model: model.model,
        AP: numberValue(model.avg_precision) ?? 0,
        "ROC-AUC": numberValue(model.roc_auc) ?? 0,
        "Best F1": numberValue(model.best_f1) ?? 0,
      })),
    [models]
  );

  const topAP = useMemo(
    () =>
      [...models].sort(
        (a, b) =>
          (numberValue(b.avg_precision) ?? 0) -
          (numberValue(a.avg_precision) ?? 0)
      )[0],
    [models]
  );

  const topROC = useMemo(
    () =>
      [...models].sort(
        (a, b) =>
          (numberValue(b.roc_auc) ?? 0) -
          (numberValue(a.roc_auc) ?? 0)
      )[0],
    [models]
  );

  const benchmarkCount = models[0]?.benchmark_records || "—";

  const historicalResults = useMemo(
    () => testData?.results ?? [],
    [testData]
  );

  return (
    <WorkspaceShell title="Model Comparison">
      <main className="mx-auto max-w-[1500px] px-4 pb-12 pt-8 sm:px-7 lg:px-10">
        <section className={`${panel} relative mb-6 overflow-hidden p-6 sm:p-8`}>
          <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-cyan-400/[0.09] blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-violet-500/[0.10] blur-[90px]" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-1.5 text-xs font-semibold tracking-[0.16em] text-cyan-200">
                <BarChart3 size={14} />
                CLASSIFIER PERFORMANCE
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Model Comparison
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
                Compare six machine-learning classifiers across validation
                performance, historical test evaluation, classification
                thresholds, and computational benchmarks.
              </p>
            </div>

            <button
              onClick={loadResults}
              disabled={loading}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.08] px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:border-cyan-300/40 hover:bg-cyan-300/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh results
            </button>
          </div>

          <div className="relative mt-7 flex flex-wrap gap-3">
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Validation: <strong className="text-cyan-200">2023</strong>
            </span>
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Historical test: <strong className="text-cyan-200">2024</strong>
            </span>
            <span className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-slate-300">
              Models: <strong className="text-cyan-200">Six classifiers</strong>
            </span>
          </div>
        </section>

        {loading && (
          <div className={`${panel} flex min-h-56 flex-col items-center justify-center gap-4`}>
            <RefreshCw className="animate-spin text-cyan-300" size={30} />
            <p className="text-sm text-slate-400">Loading model comparison results...</p>
          </div>
        )}

        {!loading && error && (
          <div className={`${panel} flex flex-col items-center justify-center gap-4 p-10 text-center`}>
            <AlertCircle size={34} className="text-rose-400" />
            <h2 className="text-lg font-semibold text-white">Could not load validation results</h2>
            <p className="max-w-xl text-sm text-slate-400">{error}</p>
            <button
              onClick={loadResults}
              className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-300/15"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && models.length > 0 && (
          <>
            {/* 2023 Validation comparison */}
            <section className="mb-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white">2023 Validation Comparison</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Model selection and threshold-tuning results
                  </p>
                </div>
                <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.06] px-3 py-1.5 text-xs text-cyan-200">
                  Validation dataset
                </span>
              </div>

              <div className="mb-6 flex gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.045] p-4">
                <AlertCircle className="mt-0.5 shrink-0 text-amber-300" size={19} />
                <div>
                  <p className="text-sm font-semibold text-amber-100">
                    Validation results — not test results
                  </p>
                  <p className="mt-1 text-xs leading-6 text-slate-400">
                    These metrics come from the 2023 validation comparison
                    artifact. They are separate from the historical 2024
                    test evaluation and are not live production predictions.
                  </p>
                </div>
              </div>

              <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className={`${panel} p-5`}>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Models evaluated</p>
                    <ShieldCheck className="text-cyan-300" size={19} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-white">{models.length}</p>
                  <p className="mt-2 text-xs text-slate-500">Classifier comparison</p>
                </div>

                <div className={`${panel} p-5`}>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Top Average Precision</p>
                    <Trophy className="text-cyan-300" size={19} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-white">{formatNumber(topAP?.avg_precision)}</p>
                  <p className="mt-2 text-xs text-slate-500">{topAP?.model ?? "—"}</p>
                </div>

                <div className={`${panel} p-5`}>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Highest ROC-AUC</p>
                    <Gauge className="text-violet-300" size={19} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-white">{formatNumber(topROC?.roc_auc)}</p>
                  <p className="mt-2 text-xs text-slate-500">{topROC?.model ?? "—"}</p>
                </div>

                <div className={`${panel} p-5`}>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Benchmark records</p>
                    <Database className="text-blue-300" size={19} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-white">{benchmarkCount}</p>
                  <p className="mt-2 text-xs text-slate-500">Per model benchmark sample</p>
                </div>
              </section>

              <section className={`${panel} mb-6 p-5 sm:p-6`}>
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-white">Validation metric comparison</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Average Precision, ROC-AUC, and best validation F1
                  </p>
                </div>

                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
                      <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                      <XAxis dataKey="model" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 1]} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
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
                      <Bar dataKey="AP" fill="#48d8ee" radius={[5, 5, 0, 0]} />
                      <Bar dataKey="ROC-AUC" fill="#818cf8" radius={[5, 5, 0, 0]} />
                      <Bar dataKey="Best F1" fill="#a78bfa" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className={`${panel} mb-6 overflow-hidden`}>
                <div className="flex flex-col justify-between gap-4 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:p-6">
                  <div>
                    <h3 className="text-lg font-semibold text-white">Validation classifier results</h3>
                    <p className="mt-1 text-xs text-slate-400">Ranked by validation Average Precision</p>
                  </div>

                  <div className="relative w-full sm:max-w-xs">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search classifiers..."
                      className="w-full rounded-xl border border-white/10 bg-[#07111e] py-2.5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-white/[0.025] text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-5 py-4">Rank</th>
                        <th className="px-5 py-4">Classifier</th>
                        <th className="px-5 py-4">Average Precision</th>
                        <th className="px-5 py-4">ROC-AUC</th>
                        <th className="px-5 py-4">Best F1</th>
                        <th className="px-5 py-4">Precision</th>
                        <th className="px-5 py-4">Recall</th>
                        <th className="px-5 py-4">Threshold</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredModels.map((model) => (
                        <tr key={model.model} className="border-t border-white/[0.055] transition hover:bg-white/[0.025]">
                          <td className="px-5 py-4">{model.validation_rank}</td>
                          <td className="px-5 py-4 font-semibold text-white">{model.model}</td>
                          <td className="px-5 py-4 font-semibold text-cyan-200">{formatNumber(model.avg_precision)}</td>
                          <td className="px-5 py-4 text-slate-300">{formatNumber(model.roc_auc)}</td>
                          <td className="px-5 py-4 text-slate-300">{formatNumber(model.best_f1)}</td>
                          <td className="px-5 py-4 text-slate-300">{formatNumber(model.best_f1_precision)}</td>
                          <td className="px-5 py-4 text-slate-300">{formatNumber(model.best_f1_recall)}</td>
                          <td className="px-5 py-4 font-mono text-xs text-violet-200">{formatNumber(model.best_f1_threshold, 5)}</td>
                        </tr>
                      ))}
                      {filteredModels.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                            No matching classifiers found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className={`${panel} mb-6 overflow-hidden`}>
                <div className="border-b border-white/[0.07] p-5 sm:p-6">
                  <div className="flex items-center gap-2">
                    <Zap size={19} className="text-cyan-300" />
                    <h3 className="text-lg font-semibold text-white">Computational benchmark</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Measured prediction time, model storage, and memory increment
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left text-sm">
                    <thead className="bg-white/[0.025] text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-5 py-4">Classifier</th>
                        <th className="px-5 py-4">Training time</th>
                        <th className="px-5 py-4">Prediction / record</th>
                        <th className="px-5 py-4">Model size</th>
                        <th className="px-5 py-4">Memory increment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {models.map((model) => (
                        <tr key={model.model} className="border-t border-white/[0.055] hover:bg-white/[0.025]">
                          <td className="px-5 py-4 font-semibold text-white">{model.model}</td>
                          <td className="px-5 py-4 text-slate-300">{formatDuration(model.train_seconds)}</td>
                          <td className="px-5 py-4 text-cyan-200">{formatNumber(model.prediction_ms_per_record, 4)} ms</td>
                          <td className="px-5 py-4 text-slate-300">{formatMemory(model.disk_size_mb)}</td>
                          <td className="px-5 py-4 text-slate-300">{formatMemory(model.memory_increment_mb)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-start gap-2 border-t border-white/[0.06] p-4 text-xs leading-6 text-slate-500">
                  <Clock3 size={15} className="mt-0.5 shrink-0" />
                  Benchmark measurements use a limited sample and repeated timed runs. They are research measurements, not production guarantees.
                </div>
              </section>
            </section>

            {/* 2024 Historical test evaluation */}
            <section className="mt-10">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white">2024 Historical Test Evaluation</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Separate evaluation using thresholds selected from 2023 validation
                  </p>
                </div>
                <span className="rounded-lg border border-violet-300/20 bg-violet-300/[0.07] px-3 py-1.5 text-xs text-violet-200">
                  Historical test results
                </span>
              </div>

              <div className="mb-5 flex gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-4">
                <AlertCircle size={19} className="mt-0.5 shrink-0 text-amber-300" />
                <div>
                  <p className="text-sm font-semibold text-amber-100">
                    Historical test access acknowledged
                  </p>
                  <p className="mt-1 text-xs leading-6 text-slate-400">
                    The 2024 test set contains 39,629 records, including 161 KEV
                    records. It was historically accessed for evaluation.
                    These results are reported separately from validation and
                    must not be described as an untouched test set.
                  </p>
                </div>
              </div>

              {testError && (
                <div className={`${panel} mb-5 flex items-start gap-3 p-5`}>
                  <AlertCircle className="mt-0.5 shrink-0 text-rose-400" size={20} />
                  <div>
                    <p className="font-semibold text-white">Historical test results unavailable</p>
                    <p className="mt-1 text-sm text-slate-400">{testError}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      Check that both six-model CSV reports exist in the project reports folder.
                    </p>
                  </div>
                </div>
              )}

              {testData && (
                <>
                  <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className={`${panel} p-5`}>
                      <p className="text-xs uppercase tracking-wider text-slate-400">Test records</p>
                      <p className="mt-3 text-3xl font-bold text-white">
                        {testData.records.toLocaleString()}
                      </p>
                    </div>
                    <div className={`${panel} p-5`}>
                      <p className="text-xs uppercase tracking-wider text-slate-400">KEV records</p>
                      <p className="mt-3 text-3xl font-bold text-white">
                        {testData.kev_records.toLocaleString()}
                      </p>
                    </div>
                    <div className={`${panel} p-5`}>
                      <p className="text-xs uppercase tracking-wider text-slate-400">Classifiers evaluated</p>
                      <p className="mt-3 text-3xl font-bold text-white">
                        {testData.model_count}
                      </p>
                    </div>
                  </div>

                  <section className={`${panel} mb-5 overflow-hidden`}>
                    <div className="border-b border-white/[0.07] p-5 sm:p-6">
                      <h3 className="text-lg font-semibold text-white">2024 test ranking metrics</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Average Precision and ROC-AUC calculated from historical test scores
                      </p>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[650px] text-left text-sm">
                        <thead className="bg-white/[0.025] text-xs uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="px-5 py-4">Classifier</th>
                            <th className="px-5 py-4">Average Precision</th>
                            <th className="px-5 py-4">ROC-AUC</th>
                            <th className="px-5 py-4">2023 threshold</th>
                          </tr>
                        </thead>
                        <tbody>
                          {testData.ranking.map((model) => (
                            <tr key={model.model} className="border-t border-white/[0.055] hover:bg-white/[0.025]">
                              <td className="px-5 py-4 font-semibold text-white">{model.model}</td>
                              <td className="px-5 py-4 text-cyan-200">{formatNumber(model.average_precision)}</td>
                              <td className="px-5 py-4 text-slate-300">{formatNumber(model.roc_auc)}</td>
                              <td className="px-5 py-4 font-mono text-xs text-violet-200">
                                {formatNumber(model.validation_threshold, 5)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section className={`${panel} mb-5 overflow-hidden`}>
                    <div className="border-b border-white/[0.07] p-5 sm:p-6">
                      <h3 className="text-lg font-semibold text-white">2024 classification results</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Default and validation-threshold decision-rule results
                      </p>
                      <p className="mt-2 text-xs text-violet-200">
                        Threshold source: {testData.threshold_source}
                      </p>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[1000px] text-left text-sm">
                        <thead className="bg-white/[0.025] text-xs uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="px-4 py-4">Decision rule</th>
                            <th className="px-4 py-4">Classifier</th>
                            <th className="px-4 py-4">Accuracy</th>
                            <th className="px-4 py-4">Precision</th>
                            <th className="px-4 py-4">Recall</th>
                            <th className="px-4 py-4">F1</th>
                            <th className="px-4 py-4">TP</th>
                            <th className="px-4 py-4">FP</th>
                            <th className="px-4 py-4">FN</th>
                            <th className="px-4 py-4">TN</th>
                          </tr>
                        </thead>
                        <tbody>
                          {historicalResults.map((result, index) => (
                            <tr
                              key={`${result.model}-${result.decision_rule}-${index}`}
                              className="border-t border-white/[0.055] hover:bg-white/[0.025]"
                            >
                              <td className="px-4 py-4 text-violet-200">{result.decision_rule}</td>
                              <td className="px-4 py-4 font-semibold text-white">{result.model}</td>
                              <td className="px-4 py-4 text-slate-300">{formatNumber(result.accuracy)}</td>
                              <td className="px-4 py-4 text-slate-300">{formatNumber(result.precision)}</td>
                              <td className="px-4 py-4 text-slate-300">{formatNumber(result.recall)}</td>
                              <td className="px-4 py-4 font-semibold text-cyan-200">{formatNumber(result.f1)}</td>
                              <td className="px-4 py-4 text-slate-300">{result.tp}</td>
                              <td className="px-4 py-4 text-slate-300">{result.fp}</td>
                              <td className="px-4 py-4 text-slate-300">{result.fn}</td>
                              <td className="px-4 py-4 text-slate-300">{result.tn}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </section>

            <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className={`${panel} p-5`}>
                <div className="mb-3 flex items-center gap-2 text-cyan-200">
                  <Trophy size={18} />
                  <h3 className="text-sm font-semibold">Validation AP leader</h3>
                </div>
                <p className="text-xl font-bold text-white">{topAP?.model ?? "—"}</p>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  Highest 2023 validation Average Precision. AP is useful for
                  comparing models on this highly imbalanced classification task.
                </p>
              </div>

              <div className={`${panel} p-5`}>
                <div className="mb-3 flex items-center gap-2 text-violet-200">
                  <Gauge size={18} />
                  <h3 className="text-sm font-semibold">Validation ROC-AUC leader</h3>
                </div>
                <p className="text-xl font-bold text-white">{topROC?.model ?? "—"}</p>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  Highest 2023 validation ROC-AUC, measuring ranking
                  discrimination across classification thresholds.
                </p>
              </div>

              <div className={`${panel} p-5`}>
                <div className="mb-3 flex items-center gap-2 text-amber-200">
                  <AlertCircle size={18} />
                  <h3 className="text-sm font-semibold">Research limitation</h3>
                </div>
                <p className="text-xl font-bold text-white">Severe class imbalance</p>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  Accuracy alone can be misleading when positive KEV labels
                  are rare. Precision, recall, F1, and Average Precision
                  provide additional context.
                </p>
              </div>
            </section>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400" />
                Validation and historical test reports loaded separately
              </span>
              <span>CyberShield Intelligence · Academic research prototype</span>
            </div>
          </>
        )}
      </main>
    </WorkspaceShell>
  );
}
