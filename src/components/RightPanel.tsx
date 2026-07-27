interface RightPanelProps {
  credits: number;
  unlimited: boolean;
  role: 'user' | 'owner';
  warning: boolean;
  onUpgrade: () => void;
  stage: string;
  prompt: string;
  revisions: { id: number; title: string; detail: string }[];
}

const RightPanel = ({
  credits,
  unlimited,
  role,
  warning,
  onUpgrade,
  stage,
  prompt,
  revisions,
}: RightPanelProps) => {
  return (
    <aside className="hidden h-full w-72 flex-col gap-6 border-l border-white/5 bg-black/40 px-5 py-6 xl:flex">
      <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Credits</p>
        <p className="mt-2 text-2xl font-semibold text-white">
          {role === 'owner' || unlimited ? 'Unlimited' : credits}
        </p>
        <button
          onClick={onUpgrade}
          className="mt-4 w-full rounded-2xl border border-white/10 px-3 py-2 text-sm text-slate-200"
        >
          Upgrade plan
        </button>
        {warning && (
          <p className="mt-3 text-xs text-amber-300">
            Low credits. Upgrade to avoid stalled generations.
          </p>
        )}
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Current stage</p>
        <p className="mt-2 text-lg font-semibold text-white">{stage}</p>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500 animate-[gradientShift_6s_ease_infinite]" />
        </div>
        <p className="mt-3 text-xs text-slate-400">Auto-saved prompt</p>
        <p className="mt-1 text-xs text-slate-200 line-clamp-4">{prompt || 'Draft is empty.'}</p>
      </div>

      <div className="rounded-3xl border border-white/10 bg-slate-900/60 p-4">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Design system updates</p>
        <div className="mt-3 space-y-3 text-xs text-slate-300">
          {revisions.length === 0 ? (
            <p className="text-slate-500">No updates yet.</p>
          ) : (
            revisions.map((item) => (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-slate-400">{item.detail}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
};

export default RightPanel;
