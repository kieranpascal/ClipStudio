import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface WorkspaceErrorBoundaryProps {
  workspaceKey: string;
  onReturnDashboard: () => void;
  children: ReactNode;
}

interface WorkspaceErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WorkspaceErrorBoundary extends Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  state: WorkspaceErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected workspace rendering error",
    };
  }

  componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps) {
    if (prevProps.workspaceKey !== this.props.workspaceKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[WorkspaceErrorBoundary]", this.props.workspaceKey, error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="p-8 flex items-center justify-center min-h-[360px]">
        <div
          role="alert"
          className="max-w-lg w-full p-6 rounded-xs border border-[#E1392B]/50 bg-white dark:bg-[#151922] space-y-4 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xs bg-[#E1392B]/15 text-[#E1392B] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#E1392B] font-semibold">
                WORKSPACE RECOVERY GUARD · {this.props.workspaceKey.toUpperCase()}
              </div>
              <h2 className="font-display text-base font-bold text-[#0B1120] dark:text-[#F8FAFC]">
                This workspace hit a recoverable render fault
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 break-words">
                {this.state.errorMessage}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#252C3B]">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: "" })}
              className="h-8 px-3.5 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: "" });
                this.props.onReturnDashboard();
              }}
              className="h-8 px-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#E1392B]"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Return to Command Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export function BroadcastWorkspaceSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading workspace"
      className="p-5 space-y-4 animate-pulse"
    >
      <div className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2.5">
        <div className="h-3 w-36 rounded-xs bg-slate-200 dark:bg-[#252C3B]" />
        <div className="h-6 w-72 rounded-xs bg-slate-200 dark:bg-[#252C3B]" />
        <div className="h-3 w-96 max-w-full rounded-xs bg-slate-200/80 dark:bg-[#1C222F]" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2"
          >
            <div className="h-3 w-24 rounded-xs bg-slate-200 dark:bg-[#252C3B]" />
            <div className="h-6 w-20 rounded-xs bg-slate-200 dark:bg-[#252C3B]" />
            <div className="h-2.5 w-32 rounded-xs bg-slate-200/70 dark:bg-[#1C222F]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-56 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]" />
        <div className="h-56 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]" />
      </div>
    </div>
  );
}
