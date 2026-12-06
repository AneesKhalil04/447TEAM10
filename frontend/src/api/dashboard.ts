import type { DashboardSummary } from "../types/dashboard";
import { API_URL, getJson } from "./client";

export interface DashboardFilters {
  officeId: number | null;
  start: string | null;
  end: string | null;
}

function filterQuery(filters: DashboardFilters): string {
  const params = new URLSearchParams();
  if (filters.officeId !== null) params.set("office_id", String(filters.officeId));
  if (filters.start) params.set("start", filters.start);
  if (filters.end) params.set("end", filters.end);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function fetchDashboardSummary(filters: DashboardFilters, signal?: AbortSignal): Promise<DashboardSummary> {
  return getJson<DashboardSummary>(`/dashboard/summary${filterQuery(filters)}`, signal);
}

/** Download link for the weekly totals behind the current view, as CSV. */
export function exportUrl(filters: DashboardFilters): string {
  return `${API_URL}/dashboard/export${filterQuery(filters)}`;
}
