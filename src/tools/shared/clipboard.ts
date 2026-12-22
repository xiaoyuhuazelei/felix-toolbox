/** Shared clipboard helper for browser-only tools. */

/** Copy text to the clipboard; falls back to a temporary textarea when the async API is unavailable. */
export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fall through to the legacy path (e.g. non-secure preview contexts).
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Briefly switch a button into a "copied" state. */
export function flashCopied(button: HTMLElement, label: string, duration = 1400): void {
  const original = button.dataset.label ?? button.textContent ?? 'Copy';
  button.dataset.label = original;
  button.textContent = label;
  button.classList.add('is-copied');
  window.setTimeout(() => {
    button.textContent = original;
    button.classList.remove('is-copied');
  }, duration);
}
