import {Component, type ErrorInfo, type ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Cinémathèque Vilibazmio runtime error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0C] px-6 py-12 text-[#F3EFE6]">
        <div className="w-full max-w-lg rounded-lg border border-white/10 bg-[#141416] p-8 shadow-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#D4A359]">
            Cinémathèque Vilibazmio
          </p>
          <h1 className="mt-3 font-serif text-3xl font-medium text-[#F3EFE6]">
            Une erreur inattendue est survenue
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#A39F97]">
            L’application n’a pas pu s’afficher correctement. Veuillez recharger la page.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-[#F3EFE6] px-4 py-2 text-xs font-semibold text-[#0B0B0C] transition-colors hover:bg-[#D4A359]"
            >
              Recharger la page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
