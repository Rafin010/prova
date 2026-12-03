export function SkeletonCard() {
  return (
    <div className="glass p-5">
      <div className="flex items-start justify-between">
        <div className="space-y-3">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton h-7 w-16" />
          <div className="skeleton h-3 w-32" />
        </div>
        <div className="skeleton h-10 w-10 rounded-control" />
      </div>
    </div>
  );
}
