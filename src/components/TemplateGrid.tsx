import { motion } from 'framer-motion';

interface TemplateCardProps {
  title: string;
  category: string;
  onApply: () => void;
}

const TemplateCard = ({ title, category, onApply }: TemplateCardProps) => (
  <motion.div
    whileHover={{ y: -4 }}
    className="group relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent p-4"
  >
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.18),_transparent_55%)] opacity-0 transition group-hover:opacity-100" />
    <div className="relative z-10 flex h-full flex-col justify-between gap-4">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{category}</p>
        <h4 className="mt-2 text-lg font-semibold text-white">{title}</h4>
      </div>
      <button
        onClick={onApply}
        className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-200 transition group-hover:border-indigo-400/40"
      >
        Apply template
      </button>
    </div>
  </motion.div>
);

interface TemplateGridProps {
  templates: { id: number; name: string; category?: string | null; prompt: string }[];
  onApply: (prompt: string) => void;
}

const TemplateGrid = ({ templates, onApply }: TemplateGridProps) => {
  return (
    <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
      {templates.map((template) => (
        <div key={template.id} className="mb-4 break-inside-avoid">
          <TemplateCard
            title={template.name}
            category={template.category || 'General'}
            onApply={() => onApply(template.prompt)}
          />
        </div>
      ))}
    </div>
  );
};

export default TemplateGrid;
