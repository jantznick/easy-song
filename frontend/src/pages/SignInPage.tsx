import { useEffect, useState } from 'react';
import type { FC } from 'react';
import StatusDisplay from '../components/StatusDisplay';
import { goToSignIn, mayGoToSignInByItself } from '../utils/account';

const MESSAGES: Record<string, string> = {
  out: 'You are signed out.',
  expired: 'That took too long. Please try again.',
  denied: 'You were not let in. Ask whoever runs this server for access.',
  unavailable: 'The sign-in page is not answering right now. Try again in a minute.',
  email_taken: 'Another account already uses your email address.',
  no_email: 'Your login has no email address, and Easy Song needs one.',
  failed: 'Something went wrong while signing in. Please try again.',
};

// Goes straight to the login server; the button only shows after signing out or when something went wrong.
const SignInPage: FC = () => {
  const [automatic] = useState(mayGoToSignInByItself);
  const reason = new URLSearchParams(window.location.search).get('signin') ?? '';

  useEffect(() => {
    if (automatic) goToSignIn();
  }, [automatic]);

  if (automatic) return <main className="min-h-dvh flex bg-background"><StatusDisplay loading loadingText="Signing in..." /></main>;

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-8 text-center bg-background">
      <div className="bg-surface p-5 rounded-full mb-5 text-5xl leading-none">🎵</div>
      <h1 className="text-3xl font-bold text-text-primary mb-2">Easy Song</h1>
      <p className="text-base text-text-secondary mb-8">{MESSAGES[reason] ?? 'Sign in to see your songs and settings.'}</p>
      <button onClick={goToSignIn} className="w-full max-w-xs py-3 rounded-full bg-primary text-white text-base font-semibold">
        Sign in
      </button>
    </main>
  );
};

export default SignInPage;
