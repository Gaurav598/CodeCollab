import { config } from "./config.js";

export interface CollaborationAccess {
  allowed: boolean;
  canEdit: boolean;
  role: string;
}

export type CollaborationAccessResult =
  | { status: "allowed"; canEdit: boolean; role: string }
  | { status: "denied" }
  | { status: "error" };

export type TicketRedeemResult =
  | { status: "allowed"; userId: string; canEdit: boolean; role: string; tokenExp: number }
  | { status: "unauthorized" }
  | { status: "denied" }
  | { status: "error" };

export async function redeemWsTicket(
  ticket: string,
  roomId: string,
  fileId: string,
): Promise<TicketRedeemResult> {
  try {
    const response = await fetch(`${config.BACKEND_INTERNAL_URL}/redeem-ws-ticket`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.SERVICE_JWT_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ticket, roomId, fileId }),
      signal: AbortSignal.timeout(5000),
    });

    if (response.status === 401) {
      return { status: "unauthorized" };
    }
    if (response.status === 403 || response.status === 404) {
      return { status: "denied" };
    }
    if (!response.ok) {
      console.warn(`WS ticket redeem transient failure for room ${roomId}, file ${fileId}: HTTP ${response.status}`);
      return { status: "error" };
    }

    const data = await response.json() as {
      allowed?: boolean;
      userId?: string;
      canEdit?: boolean;
      role?: string;
      tokenExp?: number;
    };
    if (data.allowed === true && typeof data.userId === "string" && typeof data.tokenExp === "number") {
      return {
        status: "allowed",
        userId: data.userId,
        canEdit: data.canEdit === true,
        role: data.role || "viewer",
        tokenExp: data.tokenExp,
      };
    }
    return { status: "unauthorized" };
  } catch (error) {
    console.error("Error calling internal redeem-ws-ticket API:", error);
    return { status: "error" };
  }
}

export async function checkCollaborationAccess(
  roomId: string,
  fileId: string,
  userId: string,
): Promise<CollaborationAccessResult> {
  try {
    const url = new URL(`${config.BACKEND_INTERNAL_URL}/validate-collaboration`);
    url.searchParams.set("roomId", roomId);
    url.searchParams.set("fileId", fileId);
    url.searchParams.set("userId", userId);

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${config.SERVICE_JWT_SECRET}`
      },
      signal: AbortSignal.timeout(5000),
    });

    if (response.status === 401 || response.status === 403 || response.status === 404) {
      console.warn(`Collaboration authorization denied for room ${roomId}, file ${fileId}, user ${userId}: ${response.status}`);
      return { status: "denied" };
    }

    if (!response.ok) {
      console.warn(`Collaboration authorization transient failure for room ${roomId}, file ${fileId}, user ${userId}: HTTP ${response.status}`);
      return { status: "error" };
    }

    const data = await response.json() as CollaborationAccess;
    if (data.allowed === true) {
      return { status: "allowed", canEdit: data.canEdit === true, role: data.role };
    }
    return { status: "denied" };
  } catch (error) {
    console.error("Error calling internal collaboration authorization API:", error);
    return { status: "error" };
  }
}
