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
