const DRAFT_PREFIX = 'hc_workout_draft_v1_';
const PENDING_SYNC_KEY = 'hc_pending_workout_sync_v1';

export interface StoredWorkoutDraft<T = unknown> {
  workoutId: string;
  blocks: T;
  updatedAt: string;
}

export interface PendingWorkoutSync {
  workoutId: string;
  athleteId: string;
  results: unknown;
  rpe: number | null;
  queuedAt: string;
}

function isBrowser(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

export function saveWorkoutDraft<T>(workoutId: string, blocks: T): void {
  if (!isBrowser()) return;
  try {
    const payload: StoredWorkoutDraft<T> = {
      workoutId,
      blocks,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      `${DRAFT_PREFIX}${workoutId}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignorar se o storage estiver cheio ou bloqueado em modo privado
  }
}

export function loadWorkoutDraft<T>(
  workoutId: string
): StoredWorkoutDraft<T> | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${workoutId}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredWorkoutDraft<T>;
  } catch {
    return null;
  }
}

export function clearWorkoutDraft(workoutId: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${workoutId}`);
  } catch {
    // noop
  }
}

export function queuePendingWorkoutSync(item: PendingWorkoutSync): void {
  if (!isBrowser()) return;
  try {
    const current = getPendingWorkoutSyncs().filter(
      (x) => x.workoutId !== item.workoutId
    );
    current.push(item);
    window.localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(current));
  } catch {
    // noop
  }
}

export function getPendingWorkoutSyncs(): PendingWorkoutSync[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingWorkoutSync[]) : [];
  } catch {
    return [];
  }
}

export function removePendingWorkoutSync(workoutId: string): void {
  if (!isBrowser()) return;
  try {
    const next = getPendingWorkoutSyncs().filter(
      (x) => x.workoutId !== workoutId
    );
    window.localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(next));
  } catch {
    // noop
  }
}
