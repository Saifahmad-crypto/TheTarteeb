import { Component, type ErrorInfo, type ReactNode } from 'react'
import { DownloadSimple, WarningCircle } from '@phosphor-icons/react'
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
      // Lazy: the backup module is large and only needed on crash export.
      const { exportBackup } = await import('../lib/backup')
      const filename = await exportBackup()
      this.setState({ exporting: false, exportMessage: i18n.t('errors.backupCreated', { filename }) })
    } catch {
      this.setState({ exporting: false, exportMessage: i18n.t('errors.backupFailed') })
    }
  }

  render() {
    if (!this.state.crashed) return this.props.children

    return (
      <main className="error-fallback">
        <style>{`
          .error-fallback {
            display: flex;
            min-height: 100dvh;
            width: 100%;
            max-width: 36rem;
            margin: 0 auto;
            flex-direction: column;
            justify-content: center;
            padding: 2.5rem 1.25rem;
            background: Canvas;
            color: CanvasText;
            font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
            line-height: 1.5;
          }
          .error-fallback__card {
            border: 1px solid ButtonBorder;
            border-radius: 4px;
            background: Canvas;
            padding: 1.5rem;
          }
          .error-fallback__icon {
            display: grid;
            width: 2.75rem;
            height: 2.75rem;
            place-items: center;
            border-radius: 9999px;
            background: ButtonFace;
            color: AccentColor;
          }
          .error-fallback h1 {
            margin: 1rem 0 0;
            font-size: 1.5rem;
            line-height: 1.2;
          }
          .error-fallback p {
            margin: 0.5rem 0 0;
            font-size: 0.875rem;
          }
          .error-fallback__actions {
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
            margin-top: 1.25rem;
          }
          @media (min-width: 640px) {
            .error-fallback__actions { flex-direction: row; }
          }
          .error-fallback button {
            display: inline-flex;
            min-height: 2.75rem;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            border-radius: 2px;
            padding: 0 1rem;
            font: inherit;
            font-size: 0.875rem;
            font-weight: 500;
            cursor: pointer;
          }
          .error-fallback button:focus-visible {
            outline: 2px solid AccentColor;
            outline-offset: 2px;
          }
          .error-fallback__primary {
            border: 1px solid AccentColor;
            background: AccentColor;
            color: AccentColorText;
          }
          .error-fallback__secondary {
            border: 1px solid ButtonBorder;
            background: ButtonFace;
            color: ButtonText;
          }
          .error-fallback__status {
            margin-top: 0.75rem;
            font-size: 0.75rem;
          }
        `}</style>
        <div className="error-fallback__card">
          <p className="error-fallback__icon">
            <WarningCircle size={22} weight="bold" />
          </p>
          <h1>{i18n.t('errors.boundaryTitle')}</h1>
          <p>{i18n.t('errors.boundaryBody')}</p>
          <div className="error-fallback__actions">
            <button
              type="button"
              onClick={() => void this.handleExport()}
              disabled={this.state.exporting}
              className="error-fallback__primary"
            >
              <DownloadSimple size={16} /> {this.state.exporting ? i18n.t('errors.exporting') : i18n.t('errors.exportData')}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="error-fallback__secondary"
            >
              {i18n.t('errors.reload')}
            </button>
          </div>
          {this.state.exportMessage && (
            <p className="error-fallback__status" role="status">
              {this.state.exportMessage}
            </p>
          )}
        </div>
      </main>
    )
  }
}
