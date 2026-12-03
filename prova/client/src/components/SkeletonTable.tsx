export function SkeletonTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="glass overflow-hidden">
      <div className="border-b border-line px-5 py-3.5">
        <div className="skeleton h-3 w-40" />
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-3.5">
            <div className="skeleton h-3 flex-1" />
            <div className="skeleton h-5 w-16 rounded-full" />
            <div className="skeleton h-5 w-16 rounded-full" />
            <div className="skeleton h-3 w-12" />
            <div className="skeleton h-5 w-20 rounded-full" />
            <div className="skeleton h-4 w-4" />
          </div>
        ))}
      </div>
    </div>
  );
}
