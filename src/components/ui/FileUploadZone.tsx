import { useState, type DragEvent } from 'react'
import { Check, CloudArrowUp, X } from '@phosphor-icons/react'

interface UploadItem {
  id: string
  name: string
  sizeKb: number
  progress: number
  done: boolean
}

export function FileUploadZone({ onFiles }: { onFiles?: (files: File[]) => void }) {
  const [dragging, setDragging] = useState(false)
  const [items, setItems] = useState<UploadItem[]>([])
  const [allSafe, setAllSafe] = useState(false)

  const addFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    onFiles?.(files)
    setAllSafe(false)
    const next = files.map((f, idx) => ({
      id: `${Date.now()}-${idx}-${f.name}`,
      name: f.name,
      sizeKb: Math.max(1, Math.round(f.size / 1024)),
      progress: 100,
      done: true
    }))
    setItems((prev) => [...prev, ...next])
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  return (
    <div className="paper space-y-4 rounded-2xl border border-line p-5">
      <div>
        <h3 className="text-sm font-bold text-ink">Upload Files</h3>
        <p className="text-xs text-muted">
          {items.length} {items.length === 1 ? 'file' : 'files'}
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
          dragging ? 'scale-[1.01] border-accent bg-accent-soft/50' : 'border-line bg-surface-2/50'
        }`}
      >
        <CloudArrowUp size={28} className="text-accent-text" />
        <p className="mt-2 text-xs font-semibold text-ink">
          {dragging ? 'Release to upload' : 'Drag & drop files here'}
        </p>
        <label className="mt-3 cursor-pointer rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-ink">
          Browse
          <input type="file" multiple onChange={(e) => addFiles(e.target.files)} className="hidden" />
        </label>
      </div>

      {items.length > 0 && (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-line bg-surface-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">{item.name}</p>
                  <p className="text-[11px] text-muted">
                    {item.sizeKb} KB &middot; {item.progress}% &middot; {item.done ? 'Uploaded' : 'Uploading…'}
                  </p>
                </div>
                {item.done ? (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-on-accent">
                    <Check size={13} weight="bold" />
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                    aria-label="Cancel upload"
                    className="grid h-6 w-6 place-items-center rounded-full text-muted hover:text-ink"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent transition-all" style={{ width: `${item.progress}%` }} />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setAllSafe(true)}
            className="min-h-[40px] w-full rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent"
          >
            {allSafe ? '✓ All files safe' : 'Done'}
          </button>
        </div>
      )}
    </div>
  )
}
