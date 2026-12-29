import { useEffect, useState, type FormEvent } from 'react'
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore'
import { ArrowLeft, Check, PaperPlaneRight, Plus, UserPlus, X } from '@phosphor-icons/react'
import { useAuth } from '../../hooks/useAuth'
import { firestore } from '../../lib/firebase'
import { playUiSound } from '../../lib/uiSound'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'

interface LocalMsg {
  id: string
  text: string
  time: string
  addedAsTask?: boolean
}

interface CloudMsg {
  id: string
  text: string
  senderUid: string
  senderName: string
}

interface UserProfile {
  uid: string
  displayName: string
  email: string
}

interface ChatRequest {
  id: string
  fromUid: string
  fromName: string
  toUid: string
  status: 'pending' | 'accepted' | 'declined'
}

const SELF_CHAT_KEY = 'tarteeb.selfChat'

export function ChatView() {
  const { user } = useAuth()
  const [tab, setTab] = useState<'self' | 'direct'>('self')
  const [input, setInput] = useState('')
  const [selfMsgs, setSelfMsgs] = useState<LocalMsg[]>(() => {
    try {
      const raw = localStorage.getItem(SELF_CHAT_KEY)
      return raw ? (JSON.parse(raw) as LocalMsg[]) : []
    } catch {
      return []
    }
  })

  const [profiles, setProfiles] = useState<UserProfile[]>([])
  const [requests, setRequests] = useState<ChatRequest[]>([])
  const [activePeer, setActivePeer] = useState<UserProfile | null>(null)
  const [cloudMsgs, setCloudMsgs] = useState<CloudMsg[]>([])
  const [chatError, setChatError] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(SELF_CHAT_KEY, JSON.stringify(selfMsgs))
    } catch {
      // Ignore quota
    }
  }, [selfMsgs])

  // Load directory + chat requests when in Direct Chat
  useEffect(() => {
    if (tab !== 'direct' || !firestore || !user) return
    const unsubProfiles = onSnapshot(
      collection(firestore, 'profiles'),
      (snap) => {
        setChatError(null)
        setProfiles(
          snap.docs
            .map((d) => d.data() as UserProfile)
            .filter((p) => p.uid !== user.uid)
        )
      },
      (err) => setChatError(err.message)
    )
    const unsubReqs = onSnapshot(
      collection(firestore, 'chatRequests'),
      (snap) => {
        setRequests(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatRequest, 'id'>) }))
            .filter((r) => r.fromUid === user.uid || r.toUid === user.uid)
        )
      },
      () => undefined
    )
    return () => {
      unsubProfiles()
      unsubReqs()
    }
  }, [tab, user])

  // Load 1-to-1 private messages with activePeer
  useEffect(() => {
    if (tab !== 'direct' || !firestore || !user || !activePeer) return
    const roomId = [user.uid, activePeer.uid].sort().join('_')
    const q = query(collection(firestore, 'chats', roomId, 'messages'), orderBy('createdAt', 'asc'))
    const unsub = onSnapshot(
      q,
      (snap) => {
        setChatError(null)
        setCloudMsgs(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CloudMsg, 'id'>)
          }))
        )
      },
      (err) => setChatError(err.message)
    )
    return () => unsub()
  }, [tab, user, activePeer])

  const sendRequest = async (peer: UserProfile) => {
    if (!firestore || !user) return
    const reqId = [user.uid, peer.uid].sort().join('_')
    await setDoc(doc(firestore, 'chatRequests', reqId), {
      fromUid: user.uid,
      fromName: user.displayName || user.email?.split('@')[0] || 'User',
      toUid: peer.uid,
      status: 'pending'
    })
  }

  const respondRequest = async (reqId: string, status: 'accepted' | 'declined') => {
    if (!firestore) return
    await updateDoc(doc(firestore, 'chatRequests', reqId), { status })
  }

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    setInput('')
    playUiSound({ size: text.length < 12 ? 'small' : 'large', side: 'right' })

    if (tab === 'self') {
      setSelfMsgs((prev) => [
        ...prev,
        { id: String(Date.now()), text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ])
    } else if (firestore && user && activePeer) {
      const roomId = [user.uid, activePeer.uid].sort().join('_')
      try {
        await addDoc(collection(firestore, 'chats', roomId, 'messages'), {
          text,
          senderUid: user.uid,
          senderName: user.displayName || user.email?.split('@')[0] || 'User',
          createdAt: serverTimestamp()
        })
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Could not send message.')
      }
    }
  }

  const makeTask = async (msg: LocalMsg) => {
    await db.items.add({
      title: msg.text,
      kind: 'task',
      scheduledFor: todayKey(),
      done: false,
      createdAt: new Date().toISOString()
    } as never)
    setSelfMsgs((prev) => prev.map((m) => (m.id === msg.id ? { ...m, addedAsTask: true } : m)))
  }

  const incomingPending = requests.filter((r) => user && r.toUid === user.uid && r.status === 'pending')

  return (
    <div className="paper flex h-[calc(100svh-11rem)] flex-col overflow-hidden rounded-2xl border border-line">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        {tab === 'direct' && activePeer ? (
          <button
            type="button"
            onClick={() => setActivePeer(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink"
          >
            <ArrowLeft size={16} />
            {activePeer.displayName}
          </button>
        ) : (
          <div className="inline-flex rounded-full border border-line bg-surface-2 p-0.5">
            {(['self', 'direct'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTab(m)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  tab === m ? 'bg-accent text-on-accent' : 'text-muted'
                }`}
              >
                {m === 'self' ? 'Note to Self' : 'Direct Chat'}
              </button>
            ))}
          </div>
        )}
      </div>

      {chatError && (
        <div className="border-b border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger">
          {chatError}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {tab === 'self' ? (
          selfMsgs.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted">
              Send yourself a quick note, idea, or reminder.
            </p>
          ) : (
            selfMsgs.map((m) => (
              <div key={m.id} className="ml-auto flex max-w-[85%] flex-col items-end gap-1">
                <div className="rounded-2xl rounded-br-sm bg-accent px-3.5 py-2 text-xs font-medium text-on-accent">
                  {m.text}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span>{m.time}</span>
                  <button
                    type="button"
                    disabled={m.addedAsTask}
                    onClick={() => void makeTask(m)}
                    className="inline-flex items-center gap-0.5 font-semibold text-accent-text disabled:opacity-60"
                  >
                    {m.addedAsTask ? <Check size={12} weight="bold" /> : <Plus size={12} weight="bold" />}
                    {m.addedAsTask ? 'Task added' : 'Make Task'}
                  </button>
                </div>
              </div>
            ))
          )
        ) : !user ? (
          <p className="py-10 text-center text-xs text-muted">Sign in to use Direct Chat.</p>
        ) : !activePeer ? (
          <div className="space-y-4">
            {incomingPending.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Chat Requests</p>
                {incomingPending.map((req) => (
                  <div key={req.id} className="flex items-center justify-between rounded-xl border border-line bg-surface-2 px-3 py-2">
                    <span className="text-xs font-semibold text-ink">{req.fromName} wants to chat</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void respondRequest(req.id, 'accepted')}
                        className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-on-accent"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondRequest(req.id, 'declined')}
                        aria-label="Decline"
                        className="grid h-7 w-7 place-items-center rounded-full border border-line text-muted"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">People</p>
              {profiles.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">No other signed-in users yet.</p>
              ) : (
                profiles.map((p) => {
                  const req = requests.find((r) => r.fromUid === p.uid || r.toUid === p.uid)
                  const accepted = req?.status === 'accepted'
                  const pending = req?.status === 'pending'
                  return (
                    <div key={p.uid} className="flex items-center justify-between rounded-xl border border-line bg-surface-2 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{p.displayName}</p>
                        <p className="truncate text-xs text-muted">{p.email}</p>
                      </div>
                      {accepted ? (
                        <button
                          type="button"
                          onClick={() => setActivePeer(p)}
                          className="rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-on-accent"
                        >
                          Chat
                        </button>
                      ) : pending ? (
                        <span className="rounded-full border border-line px-3 py-1 text-xs text-muted">
                          Requested
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void sendRequest(p)}
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
                        >
                          <UserPlus size={13} />
                          Request
                        </button>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        ) : (
          cloudMsgs.map((m) => {
            const mine = m.senderUid === user.uid
            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs font-medium ${
                    mine ? 'rounded-br-sm bg-accent text-on-accent' : 'rounded-bl-sm bg-surface-2 text-ink'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Input */}
      {(tab === 'self' || activePeer) && (
        <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-line p-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={tab === 'self' ? 'Message yourself…' : `Message ${activePeer?.displayName}…`}
            className="min-h-[40px] flex-1 rounded-full border border-line bg-surface-2 px-4 text-xs text-ink outline-none focus:border-accent"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-on-accent"
          >
            <PaperPlaneRight size={16} weight="fill" />
          </button>
        </form>
      )}
    </div>
  )
}
