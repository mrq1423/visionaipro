interface MobileNavProps {
  active: string;
  onChange: (key: string) => void;
  onGenerate: () => void;
}

const MobileNav = ({ active, onChange, onGenerate }: MobileNavProps) => {
  const items = [
    { key: 'generate', label: 'Create' },
    { key: 'dashboard', label: 'History' },
    { key: 'billing', label: 'Plans' },
  ];
  return (
    <nav className="fixed bottom-4 left-1/2 z-40 w-[92%] -translate-x-1/2 rounded-full border border-white/10 bg-black/80 px-4 py-2 backdrop-blur-md md:hidden">
      <div className="flex items-center justify-between">
        {items.map((item) => (
          <button
            key={item.key}
            onClick={() => onChange(item.key)}
            className={`rounded-full px-4 py-2 text-xs ${
              active === item.key ? 'bg-white/10 text-white' : 'text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
        <button
          onClick={onGenerate}
          className="rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/40"
        >
          Generate
        </button>
      </div>
    </nav>
  );
};

export default MobileNav;
