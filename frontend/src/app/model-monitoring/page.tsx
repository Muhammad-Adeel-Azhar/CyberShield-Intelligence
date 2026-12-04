
"use client";

import { useEffect, useMemo, useState } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Gauge,
  ShieldCheck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Model = {
  name: string;
  threshold: number;
  f1: number;
};

const models: Model[] = [
  { name: "kNN", threshold: 0.041100997478, f1: 0.072931276297 },
  { name: "Decision Tree", threshold: 0.911673009396, f1: 0.0625 },
  { name: "Random Forest", threshold: 0.694577932358, f1: 0.070351758794 },
  { name: "Gradient Boosting", threshold: 0.750887572765, f1: 0.066772655008 },
  { name: "AdaBoost", threshold: 0.568445384502, f1: 0.059031877214 },
  { name: "MLP", threshold: 0.909784138203, f1: 0.068783068783 },
];

const formatPercent = (value: number) => `${(value * 100).toFixed(2)}%`;

export default function ModelMonitoringPage() {
  const [selectedModel, setSelectedModel] = useState("kNN");
  const [search, setSearch] = useState("");

  const selected = models.find((model) => model.name === selectedModel)!;

  const filteredModels = useMemo(
    () =>
      models.filter((model) =>
        model.name.toLowerCase().includes(search.toLowerCase())
      ),
    [search]
  );

  const chartData = models.map((model) => ({
    model: model.name,
    f1: Number((model.f1 * 100).toFixed(3)),
  }));

  return (
    <WorkspaceShell title="Model Monitoring">
      <main className="min-h-screen space-y-7 p-5 text-slate-100 md:p-8">
        <section className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#10243b] via-[#101a30] to-[#211638] p-7 shadow-2xl shadow-cyan-950/20">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="relative">
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">
              <Activity size={15} />
              Historical model analysis
            </div>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              Model Monitoring
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">
              Examine saved classifier scores, validation-selected thresholds,
              and model performance indicators using the 2023 validation
              dataset.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-xs text-cyan-200">
                Validation year: 2023
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-300">
                Offline research artifact
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-300">
                Six classifiers
              </span>
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Validation records",
              value: "28,815",
              detail: "2023 dataset",
              icon: Database,
            },
            {
              label: "Positive labels",
              value: "166",
              detail: "0.576% prevalence",
              icon: ShieldCheck,
            },
            {
              label: "Negative labels",
              value: "28,649",
              detail: "99.424% of records",
              icon: Activity,
            },
            {
              label: "Classifiers monitored",
              value: "6",
              detail: "Saved prediction scores",
              icon: Gauge,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-lg shadow-black/10"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">{item.label}</p>
                  <Icon size={19} className="text-cyan-300" />
                </div>
                <p className="mt-4 text-3xl font-bold">{item.value}</p>
                <p className="mt-2 text-xs text-slate-500">{item.detail}</p>
              </div>
            );
          })}
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
            <div className="mb-5">
              <h2 className="text-lg font-semibold">Validation F1 comparison</h2>
              <p className="mt-1 text-xs text-slate-400">
                Best F1 at each model&apos;s validation-selected threshold
              </p>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ bottom: 35, left: 0, right: 10 }}>
                  <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="model"
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                    height={65}
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                  />
                  <YAxis
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                    domain={[0, 8]}
                    tickFormatter={(value) => `${value}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: 12,
                    }}
                    formatter={(value) => [`${Number(value).toFixed(3)}%`, "F1"]}
                  />
                  <Bar dataKey="f1" name="F1 score" radius={[7, 7, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.model}
                        fill={entry.model === "kNN" ? "#22d3ee" : "#6475db"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
            <h2 className="text-lg font-semibold">Threshold analysis</h2>
            <p className="mt-1 text-xs text-slate-400">
              Inspect the stored threshold for each classifier
            </p>

            <div className="mt-5">
              <label className="mb-2 block text-xs text-slate-400">
                Select classifier
              </label>
              <select
                value={selectedModel}
                onChange={(event) => setSelectedModel(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#101b2e] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400"
              >
                {models.map((model) => (
                  <option key={model.name} value={model.name}>
                    {model.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] p-5">
              <p className="text-sm text-slate-400">Selected threshold</p>
              <p className="mt-2 break-all text-2xl font-bold text-cyan-300">
                {selected.threshold.toFixed(12)}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">Validation F1</p>
                  <p className="mt-1 text-xl font-semibold">
                    {formatPercent(selected.f1)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Validation year</p>
                  <p className="mt-1 text-xl font-semibold">2023</p>
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs leading-6 text-slate-400">
              Thresholds were selected by maximizing F1 on validation scores.
              They are not newly optimized on the 2024 test set.
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Classifier threshold inventory</h2>
              <p className="mt-1 text-xs text-slate-400">
                Exact values from the saved validation metadata
              </p>
            </div>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search classifiers..."
              className="w-full rounded-xl border border-white/10 bg-[#101b2e] px-4 py-2.5 text-sm outline-none focus:border-cyan-400 sm:w-64"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-4">Classifier</th>
                  <th className="px-3 py-4">Threshold</th>
                  <th className="px-3 py-4">Validation F1</th>
                  <th className="px-3 py-4">Selection basis</th>
                </tr>
              </thead>
              <tbody>
                {filteredModels.map((model) => (
                  <tr
                    key={model.name}
                    className="border-b border-white/[0.06] transition hover:bg-white/[0.03]"
                  >
                    <td className="px-3 py-4 font-medium">{model.name}</td>
                    <td className="px-3 py-4 font-mono text-cyan-300">
                      {model.threshold.toFixed(12)}
                    </td>
                    <td className="px-3 py-4">{formatPercent(model.f1)}</td>
                    <td className="px-3 py-4 text-slate-400">
                      Best validation F1
                    </td>
                  </tr>
                ))}
                {filteredModels.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-8 text-center text-slate-500">
                      No matching classifier found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.05] p-6">
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle size={19} />
              <h2 className="font-semibold">Research limitations</h2>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
              <li>• This is historical validation analysis, not live monitoring.</li>
              <li>• The dataset is highly imbalanced: only 166 positive records.</li>
              <li>• Validation F1 values are modest and should not be interpreted as production readiness.</li>
              <li>• The dashboard displays saved metrics and does not retrain classifiers.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.05] p-6">
            <div className="flex items-center gap-2 text-emerald-300">
              <CheckCircle2 size={19} />
              <h2 className="font-semibold">Dataset integrity and scope</h2>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
              <li>• Source: saved validation prediction scores.</li>
              <li>• Validation period: 2023.</li>
              <li>• Transformed feature count: 162.</li>
              <li>• 2024 test set was not loaded for this monitoring artifact.</li>
              <li>• Threshold selection uses validation data only.</li>
            </ul>
          </div>
        </section>

        <footer className="rounded-xl border border-white/10 bg-white/[0.025] px-5 py-4 text-xs leading-6 text-slate-500">
          CyberShield Intelligence · Historical validation diagnostics ·
          Academic research prototype · Not a live production monitoring feed
        </footer>
      </main>
    </WorkspaceShell>
  );
}
