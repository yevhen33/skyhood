'use client';

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, Dialog } from '@skyhood/ui';
import { actOnMessage } from '@/app/(panel)/messages/actions';
import type { DecisionState } from '@/lib/decisionForm';
import type { InboxIntent } from '@/lib/inbox';
import type { ActionError } from '@/lib/reportQueue';

/** Only strings: a client component can't receive the message functions. */
export interface MessageActionsText {
  intents: Record<InboxIntent, string>;
  deleteTitle: string;
  deleteEffect: string;
  cancel: string;
  errors: Record<ActionError, string>;
}

interface MessageActionsProps {
  message: number;
  intents: InboxIntent[];
  text: MessageActionsText;
}

export function MessageActions({ message, intents, text }: MessageActionsProps): ReactElement {
  const [isConfirming, setIsConfirming] = useState(false);
  const [state, act, isPending] = useActionState<DecisionState, FormData>(actOnMessage, {});

  // The pressed button names the intent; FormData only includes it when given the submitter.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => act(data));
  };

  return (
    <div className="grid justify-items-end gap-2">
      <form onSubmit={handleSubmit} className="flex flex-wrap justify-end gap-2">
        <input type="hidden" name="message" value={message} />
        {intents
          .filter(intent => intent !== 'delete')
          .map((intent, index) => (
            <Button
              key={intent}
              type="submit"
              name="intent"
              value={intent}
              variant={index === 0 ? 'secondary' : 'text'}
              disabled={isPending}>
              {text.intents[intent]}
            </Button>
          ))}
        {intents.includes('delete') && (
          <Button variant="text" className="text-danger" onClick={() => setIsConfirming(true)}>
            {text.intents.delete}
          </Button>
        )}
      </form>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {state.error && !isConfirming && text.errors[state.error]}
      </p>
      <Dialog
        open={isConfirming}
        onClose={() => setIsConfirming(false)}
        title={text.deleteTitle}
        closeLabel={text.cancel}>
        <form onSubmit={handleSubmit} className="grid gap-5">
          <input type="hidden" name="message" value={message} />
          <p className="text-text-secondary">{text.deleteEffect}</p>
          <Button type="submit" name="intent" value="delete" variant="danger" disabled={isPending}>
            {text.intents.delete}
          </Button>
          <p role="status" className="text-sm text-danger empty:sr-only">
            {state.error && isConfirming && text.errors[state.error]}
          </p>
        </form>
      </Dialog>
    </div>
  );
}
