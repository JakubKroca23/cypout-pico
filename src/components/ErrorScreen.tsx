import React from 'react';

interface FatalErrorScreenProps {
  title: string;
  message: string;
  detail?: string;
  onRetry?: () => void;
}

/** Full-screen failure state matching the loading screen visual language. */
export const FatalErrorScreen: React.FC<FatalErrorScreenProps> = ({
  title,
  message,
  detail,
  onRetry,
}) => (
  <div
    className="fixed inset-0 z-[60] flex flex-col items-center justify-center px-6 text-center pointer-events-auto"
    style={{
      background:
        'radial-gradient(ellipse at 50% 42%, rgba(30, 16, 20, 0.97) 0%, rgba(7, 11, 16, 0.99) 60%, #070b10 100%)',
    }}
    role="alert"
    data-testid="fatal-error-screen"
  >
    <div
      className="w-14 h-14 rounded-full flex items-center justify-center mb-5"
      style={{ border: '2px solid rgba(239, 68, 68, 0.55)', background: 'rgba(239, 68, 68, 0.12)' }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" stroke="#f87171" strokeWidth="2.2">
        <path d="M12 7v7" strokeLinecap="round" />
        <circle cx="12" cy="17.5" r="1.2" fill="#f87171" stroke="none" />
        <path d="M10.3 3.8L2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z" strokeLinejoin="round" />
      </svg>
    </div>

    <h1 className="font-display font-bold text-xl sm:text-2xl tracking-[0.16em] uppercase text-slate-50">
      {title}
    </h1>
    <p className="mt-3 max-w-[420px] text-sm text-slate-300">{message}</p>
    {detail && (
      <p className="mt-2 max-w-[460px] font-mono-num text-[11px] text-slate-500 break-words">{detail}</p>
    )}

    <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-6 py-2.5 rounded-md font-display font-bold text-sm tracking-[0.12em] uppercase text-slate-950 cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #38bdf8, #0284c7)' }}
        >
          ZKUSIT ZNOVU
        </button>
      )}
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="px-6 py-2.5 rounded-md font-display font-semibold text-sm tracking-[0.12em] uppercase text-slate-200 border border-slate-600/60 bg-slate-900/70 hover:bg-slate-800/80 cursor-pointer"
      >
        OBNOVIT STRÁNKU
      </button>
    </div>
  </div>
);

interface GameErrorBoundaryState {
  error: Error | null;
}

/** Catches React render errors so a crash never leaves a blank canvas. */
export class GameErrorBoundary extends React.Component<
  { children: React.ReactNode },
  GameErrorBoundaryState
> {
  state: GameErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): GameErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ova-bg] UI crash', error, info.componentStack);
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <FatalErrorScreen
          title="NĚCO SE POSRALO"
          message="Hra narazila na nečekanou chybu v uživatelském rozhraní. Zkus to znovu načíst."
          detail={this.state.error.message}
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
