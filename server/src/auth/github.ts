import { UnauthorizedException } from "@nestjs/common";

export type GitHubUser = { id: number; login: string; name: string | null; avatar_url: string };

export const githubConfigured = () => Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);

export const authorizeUrl = (redirectUri: string, state: string): string => {
  const query = new URLSearchParams({ client_id: process.env.GITHUB_CLIENT_ID!, redirect_uri: redirectUri, state, scope: "read:user" });
  return `https://github.com/login/oauth/authorize?${query}`;
};

/** OAuth code → access token → the GitHub account. */
export const githubUser = async (code: string): Promise<GitHubUser> => {
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code }),
  });
  const token = (await response.json()) as { access_token?: string; error_description?: string };
  if (!token.access_token) throw new UnauthorizedException(token.error_description ?? "GitHub sign-in failed");
  const user = await fetch("https://api.github.com/user", {
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token.access_token}`, "user-agent": "embeddit" },
  });
  if (!user.ok) throw new UnauthorizedException("GitHub sign-in failed");
  return (await user.json()) as GitHubUser;
};
