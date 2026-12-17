"use client";

import { useMessages } from "../lib/i18n/client";

/** What the runtime is doing, or why it failed. Announced to screen readers. */
export const RunStatus = ({ busy, error }: { busy: string | null; error: string | null }) => {
  const m = useMessages();
  return (
    <>
      <p role="status" className="muted">
        {busy ?? ""}
      </p>
      {error && <p role="alert">{m.runtime.failed(error)}</p>}
    </>
  );
};
