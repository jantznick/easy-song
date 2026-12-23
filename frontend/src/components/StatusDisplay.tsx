import type { FC } from 'react';

interface StatusDisplayProps {
  error?: string | null;
  loading?: boolean;
  loadingText?: string;
}

// Loading spinner and error text, styled like the mobile app's StatusDisplay.
const StatusDisplay: FC<StatusDisplayProps> = ({ error, loading, loadingText = 'Loading...' }) => {
  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-red-400 mb-2 text-lg font-semibold">Error</p>
        <p className="text-text-secondary text-base break-words">{error}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-16">
        <div className="w-9 h-9 border-[3px] border-primary/25 border-t-primary rounded-full animate-spin" />
        <p className="mt-4 text-text-secondary text-base">{loadingText}</p>
      </div>
    );
  }

  return null;
};

export default StatusDisplay;
