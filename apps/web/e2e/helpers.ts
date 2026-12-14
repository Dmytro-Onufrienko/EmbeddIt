import type { Page } from "@playwright/test";

/**
 * Replaces the text of the file shown in the editor. Select-all shortcuts are unreliable in headless Chromium on macOS, so the text is set
 * through Monaco's model (the loader exposes window.monaco); the editor reports it to the page like typing does.
 */
export async function typeCode(page: Page, code: string) {
  await page.evaluate((text) => {
    const { monaco } = window as unknown as { monaco: { editor: { getEditors(): { getModel(): { setValue(v: string): void } }[] } } };
    monaco.editor.getEditors()[0]!.getModel().setValue(text);
  }, code);
}

