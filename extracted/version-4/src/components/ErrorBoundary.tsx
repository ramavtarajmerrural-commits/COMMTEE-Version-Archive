import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('COMMTEE ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="bg-white border border-[#CBD5E1] rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#E11D48]">
              <AlertTriangle className="w-5 h-5" />
              <h1 className="font-display font-bold text-base text-[#0B192C]">
                Application Error Detected
              </h1>
            </div>
            <p className="text-xs text-slate-600 font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
