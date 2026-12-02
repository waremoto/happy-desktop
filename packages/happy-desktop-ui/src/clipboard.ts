/**
 * Puts text on the clipboard. The Clipboard API comes first; when the browser refuses it (a host that denies the
 * clipboard-write permission, such as an embedding app's browser pane, or a page that is not focused), the text goes
 * through a hidden textarea and `document.execCommand("copy")`, which needs only the click that started it.
 * Resolves true when one of the two took the text, false when both refused.
 */
export async function copyText(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Refused: try the older route below.
    }
    return copyWithCommand(text);
}

function copyWithCommand(text: string): boolean {
    if (typeof document === "undefined" || !document.body) return false;
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.setAttribute("aria-hidden", "true");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    const focused = document.activeElement as HTMLElement | null;
    document.body.appendChild(area);
    try {
        area.select();
        return document.execCommand("copy");
    } catch {
        return false;
    } finally {
        area.remove();
        focused?.focus?.({ preventScroll: true });
    }
}
