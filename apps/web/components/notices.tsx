export function AuthNotice({ status, area }: { status: number; area: string }) {
  if (status === 0) {
    return (
      <section className="panel" data-testid="api-offline">
        <h1>API unavailable</h1>
        <p className="empty">The API at port 4000 is not responding. Start it with <code>npm run dev</code> and reload this page.</p>
      </section>
    );
  }
  if (status === 403) {
    return (
      <section className="panel" data-testid="access-denied">
        <h1>Access denied</h1>
        <p className="empty">Your current role cannot access {area}. Sign in with a user that has the required permission.</p>
      </section>
    );
  }
  return (
    <section className="panel" data-testid="auth-required">
      <h1>Sign in required</h1>
      <p className="empty">You need to sign in to view {area}. Use the login panel on the left, then reload this page.</p>
    </section>
  );
}
