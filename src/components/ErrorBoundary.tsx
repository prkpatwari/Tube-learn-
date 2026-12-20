import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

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
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Something went wrong while rendering Tube Learn.",
    };
  }

  componentDidCatch(error: Error): void {
    console.error("Tube Learn ErrorBoundary:", error);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F6F0] dark:bg-[#141612] px-5 py-10 text-[#1E2019] dark:text-[#F2F2EC]">
          <div className="max-w-md w-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl p-6 text-center shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF0E5] dark:bg-[#252A20] text-[#4E5E2A] dark:text-[#8FA553] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold mb-2">Something slipped out of sync</h1>
            <p className="text-sm text-[#626656] dark:text-[#A5AA98] mb-5">
              {this.state.message}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={this.handleReload}
                className="min-h-[44px] px-5 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" />
                Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC] text-sm font-semibold inline-flex items-center justify-center transition"
              >
                Reload app
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
