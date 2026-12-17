"use client";

import { useRouter } from "next/navigation";
import { signInAsGuest, signOut } from "../lib/api/client";
import type { Me } from "../lib/api/types";
import { useMessages } from "../lib/i18n/client";

/** Who is signed in, with sign-out; or the sign-in methods the server offers. */
export const UserMenu = ({ me }: { me: Me }) => {
  const m = useMessages().auth;
  const router = useRouter();
  const then = (action: () => Promise<unknown>) => () => action().then(() => router.refresh());

  if (me.user)
    return (
      <span className="user-menu">
        <span data-testid="user-name">{me.user.name}</span>
        <button type="button" onClick={then(signOut)}>
          {m.signOut}
        </button>
      </span>
    );
  return (
    <span className="user-menu">
      {me.providers.github && (
        // A full page load: the server redirects to GitHub and back, so this is not a client-side route.
        // eslint-disable-next-line @next/next/no-html-link-for-pages
        <a href="/api/auth/github">{m.withGitHub}</a>
      )}
      {me.providers.guest && (
        <button type="button" onClick={then(signInAsGuest)}>
          {m.asGuest}
        </button>
      )}
    </span>
  );
};
