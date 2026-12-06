export default function NotebookWorkspaceLoading() {
  return (
    <div
      className="flex h-[100dvh] flex-col overflow-hidden bg-paper text-ink"
      aria-busy="true"
      aria-label="Loading notebook workspace"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 animate-pulse rounded-[var(--radius-sm)] bg-paper-deep" />
          <div className="h-8 w-8 animate-pulse rounded-[var(--radius-sm)] bg-paper-deep" />
          <div className="h-5 w-36 animate-pulse rounded-[var(--radius-sm)] bg-paper-deep" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 animate-pulse rounded-[var(--radius-md)] bg-paper-deep" />
          <div className="h-9 w-9 animate-pulse rounded-[var(--radius-md)] bg-paper-deep" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="hidden w-52 shrink-0 flex-col gap-3 border-r border-line bg-paper p-3 md:flex">
          <div className="h-4 w-20 animate-pulse rounded bg-paper-deep" />
          <div className="aspect-[794/1123] w-full animate-pulse rounded-[var(--radius-sm)] border border-line bg-surface" />
          <div className="aspect-[794/1123] w-full animate-pulse rounded-[var(--radius-sm)] border border-line bg-surface/60" />
        </div>
        <div className="desk-grid flex flex-1 items-start justify-center overflow-hidden bg-paper-deep/40 p-4 sm:p-8">
          <div className="aspect-[794/1123] w-full max-w-[794px] animate-pulse rounded-[var(--radius-md)] border border-line bg-surface shadow-paper" />
        </div>
      </div>
    </div>
  );
}
