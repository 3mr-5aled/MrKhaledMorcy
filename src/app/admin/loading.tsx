export default function AdminLoading() {
  return (
    <div
      className="space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="جاري تحميل لوحة التحكم"
    >
      {/* Welcome banner skeleton */}
      <div className="bg-white rounded-3xl border border-gray-100 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-full bg-gray-200" />
          <div className="space-y-2">
            <div className="h-6 w-44 rounded-lg bg-gray-200" />
            <div className="h-3.5 w-32 rounded bg-gray-100" />
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <div className="h-10 w-28 rounded-2xl bg-gray-200" />
          <div className="h-10 w-28 rounded-2xl bg-gray-100" />
        </div>
      </div>

      {/* 4 Domain Portals skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl p-5 border border-gray-100 flex flex-col items-center gap-3"
          >
            <div className="w-15 h-15 rounded-2xl bg-gray-200" />
            <div className="h-4 w-24 rounded bg-gray-200" />
            <div className="h-3 w-20 rounded bg-gray-100" />
          </div>
        ))}
      </div>

      {/* 2-Column Workspace skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-100 p-5 space-y-3">
          <div className="h-6 w-48 rounded-lg bg-gray-200" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-14 rounded-2xl bg-gray-100" />
          ))}
        </div>
        <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-100 p-5 space-y-3">
          <div className="h-6 w-36 rounded-lg bg-gray-200" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-12 rounded-2xl bg-gray-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
