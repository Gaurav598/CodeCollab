import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, act, cleanup } from "@testing-library/react";
import { GlobalTooltip } from "@/components/ui/GlobalTooltip";

describe("GlobalTooltip", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("promotes native title attributes to data-tooltip and renders a custom rounded tooltip on hover", async () => {
    vi.useFakeTimers();
    const { getByTestId, queryByRole } = render(
      <>
        <button data-testid="copy-btn" title="Copy invite code" />
        <GlobalTooltip />
      </>
    );

    const btn = getByTestId("copy-btn");
    expect(btn.hasAttribute("title")).toBe(false);
    expect(btn.getAttribute("data-tooltip")).toBe("Copy invite code");
    expect(btn.getAttribute("aria-label")).toBe("Copy invite code");

    fireEvent.pointerOver(btn, { pointerType: "mouse" });
    await act(async () => {
      vi.advanceTimersByTime(350);
    });

    const tip = queryByRole("tooltip");
    expect(tip).not.toBeNull();
    expect(tip?.textContent).toBe("Copy invite code");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(queryByRole("tooltip")).toBeNull();
  });
});
