import type { PrepWorkspace } from './types';

/** Accept saved plan records with enough data to open the workspace. */
export function isSavedWorkspace(value: unknown): value is PrepWorkspace {
  if (!value || typeof value !== 'object') return false;
  const workspace = value as Partial<PrepWorkspace>;
  return typeof workspace.id === 'string' && typeof workspace.updatedAt === 'string'
    && typeof workspace.profile?.company === 'string' && typeof workspace.profile.role === 'string'
    && Boolean(workspace.research) && Array.isArray(workspace.data?.questions);
}

/** Merge by plan ID, retaining newer unsynced browser edits and ordering plans by recent activity. */
export function mergeWorkspaces(local: PrepWorkspace[], cloud: PrepWorkspace[]) {
  const plans = new Map(cloud.map(workspace => [workspace.id, workspace]));
  for (const workspace of local) {
    const saved = plans.get(workspace.id);
    if (!saved || workspace.updatedAt > saved.updatedAt) plans.set(workspace.id, workspace);
  }
  return [...plans.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Open the remembered plan when available and recover the latest one on a fresh browser. */
export function selectWorkspace(workspaces: PrepWorkspace[], activeId: string) {
  return workspaces.find(workspace => workspace.id === activeId) ?? workspaces[0] ?? null;
}
