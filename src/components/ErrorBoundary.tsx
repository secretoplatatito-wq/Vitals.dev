import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#05030a] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-violet-300/20 bg-[#0c0817] p-7 text-center">
            <h1 className="font-display text-xl font-bold">Something went wrong</h1>
            <p className="mt-2 text-xs text-violet-100/70 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-10 rounded-xl bg-white px-5 text-xs font-semibold text-[#080510] cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
