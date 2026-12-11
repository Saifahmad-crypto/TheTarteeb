import { Component, type ErrorInfo, type ReactNode } from 'react'
import { DownloadSimple, WarningCircle } from '@phosphor-icons/react'
import { exportBackup } from '../lib/backup'
import i18n from '../i18n'

interface ErrorBoundaryState {
  crashed: boolean
  exporting: boolean
  exportMessage: string
}

/**
 * Last line of defence. If a render crashes, backup export still talks to
 * IndexedDB directly, so the user never loses their only copy.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { crashed: false, exporting: false, exportMessage: '' }

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { crashed: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // The fallback screen below is the user-facing report; no console noise.
  }

  private handleExport = async () => {
    this.setState({ exporting: true, exportMessage: '' })
    try {
      const filename = await exportBackup()
      this.setState({ exporting: false, exportMessage: i18n.t('errors.backupCreated', { filename }) })
    } catch {
      this.setState({ exporting: false, exportMessage: i18n.t('errors.backupFailed') })
    }
  }

  render() {
    if (!this.state.crashed) return this.props.children

    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-5 py-10">
        <div className="rounded-[4px] border border-line bg-surface p-6 shadow-paper">
          <p className="grid h-11 w-11 place-items-center rounded-full bg-accent-soft text-accent-text">
            <WarningCircle size={22} weight="bold" />
          </p>
          <h1 className="mt-4 font-display text-2xl leading-tight">{i18n.t('errors.boundaryTitle')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {i18n.t('errors.boundaryBody')}
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void this.handleExport()}
              disabled={this.state.exporting}
              className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-[2px] border border-accent bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-40"
            >
              <DownloadSimple size={16} /> {this.state.exporting ? i18n.t('errors.exporting') : i18n.t('errors.exportData')}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="focus-ring inline-flex h-11 items-center justify-center rounded-[2px] border border-line px-4 text-sm font-medium text-ink hover:border-accent/50 hover:text-accent-text"
            >
              {i18n.t('errors.reload')}
            </button>
          </div>
          {this.state.exportMessage && (
            <p className="mt-3 text-xs leading-relaxed text-muted" role="status">
              {this.state.exportMessage}
            </p>
          )}
        </div>
      </main>
    )
  }
}
