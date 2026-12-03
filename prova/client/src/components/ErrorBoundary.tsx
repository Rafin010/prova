import { Component, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[prova] render error", error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="glass mx-auto mt-16 flex max-w-md flex-col items-center px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-card bg-danger/10 text-danger">
            <TriangleAlert size={22} strokeWidth={1.8} />
          </div>
          <h2 className="mt-4 text-[16px] font-semibold text-ink">Something went wrong</h2>
          <p className="mt-1.5 text-[14px] text-muted">
            This page hit an unexpected error. Try reloading.
          </p>
          <button
            className="btn-primary mt-5"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
