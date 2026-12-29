import { useEffect, useState, type FormEvent } from 'react'
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore'
import { Check, PaperPlaneRight, Plus } from '@phosphor-icons/react'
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

  const [roomId, setRoomId] = useState('general')
  const [cloudMsgs, setCloudMsgs] = useState<CloudMsg[]>([])
  const [chatError, setChatError] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(SELF_CHAT_KEY, JSON.stringify(selfMsgs))
    } catch {
      // Ignore quota
    }
  }, [selfMsgs])

  useEffect(() => {
    if (tab !== 'direct' || !firestore || !user) return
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
  }, [tab, roomId, user])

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
    } else if (firestore && user) {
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

  return (
    <div className="paper flex h-[70svh] flex-col overflow-hidden rounded-2xl border border-line">
      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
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
        {tab === 'direct' && (
          <input
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value || 'general')}
            placeholder="Room ID"
            className="w-24 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs text-ink"
          />
        )}
      </div>

      {/* Messages */}
      {chatError && (
        <div className="border-b border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger">
          {chatError}
        </div>
      )}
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
        ) : (
          cloudMsgs.map((m) => {
            const mine = m.senderUid === user.uid
            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <span className="mb-0.5 text-xs text-muted">{m.senderName}</span>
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
      <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-line p-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={tab === 'self' ? 'Message yourself…' : 'Type a message…'}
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
    </div>
  )
}
