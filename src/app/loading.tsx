export default function JournalLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="animate-pulse space-y-4 rounded-[2rem] border border-border-soft bg-cream/80 p-8">
        <div className="h-4 w-32 rounded-full bg-beige" />
        <div className="h-10 w-64 rounded-2xl bg-beige" />
        <div className="h-4 w-full max-w-md rounded-full bg-beige/70" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-64 animate-pulse rounded-3xl border border-border-soft bg-cream/70 p-4"
          >
            <div className="h-40 rounded-2xl bg-beige/70" />
            <div className="mt-4 h-5 w-2/3 rounded-full bg-beige" />
          </div>
        ))}
      </div>
    </div>
  );
}
