import { afterEach, expect, it, vi } from "vitest";
import { copyText } from "./clipboard";

afterEach(() => {
    vi.restoreAllMocks();
});

it("uses the Clipboard API when the browser allows it", async () => {
    const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    const command = vi.spyOn(document, "execCommand");

    expect(await copyText("hello")).toBe(true);
    expect(write).toHaveBeenCalledWith("hello");
    expect(command).not.toHaveBeenCalled();
});

it("falls back to the copy command when the Clipboard API is refused", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
        new DOMException("Write permission denied.", "NotAllowedError"),
    );
    let copied: string | undefined;
    const command = vi.spyOn(document, "execCommand").mockImplementation((name) => {
        copied = (document.activeElement as HTMLTextAreaElement | null)?.value;
        return name === "copy";
    });

    expect(await copyText("final message")).toBe(true);
    expect(command).toHaveBeenCalledWith("copy");
    expect(copied).toBe("final message");
    expect(document.querySelectorAll("textarea").length).toBe(0);
});

it("reports failure when both routes are refused", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    vi.spyOn(document, "execCommand").mockReturnValue(false);

    expect(await copyText("x")).toBe(false);
});

it("puts focus back where it was", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    vi.spyOn(document, "execCommand").mockReturnValue(true);
    const button = document.createElement("button");
    document.body.appendChild(button);
    button.focus();

    await copyText("x");
    expect(document.activeElement).toBe(button);
    button.remove();
});
