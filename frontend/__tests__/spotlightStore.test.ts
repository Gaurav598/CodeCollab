import { describe, it, expect, beforeEach } from "vitest";
import { useSpotlightStore } from "@/store/spotlightStore";

describe("useSpotlightStore", () => {
  beforeEach(() => {
    useSpotlightStore.getState().reset();
  });

  it("clears following state when user starts presenting", () => {
    const store = useSpotlightStore.getState();
    store.setPresenter({
      presenterId: "u2",
      presenterName: "Alex",
      fileId: "f1",
      filePath: "main.cpp",
      language: "cpp",
      lineNumber: 12,
      column: 1,
    });
    store.setFollowingUserId("u2");
    expect(useSpotlightStore.getState().followingUserId).toBe("u2");

    useSpotlightStore.getState().setPresenting(true);
    expect(useSpotlightStore.getState().isPresenting).toBe(true);
    expect(useSpotlightStore.getState().followingUserId).toBeNull();
  });

  it("clears followingUserId when presenter stops spotlighting", () => {
    const store = useSpotlightStore.getState();
    store.setPresenter({
      presenterId: "u2",
      presenterName: "Alex",
      lineNumber: 5,
      column: 1,
    });
    store.setFollowingUserId("u2");

    useSpotlightStore.getState().setPresenter(null);
    expect(useSpotlightStore.getState().presenter).toBeNull();
    expect(useSpotlightStore.getState().followingUserId).toBeNull();
  });
});
