import type { ProjectDocument } from "@/data/types";
import { apiRequest } from "./client";

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  revision: number;
  artefactCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ProjectDetail extends ProjectSummary {
  document: ProjectDocument;
}

export interface VersionSummary {
  id: string;
  projectId: string;
  label: string;
  note: string | null;
  createdAt: string;
}

export const projectsApi = {
  list: (query?: string, trashed = false) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (trashed) params.set("trashed", "true");
    const suffix = params.toString() ? `?${params}` : "";
    return apiRequest<ProjectSummary[]>(`/api/v1/projects${suffix}`);
  },
  get: (id: string) => apiRequest<ProjectDetail>(`/api/v1/projects/${id}`),
  create: (name: string, document: ProjectDocument) =>
    apiRequest<ProjectDetail>("/api/v1/projects", {
      method: "POST",
      body: JSON.stringify({ name, document }),
    }),
  saveDraft: (id: string, baseRevision: number, document: ProjectDocument) =>
    apiRequest<ProjectDetail>(`/api/v1/projects/${id}/draft`, {
      method: "PUT",
      body: JSON.stringify({ baseRevision, document }),
    }),
  trash: (id: string) => apiRequest<void>(`/api/v1/projects/${id}`, { method: "DELETE" }),
  restore: (id: string) => apiRequest<ProjectDetail>(`/api/v1/projects/${id}/restore`, { method: "POST" }),
  listVersions: (id: string) => apiRequest<VersionSummary[]>(`/api/v1/projects/${id}/versions`),
  createVersion: (id: string, label: string, baseRevision: number, note?: string) =>
    apiRequest<VersionSummary>(`/api/v1/projects/${id}/versions`, {
      method: "POST",
      body: JSON.stringify({ label, baseRevision, note }),
    }),
  restoreVersion: (id: string, versionId: string) =>
    apiRequest<ProjectDetail>(`/api/v1/projects/${id}/versions/${versionId}/restore`, { method: "POST" }),
};
