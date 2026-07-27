interface SkeletonProps {
  className?: string;
}

const Skeleton = ({ className = '' }: SkeletonProps) => {
  return (
    <div
      className={`rounded-2xl bg-[linear-gradient(110deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0.12)_45%,rgba(255,255,255,0.05)_80%)] bg-[length:200%_100%] animate-[shimmer_2s_infinite] ${className}`}
    />
  );
};

export default Skeleton;
