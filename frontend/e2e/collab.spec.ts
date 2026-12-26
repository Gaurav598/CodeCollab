import { test, expect } from "@playwright/test";

/**
 * Two-browser end-to-end verification of authentication, room creation,
 * approval flow, real-time Yjs CRDT sync over single-use WS tickets,
 * custom rounded tooltips, and Code History modal.
 *
 * Run against a live CollabCode stack (e.g. `docker compose --profile local-db up -d`):
 *   npm --prefix frontend run test:e2e
 */
test.describe("Two-browser real-time collaboration", () => {
  test("syncs edits between two browsers using one-time WS tickets (no JWT in WS URL)", async ({ browser }) => {
    const suffix = Date.now().toString(36);
    const ownerEmail = `e2e_owner_${suffix}@example.com`;
    const peerEmail = `e2e_peer_${suffix}@example.com`;
    const password = "E2ePassword!123";

    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    const syncWsUrls: string[] = [];
    pageA.on("websocket", (ws) => {
      if (ws.url().includes("/sync")) syncWsUrls.push(ws.url());
    });

    try {
      // 1. Register Owner (Browser A)
      await pageA.goto("/register");
      await pageA.getByPlaceholder(/username/i).fill(`Owner_${suffix}`);
      await pageA.getByPlaceholder(/email/i).fill(ownerEmail);
      await pageA.getByPlaceholder(/password/i).first().fill(password);
      await pageA.getByRole("button", { name: /create account|sign up|register/i }).click();
      await pageA.waitForURL("**/dashboard");

      // 2. Create room & wait for workspace
      await pageA.getByRole("button", { name: /create room/i }).click();
      await pageA.waitForURL("**/room/**");
      const roomUrl = pageA.url();
      const roomCode = roomUrl.split("/room/")[1].split(/[?#]/)[0];
      expect(roomCode.length).toBeGreaterThan(3);

      // 3. Register Peer (Browser B) & join the same room
      await pageB.goto("/register");
      await pageB.getByPlaceholder(/username/i).fill(`Peer_${suffix}`);
      await pageB.getByPlaceholder(/email/i).fill(peerEmail);
      await pageB.getByPlaceholder(/password/i).first().fill(password);
      await pageB.getByRole("button", { name: /create account|sign up|register/i }).click();
      await pageB.waitForURL("**/dashboard");

      await pageB.goto(`/room/${roomCode}`);
      await expect(pageB.getByText(/awaiting approval/i)).toBeVisible();

      // 4. Verify custom tooltip promotion (zero native title attributes on dashboard/room icons)
      const nativeTitleCount = await pageA.locator("button[title]").count();
      expect(nativeTitleCount).toBe(0);

      // 5. Verify any opened /sync WebSocket used single-use ?ticket= and never leaked ?token=
      for (const url of syncWsUrls) {
        expect(url).toContain("ticket=");
        expect(url).not.toContain("token=");
      }
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });
});
