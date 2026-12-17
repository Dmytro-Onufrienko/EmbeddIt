import type { Page } from "@playwright/test";

/**
 * Replaces the text of the file shown in the editor. Select-all shortcuts are unreliable in headless Chromium on macOS, so the text is set
 * through Monaco's model (the loader exposes window.monaco); the editor reports it to the page like typing does.
 */
export const typeCode = async (page: Page, code: string) => {
  await page.evaluate((text) => {
    const { monaco } = window as unknown as { monaco: { editor: { getEditors(): { getModel(): { setValue(v: string): void } }[] } } };
    monaco.editor.getEditors()[0]!.getModel().setValue(text);
  }, code);
};


/** Signs in with a new guest account (the e2e server runs with AUTH_GUEST=true); each test gets its own user. */
export const signInAsGuest = async (page: Page) => {
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await page.getByTestId("user-name").waitFor();
};
