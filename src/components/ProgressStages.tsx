import { motion } from 'framer-motion';

const stages = [
  { key: 'analyze', label: 'Analyzing prompt' },
  { key: 'preview', label: 'Generating preview' },
  { key: 'final', label: 'Enhancing quality' },
];

interface ProgressStagesProps {
  currentStage: 'analyze' | 'preview' | 'final';
}

const ProgressStages = ({ currentStage }: ProgressStagesProps) => {
  return (
    <div className="space-y-3">
      {stages.map((stage, index) => {
        const active = stage.key === currentStage;
        const reached = stages.findIndex((s) => s.key === currentStage) >= index;
        return (
          <motion.div
            key={stage.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex items-center gap-3 rounded-2xl border border-white/10 px-3 py-2 text-sm ${
              active ? 'bg-white/10 text-white' : 'text-slate-400'
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                reached ? 'bg-emerald-400 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-white/20'
              }`}
            />
            <span>{stage.label}</span>
          </motion.div>
        );
      })}
    </div>
  );
};

export default ProgressStages;
