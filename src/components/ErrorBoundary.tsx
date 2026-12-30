import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { FIREBASE_CONSOLE_DATA_URL } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuota: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isQuota: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error.message || '';
    const isQuota =
      raw.toLowerCase().includes('quota exceeded') ||
      raw.toLowerCase().includes('free daily');

    let friendly = 'Ndodhi një gabim i papritur në aplikacion.';
    if (isQuota) {
      friendly =
        'Kufiri ditor falas i Firestore u arrit. Kuota rivendoset nesër (mesnatë Pacific).';
    } else {
      try {
        const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
        if (parsed.error && parsed.error.toLowerCase().includes('insufficient permissions')) {
          friendly = `Nuk keni leje për veprimin (${parsed.operationType || 'read'}) në ${parsed.path || 'databazë'}.`;
        } else if (parsed.error) {
          friendly = parsed.error;
        }
      } catch {
        if (raw.length > 0 && raw.length < 220) {
          friendly = raw;
        }
      }
    }

    return { hasError: true, message: friendly, isQuota };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary caught:', error);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '', isQuota: false });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-red-700 flex items-center justify-center mb-5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mb-2">
            Problem gjatë ngarkimit
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {this.state.message}
          </p>
          {this.state.isQuota && (
            <p className="text-xs text-slate-500 mb-6">
              Për detaje mbi limitin ose përmirësimin e planit, shikoni{' '}
              <a
                href={FIREBASE_CONSOLE_DATA_URL}
                target="_blank"
                rel="noreferrer"
                className="text-orange-600 underline hover:text-orange-700"
              >
                konsolën e Firestore
              </a>
              .
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Rifresko faqen
          </button>
        </div>
      </div>
    );
  }
}
