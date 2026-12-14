/** What the runtime is doing, or why it failed. Announced to screen readers. */
export function RunStatus({ busy, error }: { busy: string | null; error: string | null }) {
  return (
    <>
      <p role="status" className="muted">
        {busy ?? ""}
      </p>
      {error && <p role="alert">Something went wrong: {error}</p>}
    </>
  );
}
