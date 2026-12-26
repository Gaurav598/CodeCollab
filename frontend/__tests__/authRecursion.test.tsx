import { describe, it, expect } from "vitest";
import { useAuthStore } from "@/store/authStore";
import { setAccessToken, subscribeAccessToken, getAccessToken } from "@/services/authService";

describe("authStore clearAuth re-entrancy guard", () => {
  it("clears auth without stack overflow when a subscriber calls clearAuth on null token", () => {
    const unsubscribe = subscribeAccessToken((token) => {
      if (token === null && useAuthStore.getState().isAuthenticated) {
        useAuthStore.getState().clearAuth();
      }
    });

    try {
      useAuthStore.getState().setAuth(
        {
          id: "u-1",
          username: "Gaurav1122",
          email: "g@example.com",
          avatar_url: "",
          provider: "local",
        },
        "fake-access-token"
      );
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(getAccessToken()).toBe("fake-access-token");

      expect(() => useAuthStore.getState().clearAuth()).not.toThrow();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
      expect(getAccessToken()).toBeNull();

      // Also verify external token clearing (e.g. failed refresh) does not recurse
      useAuthStore.getState().setAuth(
        {
          id: "u-1",
          username: "Gaurav1122",
          email: "g@example.com",
          avatar_url: "",
          provider: "local",
        },
        "fake-access-token-2"
      );
      expect(() => setAccessToken(null)).not.toThrow();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(getAccessToken()).toBeNull();
    } finally {
      unsubscribe();
    }
  });
});
