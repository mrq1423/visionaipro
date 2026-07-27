type SidebarItem = {
  key: string;
  label: string;
  icon: string;
};

interface SidebarProps {
  active: string;
  onChange: (key: string) => void;
  collapsed: boolean;
  onToggle: () => void;
  items: SidebarItem[];
}

const Sidebar = ({ active, onChange, collapsed, onToggle, items }: SidebarProps) => {
  return (
    <aside className="hidden h-full w-64 flex-col gap-6 border-r border-white/5 bg-black/40 px-4 py-6 md:flex">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-500" />
          {!collapsed && (
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-indigo-200">VisionAI</p>
              <p className="text-lg font-semibold">Pro Studio</p>
            </div>
          )}
        </div>
        <button
          onClick={onToggle}
          className="rounded-full border border-white/10 px-2 py-1 text-xs text-slate-300"
        >
          {collapsed ? '>' : '<'}
        </button>
      </div>

      <nav className="flex flex-col gap-2">
        {items.map((item) => (
          <button
            key={item.key}
            onClick={() => onChange(item.key)}
            className={`group flex items-center gap-3 rounded-2xl px-3 py-2 text-sm transition ${
              active === item.key
                ? 'bg-white/10 text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <span className="text-base">{item.icon}</span>
            {!collapsed && <span>{item.label}</span>}
          </button>
        ))}
      </nav>

      <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-slate-400">
        Enterprise-grade AI render pipeline
      </div>
    </aside>
  );
};

export default Sidebar;
