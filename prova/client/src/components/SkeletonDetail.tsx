export function SkeletonDetail() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="skeleton h-4 w-20" />
        <div className="skeleton h-6 w-2/5" />
        <div className="skeleton h-5 w-16 rounded-full" />
        <div className="skeleton h-5 w-20 rounded-full" />
      </div>
      <div className="glass p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="skeleton h-3 w-16" />
              <div className="skeleton h-4 w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass space-y-3 p-5">
          <div className="skeleton h-4 w-28" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton h-3 w-full" />
          ))}
        </div>
        <div className="glass space-y-3 p-5">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-40 w-full" />
        </div>
      </div>
    </div>
  );
}
