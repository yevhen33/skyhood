import { createContext, useContext } from 'react';

/** Opens the offer to sign in; null for people who are signed in already. */
export const SignInPromptContext = createContext<(() => void) | null>(null);

export const useSignInPrompt = (): (() => void) | null => useContext(SignInPromptContext);
