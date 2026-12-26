import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  sectionLabel?: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'خطای پیش‌بینی‌نشده در نمایش این بخش رخ داد.',
    };
  }

  override componentDidCatch(_error: Error) {
    // Intentionally silent in UI; user can safely retry without losing stored data.
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-8 flex max-w-lg flex-col items-center gap-3 rounded-2xl border border-warn/40 bg-warn-soft p-6 text-center"
        >
          <AlertTriangle className="h-7 w-7 text-warn" />
          <h2 className="text-base font-bold text-ink">
            {this.props.sectionLabel
              ? `در بخش «${this.props.sectionLabel}» مشکلی پیش آمد`
              : 'در نمایش این بخش مشکلی پیش آمد'}
          </h2>
          <p className="text-xs leading-6 text-ink-secondary">
            داده‌ها و تنظیمات شما کاملاً محفوظ هستند. با دکمه زیر می‌توانید همین بخش را دوباره بارگذاری کنید.
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-1 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            تلاش دوباره
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
