export default function NotFound() {
  return (
    <section className="panel" data-testid="page-not-found">
      <h1>Not found</h1>
      <p className="empty">The page or product you are looking for does not exist.</p>
      <a className="button" href="/">Back to catalog</a>
    </section>
  );
}
