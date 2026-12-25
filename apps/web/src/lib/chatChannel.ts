import * as z from 'zod/mini';

/**
 * The text protocol over the direct WebRTC data channel (#318, part of #76). Everything here goes
 * browser to browser and is never stored or sent through any server. Three kinds of message cross
 * the channel: a text line, a "typing" hint, and a "bye" when someone ends the chat.
 */

/** A single text message can be this long. */
export const MAX_MESSAGE_LENGTH = 2000;

const wireSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('msg'), text: z.string() }),
  z.object({ t: z.literal('typing') }),
  z.object({ t: z.literal('bye') })
]);
type Wire = z.output<typeof wireSchema>;

export interface ChatChannelHandlers {
  onOpen: () => void;
  onText: (text: string) => void;
  onTyping: () => void;
  onEnd: () => void;
  onClose: () => void;
}

export interface ChatChannel {
  sendText: (text: string) => void;
  sendTyping: () => void;
  end: () => void;
  close: () => void;
}

/** Normalises a line: trimmed and capped. Empty once trimmed means nothing to send. */
export function cleanMessage(text: string): string {
  return text.trim().slice(0, MAX_MESSAGE_LENGTH);
}

export function openChatChannel(
  channel: RTCDataChannel,
  handlers: ChatChannelHandlers
): ChatChannel {
  const send = (data: Wire): void => {
    if (channel.readyState === 'open') channel.send(JSON.stringify(data));
  };

  channel.onopen = () => handlers.onOpen();
  channel.onclose = () => handlers.onClose();
  channel.onmessage = event => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(event.data));
    } catch {
      return;
    }
    const message = wireSchema.safeParse(parsed);
    if (!message.success) return;
    if (message.data.t === 'msg') handlers.onText(cleanMessage(message.data.text));
    else if (message.data.t === 'typing') handlers.onTyping();
    else handlers.onEnd();
  };
  // The side that receives the channel may get it already open, with no "open" event to come.
  if (channel.readyState === 'open') handlers.onOpen();

  return {
    sendText: text => {
      const clean = cleanMessage(text);
      if (clean) send({ t: 'msg', text: clean });
    },
    sendTyping: () => send({ t: 'typing' }),
    end: () => send({ t: 'bye' }),
    close: () => {
      channel.onmessage = null;
      channel.onopen = null;
      channel.onclose = null;
      try {
        channel.close();
      } catch {
        // Already gone; nothing to do.
      }
    }
  };
}
