import type { Subtask } from '../../types'

export const MAX_SUBTASKS = 50

/** Copies a parent's checklist to the next recurrence, unticked and uncapped by id. */
export function copySubtasksForNextOccurrence(
  source: Subtask[],
  newItemId: number,
  now: string = new Date().toISOString()
): Array<Omit<Subtask, 'id'>> {
  return [...source]
    .sort((a, b) => a.order - b.order)
    .slice(0, MAX_SUBTASKS)
    .map((subtask) => ({
      itemId: newItemId,
      title: subtask.title,
      done: false,
      order: subtask.order,
      createdAt: now,
      updatedAt: now
    }))
}

export interface SubtaskProgress {
  total: number
  done: number
}

export function subtaskProgress(subtasks: Subtask[]): SubtaskProgress {
  return {
    total: subtasks.length,
    done: subtasks.filter((subtask) => subtask.done).length
  }
}
