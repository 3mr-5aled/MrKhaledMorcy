export default function AdminLoading() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="جاري تحميل لوحة التحكم">
      {/* Header skeleton */}
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-xl bg-gray-200" />
        <div className="h-4 w-80 rounded-lg bg-gray-200/80" />
      </div>

      {/* Stats grid skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-6">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-3"
          >
            <div className="h-10 w-10 rounded-xl bg-gray-200" />
            <div className="h-4 w-20 rounded bg-gray-200/80" />
            <div className="h-7 w-12 rounded bg-gray-200" />
          </div>
        ))}
      </div>

      {/* Content block skeleton */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
        <div className="h-6 w-36 rounded-lg bg-gray-200" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-20 rounded-xl bg-gray-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
