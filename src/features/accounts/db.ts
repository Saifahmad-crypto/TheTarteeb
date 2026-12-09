import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import type { Account, AccountStatus } from '../../types'
import { sortAccounts } from './accounts'

export interface AccountInput {
  tool: string
  label: string
  identifier: string
  plan: string
  status: AccountStatus
  resetAt: string | null
  lastUsedAt: string | null
  notes: string
  hideEmail: boolean
}

export async function addAccount(input: AccountInput): Promise<number> {
  const now = new Date().toISOString()
  return db.accounts.add({ ...input, createdAt: now, updatedAt: now } as unknown as Account)
}

export async function updateAccount(id: number, input: Partial<AccountInput>): Promise<void> {
  await db.accounts.update(id, { ...input, updatedAt: new Date().toISOString() })
}

export async function deleteAccount(id: number): Promise<void> {
  await db.accounts.delete(id)
}

export function useAccounts(): Account[] | undefined {
  const rows = useLiveQuery(() => db.accounts.toArray(), [])
  return useMemo(() => (rows === undefined ? undefined : sortAccounts(rows)), [rows])
}
