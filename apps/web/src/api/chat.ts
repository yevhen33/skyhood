import type { RealtimeChannel } from '@supabase/supabase-js';
import * as z from 'zod/mini';
import { HttpError } from './http';
import { getSupabase } from './supabase';

/**
 * Asking a friend for a chat (#316, part of #76). The ask, the answer and the connection setup travel
 * as Realtime broadcasts on the addressee's private channel; the database deletes them a few minutes
 * later (private.delete_chat_signals). Messages go peer-to-peer over WebRTC, never here.
 */

/** The private broadcast channel a person listens on. Only its owner may join it. */
export const chatTopic = (me: string): string => `chat:${me}`;

/** What request_chat / respond_chat / cancel_chat answer. A code, so a refusal keeps the count. */
export type ChatOutcome = 'sent' | 'unavailable';

export class ChatError extends HttpError {
  constructor(status: number, message: string) {
    super(status, message);
    this.name = 'ChatError';
  }
}

interface Result {
  data: unknown;
  error: { message: string } | null;
  status: number;
}

const outcomeSchema = z.enum(['sent', 'unavailable']);

function outcome({ data, error, status }: Result): ChatOutcome {
  if (error) throw new ChatError(status, error.message);
  return outcomeSchema.parse(data);
}

export async function requestChat(friend: string): Promise<ChatOutcome> {
  const supabase = await getSupabase();
  return outcome(await supabase.rpc('request_chat', { friend }));
}

export async function respondChat(requester: string, accept: boolean): Promise<ChatOutcome> {
  const supabase = await getSupabase();
  return outcome(await supabase.rpc('respond_chat', { requester, accept }));
}

export async function cancelChat(friend: string): Promise<ChatOutcome> {
  const supabase = await getSupabase();
  return outcome(await supabase.rpc('cancel_chat', { friend }));
}

/** One piece of WebRTC connection setup (an offer or an answer) for a friend (#317). */
export type PeerSignal = { kind: 'offer'; sdp: string } | { kind: 'answer'; sdp: string };

export async function signalPeer(friend: string, signal: PeerSignal): Promise<ChatOutcome> {
  const supabase = await getSupabase();
  return outcome(await supabase.rpc('signal_peer', { friend, body: signal }));
}

const fromSchema = z.object({ from: z.string() });
const responseSchema = z.object({ from: z.string(), accepted: z.boolean() });
const signalSchema = z.object({
  from: z.string(),
  kind: z.enum(['offer', 'answer']),
  sdp: z.string()
});

export interface ChatInboxHandlers {
  /** Whether asks and answers get here now: false until the channel is joined, and while it's lost. */
  onListening: (isListening: boolean) => void;
  onRequest: (from: string) => void;
  onResponse: (from: string, accepted: boolean) => void;
  onCancel: (from: string) => void;
  onSignal: (from: string, signal: PeerSignal) => void;
}

/**
 * The channel still leaving. supabase-js hands back a channel with the same topic while it leaves, and
 * new listeners would be lost with it, so a new start waits for it.
 */
let leaving: Promise<unknown> = Promise.resolve();

/**
 * Listens on the user's own channel for asks, answers and cancellations, until the returned cleanup
 * runs. A bad payload is ignored. Errors are swallowed: a channel that can't be joined just means no
 * asks arrive, which is no reason to bother anyone.
 */
export function watchChatInbox(me: string, handlers: ChatInboxHandlers): () => void {
  let isStopped = false;
  let channel: RealtimeChannel | undefined;
  getSupabase()
    .then(async supabase => {
      await leaving;
      if (isStopped) return;
      channel = supabase.channel(chatTopic(me), {
        config: { private: true, broadcast: { self: false } }
      });
      channel
        .on('broadcast', { event: 'chat_request' }, ({ payload }) => {
          const parsed = fromSchema.safeParse(payload);
          if (parsed.success) handlers.onRequest(parsed.data.from);
        })
        .on('broadcast', { event: 'chat_response' }, ({ payload }) => {
          const parsed = responseSchema.safeParse(payload);
          if (parsed.success) handlers.onResponse(parsed.data.from, parsed.data.accepted);
        })
        .on('broadcast', { event: 'chat_cancelled' }, ({ payload }) => {
          const parsed = fromSchema.safeParse(payload);
          if (parsed.success) handlers.onCancel(parsed.data.from);
        })
        .on('broadcast', { event: 'chat_signal' }, ({ payload }) => {
          const parsed = signalSchema.safeParse(payload);
          if (parsed.success) {
            const { from, kind, sdp } = parsed.data;
            handlers.onSignal(from, { kind, sdp });
          }
        })
        .subscribe(status => {
          if (!isStopped) handlers.onListening(status === 'SUBSCRIBED');
        });
    })
    .catch(() => {
      // Not loaded: then no asks arrive, and the account pages report the failure.
    });
  return () => {
    isStopped = true;
    const started = channel;
    if (!started) return;
    leaving = Promise.allSettled([
      leaving,
      getSupabase().then(supabase => supabase.removeChannel(started))
    ]);
  };
}
