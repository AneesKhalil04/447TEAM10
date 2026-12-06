import type { Role } from "../types/auth";
import { getJson, sendJson } from "./client";

export interface ResetResult {
  deleted_uploads: number;
  deleted_rows: number;
  loaded_rows: number;
}

export async function fetchTestToolsEnabled(signal?: AbortSignal): Promise<boolean> {
  return (await getJson<{ enabled: boolean }>("/testing", signal)).enabled;
}

/** Delete every upload, then reload the sample year if asked. Only works when the API has test tools on. */
export function resetData(loadSample: boolean): Promise<ResetResult> {
  return sendJson<ResetResult>("POST", "/testing/reset", { load_sample: loadSample });
}

export interface DemoAccount {
  username: string;
  password: string;
  role: Role;
  office: string | null;
  description: string;
}

/** One-click demo sign-ins for the sign-in page. Empty unless the API has test tools on. */
export function fetchDemoAccounts(signal?: AbortSignal): Promise<DemoAccount[]> {
  return getJson<DemoAccount[]>("/testing/demo-accounts", signal);
}
