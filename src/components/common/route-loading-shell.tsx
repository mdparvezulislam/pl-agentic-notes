export function RouteLoadingShell({
  label = "Loading page",
  cards = 3,
}: {
  label?: string;
  cards?: number;
}) {
  return (
    <div
      className="min-h-screen bg-paper text-ink"
      aria-busy="true"
      aria-label={label}
    >
      <div className="h-14 border-b border-line bg-surface" />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-2.5">
          <div className="h-7 w-52 animate-pulse rounded-[var(--radius-sm)] bg-paper-deep" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-[var(--radius-sm)] bg-paper-deep" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: cards }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-[var(--radius-lg)] border border-line bg-surface"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
