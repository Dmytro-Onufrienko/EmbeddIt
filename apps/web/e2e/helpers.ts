import type { Page } from "@playwright/test";

/**
 * Replaces the editor's text. Select-all shortcuts are unreliable in headless Chromium on macOS, so the text is set
 * through Monaco's model (the loader exposes window.monaco); the editor reports it to the page like typing does.
 */
export async function typeCode(page: Page, code: string) {
  await page.evaluate((text) => {
    const { monaco } = window as unknown as { monaco: { editor: { getModels(): { setValue(v: string): void }[] } } };
    monaco.editor.getModels()[0]!.setValue(text);
  }, code);
}

