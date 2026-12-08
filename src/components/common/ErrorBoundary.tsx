import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';
import type { FirestoreErrorInfo } from '../../services/firestoreErrors';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  firestoreInfo: FirestoreErrorInfo | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      firestoreInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let firestoreInfo: FirestoreErrorInfo | null = null;
    let errorMessage = error.message || 'An unexpected error occurred.';

    try {
      const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        firestoreInfo = parsed as FirestoreErrorInfo;
        errorMessage = parsed.error.includes('permission-denied')
          ? 'You do not have permission to access or modify this workspace resource.'
          : parsed.error;
      }
    } catch {
      // Standard non-JSON runtime error
    }

    return {
      hasError: true,
      errorMessage,
      firestoreInfo,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('VITALWAGE ErrorBoundary caught error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', firestoreInfo: null });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#071120] px-4 py-12 text-slate-100">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-[#0D1B30] p-8 shadow-2xl">
            <div className="flex items-center gap-3 text-[#E0B95A]">
              <ShieldAlert className="h-6 w-6 shrink-0" />
              <h1 className="font-display text-xl font-bold text-white">
                Workspace Access or Runtime Error
              </h1>
            </div>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              {this.state.errorMessage}
            </p>
            {this.state.firestoreInfo && (
              <div className="mt-4 rounded-lg border border-slate-700 bg-[#081324] p-3 text-xs font-mono text-slate-400 space-y-1">
                <p>Operation: {this.state.firestoreInfo.operationType}</p>
                {this.state.firestoreInfo.path && <p>Resource: {this.state.firestoreInfo.path}</p>}
              </div>
            )}
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#C89B3C] text-[#06101F] text-sm font-semibold hover:bg-[#E0B95A] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Return to VITALWAGE Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
