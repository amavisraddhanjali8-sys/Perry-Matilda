import { Component, type ErrorInfo, type ReactNode } from "react";

interface FirebaseErrorBoundaryProps {
  children: ReactNode;
}

interface FirebaseErrorBoundaryState {
  hasError: boolean;
}

export default class FirebaseErrorBoundary extends Component<
  FirebaseErrorBoundaryProps,
  FirebaseErrorBoundaryState
> {
  state: FirebaseErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): FirebaseErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Application error boundary caught an error:", error.message, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Something went wrong</h1>
          <p className="mt-2 text-sm text-slate-600">
            We could not complete your request right now. Please reload the page to continue.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#0e4b5d] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#0b3c4b] cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }
}
