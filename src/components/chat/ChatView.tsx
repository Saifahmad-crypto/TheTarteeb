import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore'
import {
  ArrowBendUpLeft,
  ArrowDown,
  ArrowLeft,
  Bell,
  Camera,
  ChartBar,
  Check,
  Copy,
  DotsThreeVertical,
  DownloadSimple,
  MagnifyingGlass,
  PaperPlaneRight,
  PencilSimple,
  Plus,
  PushPin,
  Smiley,
  Trash,
  UserPlus,
  X
} from '@phosphor-icons/react'
import { useAuth } from '../../hooks/useAuth'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { firestore } from '../../lib/firebase'
import { playUiSound } from '../../lib/uiSound'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'
import { compressImageFile } from '../../lib/taskPhotos'
import { PhotoLightbox } from '../ui/PhotoLightbox'
import { HoldToConfirmButton } from '../ui/HoldToConfirmButton'

interface LocalMsg {
  id: string
  text: string
  photo?: string
  replyTo?: string
  reaction?: string
  time: string
  addedAsTask?: boolean
}

interface CloudMsg {
  id: string
  text: string
  photo?: string
  replyTo?: string
  reaction?: string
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
const DRAFT_KEY = 'tarteeb.chatDraft'
const REACTIONS = ['❤️', '👍', '😂'] as const

function renderFormattedText(text: string) {
  const parts = text.split(/(https?:\/\/[^\s]+|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a key={i} href={part} target="_blank" rel="noreferrer" className="underline">
          {part}
        </a>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-xs">
          {part.slice(1, -1)}
        </code>
      )
    }
    return <span key={i}>{part}</span>
  })
}

export function ChatView() {
  const { user } = useAuth()
  const [tab, setTab] = useState<'self' | 'direct'>('self')
  const [input, setInput] = useState(() => {
    try {
      return localStorage.getItem(DRAFT_KEY) || ''
    } catch {
      return ''
    }
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [pinnedText, setPinnedText] = useState<string | null>(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [dmMenuOpen, setDmMenuOpen] = useState(false)
  const [dmWallpaper, setDmWallpaper] = useState<string | null>(null)
  const [lastDeleted, setLastDeleted] = useState<(typeof selfMsgs)[number] | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const online = useOnlineStatus()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [activeMsgId, setActiveMsgId] = useState<string | null>(null)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const [showScrollDown, setShowScrollDown] = useState(false)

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
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, input)
    } catch {
      // Ignore quota
    }
  }, [input])

  useEffect(() => {
    try {
      localStorage.setItem(SELF_CHAT_KEY, JSON.stringify(selfMsgs))
    } catch {
      // Ignore quota
    }
  }, [selfMsgs])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [selfMsgs.length, cloudMsgs.length, tab, activePeer])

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

  useEffect(() => {
    if (tab !== 'direct' || !firestore || !user || !activePeer) return
    const roomId = [user.uid, activePeer.uid].sort().join('_')
    const q = query(collection(firestore, 'chats', roomId, 'messages'), orderBy('createdAt', 'asc'))
    const unsub = onSnapshot(
      q,
      (snap) => {
        setChatError(null)
        const nextMsgs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CloudMsg, 'id'>)
        }))
        setCloudMsgs((prev) => {
          if (
            prev.length > 0 &&
            nextMsgs.length > prev.length &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            const latest = nextMsgs[nextMsgs.length - 1]
            if (latest && latest.senderUid !== user.uid) {
              new Notification(latest.senderName || 'New message', { body: latest.text || 'Sent a photo' })
            }
          }
          return nextMsgs
        })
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

  const sendMessage = async (e?: FormEvent, photoDataUrl?: string) => {
    e?.preventDefault()
    const text = input.trim()
    if (!text && !photoDataUrl) return
    setInput('')
    inputRef.current?.focus()
    const currentReply = replyTo
    setReplyTo(null)
    playUiSound({ size: photoDataUrl ? 'large' : text.length < 12 ? 'small' : 'large', side: 'right' })

    if (tab === 'self') {
      if (editingId) {
        setSelfMsgs((prev) => prev.map((m) => (m.id === editingId ? { ...m, text } : m)))
        setEditingId(null)
        return
      }
      setSelfMsgs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          text,
          photo: photoDataUrl,
          replyTo: currentReply ?? undefined,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ])
    } else if (firestore && user && activePeer) {
      const roomId = [user.uid, activePeer.uid].sort().join('_')
      try {
        await addDoc(collection(firestore, 'chats', roomId, 'messages'), {
          text,
          ...(photoDataUrl ? { photo: photoDataUrl } : {}),
          ...(currentReply ? { replyTo: currentReply } : {}),
          senderUid: user.uid,
          senderName: user.displayName || user.email?.split('@')[0] || 'User',
          createdAt: serverTimestamp()
        })
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Could not send message.')
      }
    }
  }

  const handlePhotoPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const compressed = await compressImageFile(file, 900)
      await sendMessage(undefined, compressed)
    } catch {
      // Ignore invalid image
    }
  }

  const makeTask = async (msg: LocalMsg) => {
    if (!msg.text) return
    await db.items.add({
      title: msg.text,
      kind: 'task',
      scheduledFor: todayKey(),
      done: false,
      createdAt: new Date().toISOString()
    } as never)
    setSelfMsgs((prev) => prev.map((m) => (m.id === msg.id ? { ...m, addedAsTask: true } : m)))
  }

  useEffect(() => {
    if (!activePeer) {
      setDmWallpaper(null)
      return
    }
    try {
      setDmWallpaper(localStorage.getItem(`tarteeb.dmWallpaper.${activePeer.uid}`))
    } catch {
      setDmWallpaper(null)
    }
  }, [activePeer])

  const deleteSelfMsg = (id: string) => {
    const target = selfMsgs.find((m) => m.id === id)
    setSelfMsgs((prev) => prev.filter((m) => m.id !== id))
    if (target) {
      setLastDeleted(target)
      window.setTimeout(() => {
        setLastDeleted((cur) => (cur?.id === id ? null : cur))
      }, 3000)
    }
  }

  const deleteCloudMsg = async (id: string) => {
    if (!firestore || !user || !activePeer) return
    const roomId = [user.uid, activePeer.uid].sort().join('_')
    await deleteDoc(doc(firestore, 'chats', roomId, 'messages', id))
  }

  const reactSelfMsg = (id: string, emoji: string) => {
    setSelfMsgs((prev) => prev.map((m) => (m.id === id ? { ...m, reaction: m.reaction === emoji ? undefined : emoji } : m)))
  }

  const reactCloudMsg = async (id: string, emoji: string) => {
    if (!firestore || !user || !activePeer) return
    const roomId = [user.uid, activePeer.uid].sort().join('_')
    await updateDoc(doc(firestore, 'chats', roomId, 'messages', id), { reaction: emoji })
  }

  const exportSelfChat = () => {
    const content = selfMsgs.map((m) => `[${m.time}] ${m.text || '(photo)'}`).join('\n')
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'tarteeb-chat.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  const incomingPending = requests.filter((r) => user && r.toUid === user.uid && r.status === 'pending')
  const qLower = searchQuery.trim().toLowerCase()
  const filteredSelf = qLower ? selfMsgs.filter((m) => m.text.toLowerCase().includes(qLower)) : selfMsgs
  const filteredCloud = qLower ? cloudMsgs.filter((m) => m.text.toLowerCase().includes(qLower)) : cloudMsgs

  return (
    <div className="paper flex h-[calc(100svh-13rem)] flex-col overflow-hidden rounded-2xl border border-line sm:h-[calc(100svh-11rem)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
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

        <div className="flex items-center gap-1">
          {typeof Notification !== 'undefined' && Notification.permission !== 'granted' && (
            <button
              type="button"
              onClick={() => void Notification.requestPermission()}
              aria-label="Enable notifications"
              title="Enable notifications"
              className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
            >
              <Bell size={16} />
            </button>
          )}
          {tab === 'self' && selfMsgs.length > 0 && (
            <HoldToConfirmButton
              label="Clear"
              holdingLabel="Clearing…"
              onConfirm={() => setSelfMsgs([])}
              className="px-2.5 py-1 text-xs"
            />
          )}
          {typeof Notification !== 'undefined' && Notification.permission !== 'granted' && (
            <button
              type="button"
              onClick={() => void Notification.requestPermission()}
              aria-label="Enable notifications"
              title="Enable notifications"
              className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
            >
              <Bell size={16} />
            </button>
          )}
          {tab === 'self' && selfMsgs.length > 0 && (
            <button
              type="button"
              onClick={exportSelfChat}
              aria-label="Export chat"
              title="Export chat (.txt)"
              className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
            >
              <DownloadSimple size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v)
              setSearchQuery('')
            }}
            aria-label="Search messages"
            className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <MagnifyingGlass size={16} />
          </button>
          {tab === 'direct' && activePeer && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setDmMenuOpen((v) => !v)}
                aria-label="Chat options"
                className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
              >
                <DotsThreeVertical size={18} weight="bold" />
              </button>
              {dmMenuOpen && (
                <div className="absolute right-0 top-10 z-20 w-44 rounded-xl border border-line bg-surface p-1.5 shadow-lg">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink hover:bg-surface-2">
                    Change wallpaper
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0]
                        setDmMenuOpen(false)
                        if (!f) return
                        try {
                          const url = await compressImageFile(f, 1080)
                          setDmWallpaper(url)
                          localStorage.setItem(`tarteeb.dmWallpaper.${activePeer.uid}`, url)
                        } catch {
                          // Ignore
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                  {dmWallpaper && (
                    <button
                      type="button"
                      onClick={() => {
                        setDmWallpaper(null)
                        setDmMenuOpen(false)
                        try {
                          localStorage.removeItem(`tarteeb.dmWallpaper.${activePeer.uid}`)
                        } catch {
                          // Ignore
                        }
                      }}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-danger hover:bg-surface-2"
                    >
                      Remove wallpaper
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!online && tab === 'direct' && (
        <div className="border-b border-line bg-amber-500/10 px-4 py-1.5 text-center text-xs font-medium text-amber-600 dark:text-amber-400">
          You&apos;re offline — Direct Chat needs internet
        </div>
      )}
      {lastDeleted && (
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-4 py-1.5 text-xs text-ink">
          <span>Message deleted</span>
          <button
            type="button"
            onClick={() => {
              setSelfMsgs((prev) => [...prev, lastDeleted])
              setLastDeleted(null)
            }}
            className="font-semibold text-accent-text hover:underline"
          >
            Undo
          </button>
        </div>
      )}
      {pinnedText && (
        <div className="flex items-center justify-between border-b border-line bg-accent-soft/60 px-4 py-1.5 text-xs text-ink">
          <span className="truncate font-medium">📌 {pinnedText}</span>
          <button type="button" onClick={() => setPinnedText(null)} aria-label="Unpin">
            <X size={13} />
          </button>
        </div>
      )}

      {searchOpen && (
        <div className="border-b border-line bg-surface-2/60 px-4 py-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages…"
            className="min-h-[34px] w-full rounded-full border border-line bg-surface px-3 text-xs text-ink outline-none"
          />
        </div>
      )}

      {chatError && (
        <div className="border-b border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger">
          {chatError}
        </div>
      )}

      {/* Body */}
      <div
        className="relative flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
        onScroll={(e) => {
          const el = e.currentTarget
          setShowScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 80)
        }}
        style={
          tab === 'direct' && activePeer && dmWallpaper
            ? { backgroundImage: `url(${dmWallpaper})`, backgroundSize: 'cover', backgroundPosition: 'center' }
            : undefined
        }
      >
        {(tab === 'self' ? filteredSelf.length > 0 : Boolean(activePeer && filteredCloud.length > 0)) && (
          <div className="flex justify-center">
            <span className="rounded-full bg-surface-2 px-3 py-0.5 text-xs font-medium text-muted">Today</span>
          </div>
        )}
        {tab === 'self' ? (
          filteredSelf.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted">
              Send yourself a quick note, photo, or reminder.
            </p>
          ) : (
            filteredSelf.map((m) => (
              <div key={m.id} className="ml-auto flex max-w-[85%] flex-col items-end gap-1">
                <div
                  onClick={() => setActiveMsgId((cur) => (cur === m.id ? null : m.id))}
                  className="cursor-pointer rounded-2xl rounded-br-sm bg-accent px-3.5 py-2 text-xs font-medium text-on-accent"
                >
                  {m.replyTo && (
                    <p className="mb-1 border-l-2 border-on-accent/50 pl-2 text-xs opacity-80">{m.replyTo}</p>
                  )}
                  {m.photo && (
                    <img
                      src={m.photo}
                      alt="Attachment"
                      onClick={() => setLightboxSrc(m.photo!)}
                      className="mb-1.5 max-h-40 cursor-pointer rounded-xl object-cover"
                    />
                  )}
                  {m.text && (
                    <p>
                      {m.text.length > 240 && !expandedIds[m.id]
                        ? `${m.text.slice(0, 240)}…`
                        : renderFormattedText(m.text)}
                      {m.text.length > 240 && (
                        <button
                          type="button"
                          onClick={() => setExpandedIds((prev) => ({ ...prev, [m.id]: !prev[m.id] }))}
                          className="ml-1.5 underline opacity-90"
                        >
                          {expandedIds[m.id] ? 'Show less' : 'Read more'}
                        </button>
                      )}
                    </p>
                  )}
                  {m.reaction && <span className="mt-1 inline-block text-xs">{m.reaction}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{m.time}</span>
                  {activeMsgId === m.id && (
                    <>
                      {REACTIONS.map((em) => (
                        <button key={em} type="button" onClick={() => reactSelfMsg(m.id, em)} className="hover:scale-110">
                          {em}
                        </button>
                      ))}
                    </>
                  )}
                  {m.text && (
                    <button
                      type="button"
                      onClick={() => setReplyTo(m.text)}
                      aria-label="Reply"
                      className="hover:text-ink"
                    >
                      <ArrowBendUpLeft size={12} />
                    </button>
                  )}
                  {m.text && (
                    <button
                      type="button"
                      onClick={() => setPinnedText(m.text)}
                      aria-label="Pin"
                      className="hover:text-ink"
                    >
                      <PushPin size={12} />
                    </button>
                  )}
                  {m.text && (
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(m.text)}
                      aria-label="Copy"
                      className="hover:text-ink"
                    >
                      <Copy size={12} />
                    </button>
                  )}
                  {m.text && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(m.id)
                        setInput(m.text)
                      }}
                      aria-label="Edit"
                      className="hover:text-ink"
                    >
                      <PencilSimple size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteSelfMsg(m.id)}
                    aria-label="Delete"
                    className="hover:text-danger"
                  >
                    <Trash size={12} />
                  </button>
                  {m.text && (
                    <button
                      type="button"
                      disabled={m.addedAsTask}
                      onClick={() => void makeTask(m)}
                      className="inline-flex items-center gap-0.5 font-semibold text-accent-text disabled:opacity-60"
                    >
                      {m.addedAsTask ? <Check size={12} weight="bold" /> : <Plus size={12} weight="bold" />}
                      {m.addedAsTask ? 'Task added' : 'Make Task'}
                    </button>
                  )}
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
                        <p className="truncate text-sm font-semibold text-ink">{p.displayName}</p>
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
          filteredCloud.map((m) => {
            const mine = m.senderUid === user.uid
            return (
              <div key={m.id} className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
                <div
                  onClick={() => setActiveMsgId((cur) => (cur === m.id ? null : m.id))}
                  className={`cursor-pointer max-w-[80%] rounded-2xl px-3.5 py-2 text-xs font-medium ${
                    mine ? 'rounded-br-sm bg-accent text-on-accent' : 'rounded-bl-sm bg-surface-2 text-ink'
                  }`}
                >
                  {m.replyTo && (
                    <p className="mb-1 border-l-2 border-current/40 pl-2 text-xs opacity-80">{m.replyTo}</p>
                  )}
                  {m.photo && (
                    <img
                      src={m.photo}
                      alt="Attachment"
                      onClick={() => setLightboxSrc(m.photo!)}
                      className="mb-1.5 max-h-40 cursor-pointer rounded-xl object-cover"
                    />
                  )}
                  {m.text && <p>{renderFormattedText(m.text)}</p>}
                  {m.reaction && <span className="mt-1 inline-block text-xs">{m.reaction}</span>}
                </div>
                {activeMsgId === m.id && (
                  <div className="flex items-center gap-2 text-xs text-muted">
                    {REACTIONS.map((em) => (
                      <button key={em} type="button" onClick={() => { void reactCloudMsg(m.id, em); setActiveMsgId(null) }} className="hover:scale-110">
                        {em}
                      </button>
                    ))}
                    {m.text && (
                      <button type="button" onClick={() => { setReplyTo(m.text); setActiveMsgId(null) }} aria-label="Reply" className="hover:text-ink">
                        <ArrowBendUpLeft size={12} />
                      </button>
                    )}
                    {mine && (
                      <button type="button" onClick={() => { void deleteCloudMsg(m.id); setActiveMsgId(null) }} aria-label="Delete" className="hover:text-danger">
                        <Trash size={12} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
        {showScrollDown && (tab === 'self' || activePeer) && (
          <button
            type="button"
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })}
            aria-label="Scroll to bottom"
            className="sticky bottom-2 left-full grid h-8 w-8 place-items-center rounded-full border border-line bg-surface text-muted shadow-sm hover:text-ink"
          >
            <ArrowDown size={14} />
          </button>
        )}
      </div>

      {emojiOpen && (
        <div className="flex items-center gap-2 border-t border-line bg-surface-2 px-4 py-1.5">
          {['😊', '🔥', '✅', '💡', '🎯', '❤️', '👍'].map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setInput((v) => `${v}${em}`)}
              className="text-base transition-transform hover:scale-125"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Reply preview */}
      {replyTo && (
        <div className="flex items-center justify-between border-t border-line bg-surface-2 px-4 py-1.5 text-xs text-muted">
          <span className="truncate">Replying to: {replyTo}</span>
          <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Input */}
      {(tab === 'self' || activePeer) && (
        <form onSubmit={(e) => void sendMessage(e)} className="flex items-center gap-2 border-t border-line p-3">
          <button
            type="button"
            onClick={() => setEmojiOpen((v) => !v)}
            aria-label="Emoji picker"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-muted hover:text-ink"
          >
            <Smiley size={18} />
          </button>
          <label
            aria-label="Attach photo"
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface-2 text-muted hover:text-ink"
          >
            <Camera size={18} />
            <input type="file" accept="image/*" onChange={handlePhotoPick} className="hidden" />
          </label>
          <button
            type="button"
            onClick={async () => {
              const today = todayKey()
              const [items, sessions] = await Promise.all([db.items.toArray(), db.sessions.toArray()])
              const doneCount = items.filter((i) => i.done && i.completedAt?.slice(0, 10) === today).length
              const focusMin = sessions
                .filter((s) => s.type === 'focus' && s.startedAt.slice(0, 10) === today)
                .reduce((sum, s) => sum + s.durationMinutes, 0)
              setInput(`Today's Progress: ${doneCount} tasks done · ${focusMin}m focused ✓`)
              inputRef.current?.focus()
            }}
            aria-label="Share today's progress"
            title="Share today's progress"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-muted hover:text-ink"
          >
            <ChartBar size={18} />
          </button>
          <input
            ref={inputRef}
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

      <PhotoLightbox src={lightboxSrc} title="Chat Photo" onClose={() => setLightboxSrc(null)} />
    </div>
  )
}
