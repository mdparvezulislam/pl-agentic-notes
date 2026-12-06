export default function DashboardLoading() {
  return (
    <div
      className="min-h-screen bg-paper text-ink"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <div className="h-14 border-b border-line bg-surface" />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-44 animate-pulse rounded-[var(--radius-sm)] bg-paper-deep" />
            <div className="h-4 w-64 animate-pulse rounded-[var(--radius-sm)] bg-paper-deep" />
          </div>
          <div className="h-10 w-36 animate-pulse rounded-[var(--radius-md)] bg-paper-deep" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-[var(--radius-lg)] border border-line bg-surface"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
