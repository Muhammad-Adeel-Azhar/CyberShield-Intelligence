import {
  Activity,
  BrainCircuit,
  ChartNoAxesCombined,
  Database,
  Network,
  Radar,
  ScanSearch,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import WorkspaceShell from "@/components/WorkspaceShell";

type ModulePageProps = {
  title: string;
  description: string;
  eyebrow: string;
  icon: "explorer" | "insights" | "timeline" | "vendor" | "prediction" | "clustering" | "evaluation" | "monitoring" | "comparison";
  scope: string;
};

const icons = {
  explorer: ScanSearch,
  insights: ChartNoAxesCombined,
  timeline: Activity,
  vendor: Database,
  prediction: BrainCircuit,
  clustering: Network,
  evaluation: Workflow,
  monitoring: Radar,
  comparison: ShieldCheck,
};

export default function ModulePage({ title, description, eyebrow, icon, scope }: ModulePageProps) {
  const Icon = icons[icon];

  return (
    <WorkspaceShell title={title}>
      <div className="mx-auto max-w-[1500px] px-4 pb-12 pt-8 sm:px-7 lg:px-10 lg:pt-10">
        <section className="relative overflow-hidden rounded-[26px] border border-white/[0.085] bg-[#091525]/80 p-6 shadow-[0_25px_100px_rgba(0,0,0,0.25)] sm:p-9">
          <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-cyan-500/[0.09] blur-[100px]" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(110,160,210,0.13)_1px,transparent_1px),linear-gradient(90deg,rgba(110,160,210,0.13)_1px,transparent_1px)] [background-size:44px_44px]" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/[0.055] px-3 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
              <span className="text-[9px] font-semibold tracking-[0.2em] text-cyan-200">{eyebrow}</span>
            </div>
            <div className="mt-7 flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.08] text-cyan-200 shadow-[0_0_35px_rgba(34,211,238,0.08)]">
                <Icon size={29} />
              </div>
              <div className="max-w-3xl">
                <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
                <p className="mt-3 text-sm leading-7 text-slate-400">{description}</p>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <section className="rounded-2xl border border-white/[0.075] bg-[#0b1422]/75 p-6 backdrop-blur-2xl sm:p-7">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300/80">Module workspace</p>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-white">Interface ready for module integration</h3>
            <p className="mt-2 max-w-2xl text-xs leading-6 text-slate-400">
              This page establishes the dedicated route and visual workspace for this module. Its original Streamlit analysis and data outputs have not been connected to this Next.js page yet.
            </p>
            <div className="mt-6 rounded-xl border border-dashed border-cyan-300/20 bg-cyan-300/[0.025] p-5">
              <p className="text-[10px] font-semibold tracking-[0.16em] text-cyan-200">NEXT INTEGRATION STEP</p>
              <p className="mt-2 text-xs leading-6 text-slate-400">{scope}</p>
            </div>
          </section>

          <section className="rounded-2xl border border-white/[0.075] bg-[#0b1422]/75 p-6 backdrop-blur-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-300/15 bg-emerald-300/[0.07] text-emerald-300">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Research status</p>
                <p className="mt-1 text-[10px] text-slate-500">Frontend route created</p>
              </div>
            </div>
            <div className="mt-5 border-t border-white/[0.07] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">Page interface</span>
                <span className="text-[10px] font-semibold text-emerald-300">READY</span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">Backend integration</span>
                <span className="text-[10px] font-semibold text-amber-300">PENDING</span>
              </div>
            </div>
            <p className="mt-5 text-[10px] leading-5 text-slate-600">No live monitoring or unsupported data is represented on this page.</p>
          </section>
        </div>
      </div>
    </WorkspaceShell>
  );
}
