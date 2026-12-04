
"use client";

import { useEffect, useMemo, useState } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  CheckCircle2,
  Database,
  Factory,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tag,
  TrendingUp,
  X,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

type Vendor = {
  vendor: string;
  cve_count: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  unknown: number;
};

type Product = {
  product: string;
  cve_count: number;
};

type CVERecord = {
  cve_id: string;
  kev_date_added: string | null;
  cvss_v31_severity: string | null;
  cvss_v31_score: number | null;
  published: string | null;
  vendors: string | null;
  products: string | null;
};

type VendorResponse = {
  summary: {
    kev_records: number;
    vendors_with_metadata: number;
    products_with_metadata: number;
    vendor_cve_associations: number;
    product_cve_associations: number;
  };
  severity_distribution: Record<string, number>;
  vendors: Vendor[];
  products: Product[];
  matching_cves: CVERecord[];
  filters: {
    q: string | null;
    limit: number;
  };
  data_source: string;
};

const severityConfig = [
  { key: "CRITICAL", label: "Critical", color: "#fb7185" },
  { key: "HIGH", label: "High", color: "#fb923c" },
  { key: "MEDIUM", label: "Medium", color: "#facc15" },
  { key: "LOW", label: "Low", color: "#38bdf8" },
  { key: "UNKNOWN", label: "Unknown", color: "#64748b" },
];

const numberFormat = new Intl.NumberFormat("en-US");

function formatNumber(value: number | undefined) {
  return numberFormat.format(value ?? 0);
}

function formatDate(value: string | null) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function displayName(value: string) {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function severityClass(severity: string | null) {
  switch ((severity || "").toUpperCase()) {
    case "CRITICAL":
      return "border-rose-400/20 bg-rose-400/10 text-rose-300";
    case "HIGH":
      return "border-orange-400/20 bg-orange-400/10 text-orange-300";
    case "MEDIUM":
      return "border-amber-300/20 bg-amber-300/10 text-amber-200";
    case "LOW":
      return "border-cyan-300/20 bg-cyan-300/10 text-cyan-200";
    default:
      return "border-slate-400/20 bg-slate-400/10 text-slate-400";
  }
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  accent: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0b1523]/80 p-5 transition-all hover:border-cyan-300/20">
      <div
        className={`absolute -right-8 -top-8 h-24 w-24 rounded-full blur-3xl ${accent}`}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
            {label}
          </p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
            {value}
          </p>
          <p className="mt-2 text-[10px] text-slate-500">{detail}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-3">
          <Icon size={18} className="text-cyan-300" />
        </div>
      </div>
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string | null }) {
  return (
    <span
      className={`inline-flex rounded-lg border px-2 py-1 text-[9px] font-bold tracking-wide ${severityClass(severity)}`}
    >
      {severity || "UNKNOWN"}
    </span>
  );
}

export default function VendorIntelligencePage() {
  const [data, setData] = useState<VendorResponse | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedCve, setSelectedCve] = useState<CVERecord | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const timeout = window.setTimeout(async () => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({ limit: "50" });

        if (search.trim()) {
          params.set("q", search.trim());
        }

        const response = await fetch(
          `${API_BASE}/api/vendors/overview?${params.toString()}`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          let message = `API request failed (${response.status})`;

          try {
            const body = await response.json();
            if (body.detail) message = body.detail;
          } catch {
            // Keep the HTTP error message.
          }

          throw new Error(message);
        }

        const result: VendorResponse = await response.json();

        if (!result.summary || !Array.isArray(result.vendors)) {
          throw new Error("The vendor API returned an unexpected response.");
        }

        setData(result);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error ? err.message : "Unable to load vendor data."
        );
        setData(null);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [search, refreshKey]);

  const severityTotal = useMemo(() => {
    if (!data) return 0;

    return Object.values(data.severity_distribution).reduce(
      (sum, value) => sum + value,
      0
    );
  }, [data]);

  const severityGradient = useMemo(() => {
    if (!data || severityTotal === 0) return "conic-gradient(#1e293b 0% 100%)";

    let current = 0;

    const segments = severityConfig.map((item) => {
      const value = data.severity_distribution[item.key] || 0;
      const start = current;
      current += (value / severityTotal) * 100;

      return `${item.color} ${start}% ${current}%`;
    });

    return `conic-gradient(${segments.join(", ")})`;
  }, [data, severityTotal]);

  const highestVendor = data?.vendors?.[0];

  const handleRefresh = () => {
    setRefreshing(true);
    setRefreshKey((value) => value + 1);
  };

  const selectVendor = (vendor: string) => {
    setSearch(vendor);
    setSelectedCve(null);
  };

  return (
    <WorkspaceShell
      title="Vendor Intelligence"
      searchValue={search}
      onSearchChange={setSearch}
    >
      <div className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-7 lg:p-10">
        {/* Page heading */}
        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
              <span className="text-[9px] font-semibold tracking-[0.24em] text-cyan-300/80">
                VENDOR RESEARCH
              </span>
              <span className="rounded-md border border-emerald-400/20 bg-emerald-400/[0.07] px-2 py-1 text-[9px] font-semibold text-emerald-300">
                DATA CONNECTED
              </span>
            </div>

            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Vendor Intelligence
            </h2>

            <p className="mt-2 max-w-2xl text-xs leading-6 text-slate-400">
              Analyze vendor exposure across known exploited vulnerabilities,
              affected products, and CVSS severity classifications.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-cyan-300/15 bg-cyan-300/[0.06] px-4 text-[10px] font-semibold text-cyan-200 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.11] disabled:opacity-50 xl:self-auto"
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh data
          </button>
        </div>

        {/* API status */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0b1523]/70 px-4 py-3">
          <div className="flex items-center gap-2">
            {error ? (
              <AlertCircle size={14} className="text-rose-400" />
            ) : loading ? (
              <Loader2 size={14} className="animate-spin text-cyan-300" />
            ) : (
              <CheckCircle2 size={14} className="text-emerald-400" />
            )}

            <span className="text-[10px] text-slate-400">
              {error
                ? "API connection or data error"
                : loading
                  ? "Loading vendor intelligence..."
                  : "Connected to local NVD / KEV dataset"}
            </span>
          </div>

          <span className="text-[9px] text-slate-600">
            Source: {data?.data_source || "Awaiting API response"}
          </span>
        </div>

        {/* Error state */}
        {error && (
          <div className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.055] p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle size={18} className="mt-0.5 text-rose-300" />
              <div>
                <p className="text-sm font-semibold text-rose-200">
                  Unable to load vendor intelligence
                </p>
                <p className="mt-2 break-words text-xs leading-5 text-slate-400">
                  {error}
                </p>
                <p className="mt-2 text-[10px] text-slate-500">
                  Check that FastAPI is running and the vendor dataset is
                  available.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Loading state */}
        {loading && !data && !error && (
          <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-[#0b1523]/70">
            <Loader2 size={28} className="animate-spin text-cyan-300" />
            <p className="mt-4 text-xs text-slate-400">
              Retrieving actual vendor records...
            </p>
          </div>
        )}

        {data && (
          <>
            {/* Summary cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="KEV DATASET RECORDS"
                value={formatNumber(data.summary.kev_records)}
                detail="Records marked as KEV"
                icon={ShieldAlert}
                accent="bg-rose-500/10"
              />

              <MetricCard
                label="VENDORS IDENTIFIED"
                value={formatNumber(data.summary.vendors_with_metadata)}
                detail="Unique vendor names"
                icon={Factory}
                accent="bg-cyan-500/10"
              />

              <MetricCard
                label="PRODUCTS IDENTIFIED"
                value={formatNumber(data.summary.products_with_metadata)}
                detail="Unique product names"
                icon={Boxes}
                accent="bg-violet-500/10"
              />

              <MetricCard
                label="VENDOR ASSOCIATIONS"
                value={formatNumber(data.summary.vendor_cve_associations)}
                detail="Unique CVE / vendor pairs"
                icon={Activity}
                accent="bg-emerald-500/10"
              />
            </div>

            {/* Search and overview */}
            <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
              <section className="rounded-2xl border border-white/[0.07] bg-[#0b1523]/80 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
                      VENDOR EXPLORER
                    </p>
                    <h3 className="mt-2 text-base font-semibold text-white">
                      Vendor exposure rankings
                    </h3>
                  </div>
                  <span className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-[9px] text-slate-400">
                    Top {data.vendors.length} results
                  </span>
                </div>

                <div className="mt-5 flex h-11 items-center gap-3 rounded-xl border border-white/[0.08] bg-[#060d18] px-3 transition focus-within:border-cyan-300/30">
                  <Search size={15} className="shrink-0 text-slate-500" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search vendors, e.g. microsoft..."
                    className="min-w-0 flex-1 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear vendor search"
                      className="rounded-md p-1 text-slate-500 hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="mt-5 space-y-2">
                  {data.vendors.length === 0 ? (
                    <div className="rounded-xl border border-white/[0.06] p-6 text-center">
                      <Search
                        size={20}
                        className="mx-auto text-slate-600"
                      />
                      <p className="mt-3 text-xs text-slate-400">
                        No matching vendors found.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        className="mt-3 text-[10px] font-semibold text-cyan-300"
                      >
                        Clear search
                      </button>
                    </div>
                  ) : (
                    data.vendors.map((vendor, index) => {
                      const isSelected =
                        search.trim().toLowerCase() ===
                        vendor.vendor.toLowerCase();

                      const maximum = Math.max(
                        data.vendors[0]?.cve_count || 1,
                        1
                      );

                      return (
                        <motion.button
                          type="button"
                          key={vendor.vendor}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(index * 0.015, 0.2) }}
                          onClick={() => selectVendor(vendor.vendor)}
                          className={`w-full rounded-xl border p-3 text-left transition ${
                            isSelected
                              ? "border-cyan-300/25 bg-cyan-300/[0.07]"
                              : "border-white/[0.045] bg-white/[0.015] hover:border-white/[0.12] hover:bg-white/[0.035]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.035] text-[10px] font-bold text-cyan-200">
                                {String(index + 1).padStart(2, "0")}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-200">
                                  {displayName(vendor.vendor)}
                                </p>
                                <p className="mt-1 text-[9px] text-slate-500">
                                  {formatNumber(vendor.cve_count)} associated
                                  CVEs
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              <p className="text-sm font-semibold tabular-nums text-white">
                                {formatNumber(vendor.cve_count)}
                              </p>
                              <p className="text-[8px] tracking-wide text-slate-600">
                                CVE COUNT
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500"
                              style={{
                                width: `${(vendor.cve_count / maximum) * 100}%`,
                              }}
                            />
                          </div>

                          <div className="mt-2 flex flex-wrap gap-3 text-[9px]">
                            <span className="text-rose-300">
                              Critical {vendor.critical}
                            </span>
                            <span className="text-orange-300">
                              High {vendor.high}
                            </span>
                            <span className="text-amber-200">
                              Medium {vendor.medium}
                            </span>
                            {isSelected && (
                              <span className="ml-auto text-cyan-300">
                                Selected
                              </span>
                            )}
                          </div>
                        </motion.button>
                      );
                    })
                  )}
                </div>

                <p className="mt-4 text-[9px] leading-5 text-slate-600">
                  Rankings show the first 50 vendors returned by the API,
                  ordered by unique associated CVE count. Search to inspect
                  another vendor.
                </p>
              </section>

              {/* Severity distribution */}
              <section className="rounded-2xl border border-white/[0.07] bg-[#0b1523]/80 p-5 sm:p-6">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
                    RISK DISTRIBUTION
                  </p>
                  <h3 className="mt-2 text-base font-semibold text-white">
                    KEV severity breakdown
                  </h3>
                  <p className="mt-1 text-[10px] text-slate-500">
                    CVSS v3.1 severity classifications
                  </p>
                </div>

                <div className="mt-7 flex flex-col items-center gap-8 sm:flex-row sm:justify-around">
                  <div
                    className="relative flex h-48 w-48 shrink-0 items-center justify-center rounded-full"
                    style={{ background: severityGradient }}
                  >
                    <div className="flex h-[142px] w-[142px] flex-col items-center justify-center rounded-full border border-white/[0.06] bg-[#0b1523]">
                      <span className="text-3xl font-semibold tabular-nums text-white">
                        {formatNumber(severityTotal)}
                      </span>
                      <span className="mt-1 text-[9px] tracking-[0.15em] text-slate-500">
                        CLASSIFIED
                      </span>
                    </div>
                  </div>

                  <div className="w-full max-w-[240px] space-y-4">
                    {severityConfig.map((item) => {
                      const value =
                        data.severity_distribution[item.key] || 0;

                      const percentage =
                        severityTotal > 0
                          ? (value / severityTotal) * 100
                          : 0;

                      return (
                        <div key={item.key}>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              <span className="text-[10px] text-slate-400">
                                {item.label}
                              </span>
                            </div>
                            <span className="text-[10px] font-semibold tabular-nums text-slate-200">
                              {formatNumber(value)}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${percentage}%`,
                                backgroundColor: item.color,
                              }}
                            />
                          </div>
                          <p className="mt-1 text-right text-[8px] text-slate-600">
                            {percentage.toFixed(2)}%
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-7 rounded-xl border border-white/[0.055] bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-cyan-300" />
                    <p className="text-[10px] font-semibold text-slate-300">
                      Severity methodology
                    </p>
                  </div>
                  <p className="mt-2 text-[10px] leading-5 text-slate-500">
                    Counts are derived from the CVSS v3.1 severity field in
                    the local KEV dataset. Unknown classifications are
                    displayed separately.
                  </p>
                </div>
              </section>
            </div>

            {/* Product intelligence */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#0b1523]/80 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
                    PRODUCT INTELLIGENCE
                  </p>
                  <h3 className="mt-2 text-base font-semibold text-white">
                    Most frequently affected products
                  </h3>
                  <p className="mt-1 text-[10px] text-slate-500">
                    Ranked by unique associated KEV CVEs
                  </p>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2">
                  <span className="text-[9px] text-slate-400">
                    {data.products.length} products returned
                  </span>
                </div>
              </div>

              {data.products.length === 0 ? (
                <p className="mt-6 rounded-xl border border-white/[0.06] p-6 text-center text-xs text-slate-500">
                  No matching product records are available.
                </p>
              ) : (
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {data.products.slice(0, 18).map((product, index) => {
                    const maximum = Math.max(
                      data.products[0]?.cve_count || 1,
                      1
                    );

                    return (
                      <div
                        key={product.product}
                        className="rounded-xl border border-white/[0.055] bg-white/[0.015] p-4 transition hover:border-cyan-300/15"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-300/10 bg-violet-300/[0.06]">
                              <Boxes
                                size={14}
                                className="text-violet-300"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="break-words text-[11px] font-semibold text-slate-200">
                                {displayName(product.product)}
                              </p>
                              <p className="mt-1 text-[9px] text-slate-600">
                                Product rank #{index + 1}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-white">
                            {formatNumber(product.cve_count)}
                          </span>
                        </div>

                        <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-400"
                            style={{
                              width: `${(product.cve_count / maximum) * 100}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-[8px] tracking-wide text-slate-600">
                          ASSOCIATED CVEs
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="mt-4 text-[9px] text-slate-600">
                Showing up to 18 products from the API response. Product
                counts represent unique CVE/product associations.
              </p>
            </section>

            {/* Matching CVEs */}
            <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0b1523]/80">
              <div className="flex flex-col justify-between gap-3 border-b border-white/[0.06] p-5 sm:flex-row sm:items-center sm:p-6">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
                    VULNERABILITY RECORDS
                  </p>
                  <h3 className="mt-2 text-base font-semibold text-white">
                    {search.trim()
                      ? `Matching records: ${displayName(search.trim())}`
                      : "Vendor CVE records"}
                  </h3>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {search.trim()
                      ? "Records returned for the current vendor search."
                      : "Select a vendor or search above to retrieve its CVE records."}
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2">
                  <Database size={12} className="text-cyan-300" />
                  <span className="text-[9px] text-slate-400">
                    {data.matching_cves.length} records returned
                  </span>
                </div>
              </div>

              {data.matching_cves.length > 0 ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left">
                      <thead>
                        <tr className="border-b border-white/[0.05] bg-white/[0.015]">
                          {[
                            "CVE IDENTIFIER",
                            "SEVERITY",
                            "CVSS 3.1",
                            "PUBLISHED",
                            "KEV DATE ADDED",
                            "VENDOR",
                          ].map((heading) => (
                            <th
                              key={heading}
                              className="px-5 py-3 text-[8px] font-semibold tracking-[0.15em] text-slate-600"
                            >
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {data.matching_cves.map((record) => (
                          <tr
                            key={record.cve_id}
                            className="border-b border-white/[0.035] transition hover:bg-white/[0.025]"
                          >
                            <td className="px-5 py-4">
                              <button
                                type="button"
                                onClick={() => setSelectedCve(record)}
                                className="text-[10px] font-semibold text-cyan-300 hover:text-cyan-200"
                              >
                                {record.cve_id}
                              </button>
                            </td>
                            <td className="px-5 py-4">
                              <SeverityBadge
                                severity={record.cvss_v31_severity}
                              />
                            </td>
                            <td className="px-5 py-4 text-[10px] font-semibold tabular-nums text-slate-200">
                              {record.cvss_v31_score ?? "N/A"}
                            </td>
                            <td className="px-5 py-4 text-[10px] text-slate-400">
                              {formatDate(record.published)}
                            </td>
                            <td className="px-5 py-4 text-[10px] text-slate-400">
                              {formatDate(record.kev_date_added)}
                            </td>
                            <td className="px-5 py-4 text-[10px] text-slate-300">
                              {record.vendors
                                ? displayName(record.vendors)
                                : "Not listed"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="border-t border-white/[0.05] px-5 py-4">
                    <p className="text-[9px] leading-5 text-slate-600">
                      The API currently returns a maximum of 100 matching CVE
                      records for a vendor search. This table displays the
                      returned records, not necessarily the vendor&apos;s
                      complete vulnerability history.
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex min-h-[190px] flex-col items-center justify-center px-5 text-center">
                  <Search size={24} className="text-slate-600" />
                  <p className="mt-3 text-xs font-medium text-slate-300">
                    {search.trim()
                      ? "No matching CVE records returned"
                      : "Select a vendor to inspect its CVEs"}
                  </p>
                  <p className="mt-2 max-w-md text-[10px] leading-5 text-slate-600">
                    {search.trim()
                      ? "Try another vendor name or clear your search."
                      : "Choose a vendor from the ranking above. Its matching records will appear here."}
                  </p>
                </div>
              )}
            </section>

            {/* Dataset methodology */}
            <section className="rounded-2xl border border-cyan-300/[0.09] bg-cyan-300/[0.025] p-5">
              <div className="flex items-center gap-2">
                <Database size={14} className="text-cyan-300" />
                <h3 className="text-[10px] font-semibold tracking-[0.13em] text-cyan-200">
                  DATA SOURCE & METHODOLOGY
                </h3>
              </div>

              <div className="mt-3 grid gap-4 text-[10px] leading-5 text-slate-500 sm:grid-cols-2">
                <p>
                  Vendor and product associations are extracted from the
                  local NVD / KEV timeline dataset. Duplicate CVE/entity pairs
                  are removed before aggregation.
                </p>
                <p>
                  Vendor exposure counts represent associations with KEV-listed
                  records, not all vulnerabilities affecting a vendor. The
                  severity breakdown uses CVSS v3.1 classifications.
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/[0.06] pt-4 text-[9px] text-slate-500">
                <span>
                  Product associations:{" "}
                  <strong className="text-slate-300">
                    {formatNumber(data.summary.product_cve_associations)}
                  </strong>
                </span>
                <span>
                  Vendor associations:{" "}
                  <strong className="text-slate-300">
                    {formatNumber(data.summary.vendor_cve_associations)}
                  </strong>
                </span>
                <span>
                  Source:{" "}
                  <strong className="text-slate-300">
                    {data.data_source}
                  </strong>
                </span>
              </div>
            </section>
          </>
        )}
      </div>

      {/* CVE details modal */}
      <AnimatePresence>
        {selectedCve && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setSelectedCve(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.98 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#0b1727] p-5 shadow-2xl sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[9px] font-semibold tracking-[0.18em] text-cyan-300">
                    VULNERABILITY DETAILS
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-white">
                    {selectedCve.cve_id}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCve(null)}
                  aria-label="Close details"
                  className="rounded-lg border border-white/[0.08] p-2 text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <SeverityBadge
                  severity={selectedCve.cvss_v31_severity}
                />
                <span className="text-xs text-slate-400">
                  CVSS v3.1 score:{" "}
                  <strong className="text-white">
                    {selectedCve.cvss_v31_score ?? "Not available"}
                  </strong>
                </span>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2 text-slate-500">
                    <CalendarDays size={13} />
                    <span className="text-[9px] tracking-wide">
                      PUBLICATION DATE
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-200">
                    {formatDate(selectedCve.published)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2 text-slate-500">
                    <ShieldAlert size={13} />
                    <span className="text-[9px] tracking-wide">
                      KEV DATE ADDED
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-200">
                    {formatDate(selectedCve.kev_date_added)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Factory size={13} />
                    <span className="text-[9px] tracking-wide">VENDOR</span>
                  </div>
                  <p className="mt-2 break-words text-xs text-slate-200">
                    {selectedCve.vendors
                      ? displayName(selectedCve.vendors)
                      : "Not listed"}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Tag size={13} />
                    <span className="text-[9px] tracking-wide">PRODUCTS</span>
                  </div>
                  <p className="mt-2 break-words text-xs leading-5 text-slate-200">
                    {selectedCve.products
                      ? selectedCve.products
                          .split("|")
                          .map(displayName)
                          .join(", ")
                      : "Not listed"}
                  </p>
                </div>
              </div>

              <p className="mt-5 text-[9px] leading-5 text-slate-600">
                Details are based on the fields returned by the local vendor
                intelligence API. No additional CVE information is inferred.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </WorkspaceShell>
  );
}
