"use client";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <section className="panel" data-testid="page-error">
      <h1>Something went wrong</h1>
      <p className="empty">{error.message || "Unexpected error while rendering this page."}</p>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
