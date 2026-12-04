
"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode, FormEvent } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Cpu,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";

const API = "http://127.0.0.1:8000";

type Options = {
  categorical_options: Record<string, string[]>;
  numeric_features: string[];
  transformed_feature_count: number;
  available_models: string[];
  thresholds: Record<string, number>;
};

type Prediction = {
  model: string;
  probability: number;
  threshold: number;
  prediction: number;
  result: string;
  target: string;
  transformed_feature_count: number;
  evaluation_context: string;
  warning: string;
};

const modelLabels: Record<string, string> = {
  knn: "k-Nearest Neighbors",
  decision_tree: "Decision Tree",
  random_forest: "Random Forest",
  gradient_boosting: "Gradient Boosting",
  adaboost: "AdaBoost",
  mlp: "Multi-Layer Perceptron",
};

const categoricalFields = [
  { key: "attack_vector", label: "Attack Vector" },
  { key: "attack_complexity", label: "Attack Complexity" },
  { key: "privileges_required", label: "Privileges Required" },
  { key: "user_interaction", label: "User Interaction" },
  { key: "scope", label: "Scope" },
  { key: "confidentiality_impact", label: "Confidentiality Impact" },
  { key: "integrity_impact", label: "Integrity Impact" },
  { key: "availability_impact", label: "Availability Impact" },
];

const numericDefaults: Record<string, string> = {
  cvss_base_score: "8.1",
  desc_words: "120",
  desc_chars: "850",
  published_year: "2023",
};

const categoricalDefaults: Record<string, string> = {
  attack_vector: "NETWORK",
  attack_complexity: "LOW",
  privileges_required: "NONE",
  user_interaction: "NONE",
  scope: "CHANGED",
  confidentiality_impact: "HIGH",
  integrity_impact: "HIGH",
  availability_impact: "HIGH",
};

function FieldLabel({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <label className="text-sm font-medium text-slate-300">{children}</label>
      {hint && (
        <span title={hint} className="cursor-help text-slate-500">
          <CircleHelp size={13} />
        </span>
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none rounded-xl border border-white/10 bg-[#0b1728] px-4 py-3 pr-10 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
        />
      </div>
    </div>
  );
}

function NumericField({
  label,
  value,
  onChange,
  min,
  max,
  step = "1",
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
  step?: string;
  hint?: string;
}) {
  return (
    <div>
      <FieldLabel hint={hint}>{label}</FieldLabel>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-white/10 bg-[#0b1728] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10"
      />
    </div>
  );
}

export default function Page() {
  const [options, setOptions] = useState<Options | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");

  const [model, setModel] = useState("random_forest");
  const [numeric, setNumeric] = useState(numericDefaults);
  const [categorical, setCategorical] = useState(categoricalDefaults);

  const [cweSearch, setCweSearch] = useState("");
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [predictionError, setPredictionError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      try {
        const response = await fetch(`${API}/api/prediction/options`);

        if (!response.ok) {
          throw new Error(`Options request failed (${response.status})`);
        }

        const data: Options = await response.json();

        if (!active) return;

        setOptions(data);

        setCategorical((previous) => {
          const next = { ...previous };

          Object.entries(data.categorical_options).forEach(([key, values]) => {
            if (!values.includes(next[key])) {
              next[key] = values[0] ?? "";
            }
          });

          const cweValues = data.categorical_options.cwe_category ?? [];

          if (!cweValues.includes(next.cwe_category)) {
            next.cwe_category = cweValues.includes("CWE-79")
              ? "CWE-79"
              : cweValues[0] ?? "";
          }

          return next;
        });

        if (!data.available_models.includes(model)) {
          setModel(data.available_models[0] ?? "random_forest");
        }
      } catch (error) {
        if (active) {
          setOptionsError(
            error instanceof Error
              ? error.message
              : "Unable to load prediction options."
          );
        }
      } finally {
        if (active) setOptionsLoading(false);
      }
    }

    loadOptions();

    return () => {
      active = false;
    };
  }, []);

  const cweOptions = options?.categorical_options.cwe_category ?? [];

  const filteredCweOptions = useMemo(() => {
    const query = cweSearch.trim().toLowerCase();

    if (!query) return cweOptions.slice(0, 100);

    return cweOptions
      .filter((value) => value.toLowerCase().includes(query))
      .slice(0, 100);
  }, [cweOptions, cweSearch]);

  function updateNumeric(key: string, value: string) {
    setNumeric((previous) => ({ ...previous, [key]: value }));
    setPrediction(null);
  }

  function updateCategorical(key: string, value: string) {
    setCategorical((previous) => ({ ...previous, [key]: value }));
    setPrediction(null);
  }

  async function runPrediction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setPredicting(true);
    setPrediction(null);
    setPredictionError("");

    try {
      const body = {
        model,
        cvss_base_score: Number(numeric.cvss_base_score),
        desc_words: Number(numeric.desc_words),
        desc_chars: Number(numeric.desc_chars),
        published_year: Number(numeric.published_year),
        ...categorical,
      };

      const response = await fetch(`${API}/api/prediction/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail ?? "Prediction request failed.");
      }

      setPrediction(data);
    } catch (error) {
      setPredictionError(
        error instanceof Error ? error.message : "Prediction failed."
      );
    } finally {
      setPredicting(false);
    }
  }

  function resetForm() {
    setNumeric(numericDefaults);

    setCategorical(() => {
      const next = { ...categoricalDefaults };

      if (options) {
        Object.entries(options.categorical_options).forEach(([key, values]) => {
          if (!values.includes(next[key])) {
            next[key] = values[0] ?? "";
          }
        });

        const cweValues = options.categorical_options.cwe_category ?? [];

        next.cwe_category = cweValues.includes("CWE-79")
          ? "CWE-79"
          : cweValues[0] ?? "";
      }

      return next;
    });

    setModel("random_forest");
    setCweSearch("");
    setPrediction(null);
    setPredictionError("");
  }

  const probabilityPercent = prediction
    ? prediction.probability * 100
    : 0;

  const thresholdPercent = prediction
    ? prediction.threshold * 100
    : 0;

  return (
    <WorkspaceShell title="ML Prediction">
      <main className="min-h-screen space-y-7 p-4 pb-12 sm:p-6 lg:p-8">
        <section className="relative overflow-hidden rounded-3xl border border-cyan-400/15 bg-gradient-to-br from-[#10263d] via-[#0b1729] to-[#17122d] p-7 shadow-2xl shadow-cyan-950/20 md:p-9">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold tracking-wider text-cyan-200">
                <Sparkles size={13} />
                MACHINE-LEARNING CLASSIFICATION
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
                ML Prediction
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300 md:text-base">
                Explore saved classifier inference using the original vulnerability
                features and the fitted preprocessing pipeline.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:min-w-[310px]">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
                <Cpu className="mb-3 text-cyan-300" size={21} />
                <p className="text-2xl font-bold text-white">6</p>
                <p className="mt-1 text-xs text-slate-400">Saved classifiers</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
                <BrainCircuit className="mb-3 text-violet-300" size={21} />
                <p className="text-2xl font-bold text-white">162</p>
                <p className="mt-1 text-xs text-slate-400">Transformed features</p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "Saved artifacts",
              description: "Uses existing trained models without retraining.",
              color: "text-cyan-300",
            },
            {
              icon: Activity,
              title: "Fitted preprocessing",
              description: "Transforms 13 original inputs into 162 features.",
              color: "text-blue-300",
            },
            {
              icon: Target,
              title: "Validation threshold",
              description: "Applies the selected threshold for each classifier.",
              color: "text-violet-300",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/[0.08] bg-[#0b1525]/80 p-5"
              >
                <Icon size={21} className={item.color} />
                <h3 className="mt-3 font-semibold text-white">{item.title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-400">
                  {item.description}
                </p>
              </div>
            );
          })}
        </section>

        {optionsError && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-200">
            <AlertTriangle size={19} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Could not connect to prediction API</p>
              <p className="mt-1 text-red-200/80">{optionsError}</p>
              <p className="mt-2 text-xs text-red-200/70">
                Confirm that the FastAPI backend is running on port 8000.
              </p>
            </div>
          </div>
        )}

        <div className="grid items-start gap-6 xl:grid-cols-[1.35fr_0.85fr]">
          <section className="rounded-3xl border border-white/[0.08] bg-[#0b1525]/90 p-5 shadow-xl shadow-black/10 md:p-7">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.18em] text-cyan-300">
                  INFERENCE WORKSPACE
                </p>
                <h2 className="mt-2 text-xl font-bold text-white">
                  Vulnerability characteristics
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Enter the original 13 model input features.
                </p>
              </div>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-300/40 hover:text-white"
              >
                Reset fields
              </button>
            </div>

            {optionsLoading ? (
              <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400">
                <Loader2 className="animate-spin text-cyan-300" size={20} />
                Loading model categories...
              </div>
            ) : options ? (
              <form onSubmit={runPrediction} className="space-y-7">
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <span className="h-6 w-1 rounded-full bg-cyan-400" />
                    <h3 className="font-semibold text-white">Model selection</h3>
                  </div>

                  <FieldLabel>Classifier</FieldLabel>
                  <select
                    value={model}
                    onChange={(e) => {
                      setModel(e.target.value);
                      setPrediction(null);
                    }}
                    className="w-full rounded-xl border border-white/10 bg-[#0b1728] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/60"
                  >
                    {options.available_models.map((name) => (
                      <option key={name} value={name}>
                        {modelLabels[name] ?? name}
                      </option>
                    ))}
                  </select>

                  <p className="mt-2 text-xs text-slate-500">
                    Validation-selected threshold:{" "}
                    <span className="font-mono text-cyan-300">
                      {options.thresholds[model]?.toFixed(6) ?? "—"}
                    </span>
                  </p>
                </div>

                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <span className="h-6 w-1 rounded-full bg-blue-400" />
                    <h3 className="font-semibold text-white">Numeric features</h3>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <NumericField
                      label="CVSS Base Score"
                      value={numeric.cvss_base_score}
                      onChange={(v) => updateNumeric("cvss_base_score", v)}
                      min={0}
                      max={10}
                      step="0.1"
                      hint="CVSS base score between 0 and 10."
                    />
                    <NumericField
                      label="Description Words"
                      value={numeric.desc_words}
                      onChange={(v) => updateNumeric("desc_words", v)}
                      min={0}
                      max={100000}
                    />
                    <NumericField
                      label="Description Characters"
                      value={numeric.desc_chars}
                      onChange={(v) => updateNumeric("desc_chars", v)}
                      min={0}
                      max={1000000}
                    />
                    <NumericField
                      label="Publication Year"
                      value={numeric.published_year}
                      onChange={(v) => updateNumeric("published_year", v)}
                      min={1980}
                      max={2100}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <span className="h-6 w-1 rounded-full bg-violet-400" />
                    <h3 className="font-semibold text-white">Categorical features</h3>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {categoricalFields.map((field) => (
                      <SelectField
                        key={field.key}
                        label={field.label}
                        value={categorical[field.key] ?? ""}
                        options={options.categorical_options[field.key] ?? []}
                        onChange={(value) =>
                          updateCategorical(field.key, value)
                        }
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <span className="h-6 w-1 rounded-full bg-fuchsia-400" />
                    <h3 className="font-semibold text-white">CWE category</h3>
                  </div>

                  <FieldLabel hint="Choose a CWE category from the fitted encoder's saved categories.">
                    Common Weakness Enumeration
                  </FieldLabel>

                  <div className="relative mb-3">
                    <Search
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      value={cweSearch}
                      onChange={(e) => setCweSearch(e.target.value)}
                      placeholder="Search CWE categories..."
                      className="w-full rounded-xl border border-white/10 bg-[#0b1728] py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-fuchsia-400/60"
                    />
                  </div>

                  <select
                    value={categorical.cwe_category ?? ""}
                    onChange={(e) =>
                      updateCategorical("cwe_category", e.target.value)
                    }
                    size={Math.min(Math.max(filteredCweOptions.length, 2), 6)}
                    className="w-full rounded-xl border border-white/10 bg-[#0b1728] p-2 text-sm text-slate-200 outline-none focus:border-fuchsia-400/60"
                  >
                    {filteredCweOptions.map((option) => (
                      <option
                        key={option}
                        value={option}
                        className="rounded-lg p-2"
                      >
                        {option}
                      </option>
                    ))}
                  </select>

                  <p className="mt-2 text-xs text-slate-500">
                    Showing {filteredCweOptions.length} matching categories from{" "}
                    {cweOptions.length.toLocaleString()} saved categories.
                    {filteredCweOptions.length === 100 &&
                      " Refine your search to narrow the list."}
                  </p>

                  {!filteredCweOptions.includes(categorical.cwe_category) && (
                    <p className="mt-2 text-xs text-cyan-300">
                      Current selection: {categorical.cwe_category}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-cyan-400/10 bg-cyan-400/[0.04] p-4">
                  <div className="flex items-start gap-3">
                    <CircleHelp
                      size={18}
                      className="mt-0.5 shrink-0 text-cyan-300"
                    />
                    <p className="text-xs leading-6 text-slate-400">
                      These fields must describe the same vulnerability record.
                      Synthetic values are suitable for interface testing, but
                      should not be interpreted as a real vulnerability assessment.
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={predicting || !options || !categorical.cwe_category}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-cyan-950/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {predicting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Running inference...
                    </>
                  ) : (
                    <>
                      <BrainCircuit size={18} />
                      Generate prediction
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div className="rounded-xl border border-white/10 p-5 text-sm text-slate-400">
                Prediction options are unavailable.
              </div>
            )}
          </section>

          <div className="space-y-6">
            <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b1525]/90 shadow-xl shadow-black/10">
              <div className="border-b border-white/[0.07] p-5 md:p-6">
                <p className="text-xs font-semibold tracking-[0.18em] text-violet-300">
                  INFERENCE OUTPUT
                </p>
                <h2 className="mt-2 text-xl font-bold text-white">
                  Prediction result
                </h2>
              </div>

              {predictionError && (
                <div className="m-5 flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-200">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  {predictionError}
                </div>
              )}

              {!prediction && !predictionError && (
                <div className="flex min-h-80 flex-col items-center justify-center px-6 py-10 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.07]">
                    <BrainCircuit size={29} className="text-cyan-300" />
                  </div>
                  <h3 className="font-semibold text-white">Awaiting inference</h3>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-slate-500">
                    Complete the vulnerability characteristics and generate a
                    prediction to see the model output here.
                  </p>
                </div>
              )}

              {prediction && (
                <div className="space-y-6 p-5 md:p-6">
                  <div
                    className={`rounded-2xl border p-4 ${
                      prediction.prediction === 1
                        ? "border-amber-400/20 bg-amber-400/[0.07]"
                        : "border-cyan-400/20 bg-cyan-400/[0.06]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {prediction.prediction === 1 ? (
                        <AlertTriangle className="text-amber-300" size={23} />
                      ) : (
                        <CheckCircle2 className="text-cyan-300" size={23} />
                      )}

                      <div>
                        <p className="text-xs text-slate-400">
                          Model classification
                        </p>
                        <p className="mt-1 font-bold text-white">
                          {prediction.prediction === 1
                            ? "Predicted KEV-label membership"
                            : "Not predicted as KEV-label membership"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="text-sm text-slate-400">
                          Predicted probability
                        </p>
                        <p className="mt-1 text-4xl font-bold tracking-tight text-white">
                          {probabilityPercent.toFixed(2)}%
                        </p>
                      </div>

                      <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-300">
                        {modelLabels[prediction.model] ?? prediction.model}
                      </span>
                    </div>

                    <div className="mt-5">
                      <div className="relative h-3 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all"
                          style={{
                            width: `${Math.min(probabilityPercent, 100)}%`,
                          }}
                        />
                        <div
                          className="absolute -top-1 h-5 w-0.5 bg-white shadow"
                          style={{
                            left: `${Math.min(thresholdPercent, 100)}%`,
                          }}
                          title={`Threshold: ${thresholdPercent.toFixed(2)}%`}
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                        <span>Probability: {probabilityPercent.toFixed(2)}%</span>
                        <span>Threshold: {thresholdPercent.toFixed(2)}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                      <p className="text-xs text-slate-500">Threshold</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-white">
                        {prediction.threshold.toFixed(6)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                      <p className="text-xs text-slate-500">Output features</p>
                      <p className="mt-1 text-lg font-semibold text-white">
                        {prediction.transformed_feature_count}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <p className="text-xs font-semibold text-slate-300">
                      Evaluation context
                    </p>
                    <p className="mt-2 text-xs leading-6 text-slate-400">
                      {prediction.evaluation_context}.
                    </p>
                    <p className="mt-2 text-xs leading-6 text-slate-500">
                      Target: {prediction.target}.
                    </p>
                    <p className="mt-2 text-xs leading-6 text-amber-300/80">
                      {prediction.warning}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPrediction(null)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300 transition hover:bg-white/[0.04] hover:text-white"
                  >
                    <XCircle size={16} />
                    Clear result
                  </button>
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-amber-400/15 bg-amber-400/[0.045] p-5">
              <div className="flex items-center gap-2 text-amber-300">
                <AlertTriangle size={19} />
                <h3 className="font-semibold">Research limitations</h3>
              </div>

              <ul className="mt-4 space-y-3 text-xs leading-6 text-slate-400">
                <li>
                  • The target is membership in the dated CISA KEV snapshot used
                  to create the research labels.
                </li>
                <li>
                  • Thresholds were selected using 2023 validation data.
                </li>
                <li>
                  • Validation performance is low; predictions should be treated
                  as experimental research estimates.
                </li>
                <li>
                  • A negative prediction does not establish that a vulnerability
                  has never been exploited.
                </li>
              </ul>
            </section>
          </div>
        </div>
      </main>
    </WorkspaceShell>
  );
}
