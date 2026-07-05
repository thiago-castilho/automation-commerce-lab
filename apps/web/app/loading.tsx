export default function Loading() {
  return (
    <section className="panel" data-testid="page-loading" aria-busy="true">
      <h1>Loading…</h1>
      <p className="empty">Fetching data from the API.</p>
    </section>
  );
}
