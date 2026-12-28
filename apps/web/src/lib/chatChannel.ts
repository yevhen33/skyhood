import * as z from 'zod/mini';
import { isAllowedPhoto, MAX_PHOTO_BYTES } from './image';
import {
  codeStepSchema,
  createCodeExchange,
  type CodeExchange,
  type Fingerprints,
  type SafetyCode
} from './safetyCode';

/**
 * The protocol over the direct WebRTC data channel (#318, #321, part of #76). Everything here goes
 * browser to browser and is never stored or sent through any server. Text lines, a "typing" hint and
 * a "bye" travel as JSON strings; a photo travels as a JSON header followed by its bytes split into
 * binary chunks, reassembled on the other side.
 */

/** A single text message can be this long. */
export const MAX_MESSAGE_LENGTH = 2000;
/** Photo bytes are sent in pieces this big, well under any data-channel message limit. */
const CHUNK_BYTES = 16 * 1024;
/** Pause sending while this many bytes are still buffered, so a big photo can't flood the channel. */
const BUFFER_HIGH = 1024 * 1024;

const wireSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('msg'), text: z.string() }),
  z.object({ t: z.literal('typing') }),
  z.object({ t: z.literal('seen') }),
  z.object({ t: z.literal('bye') }),
  codeStepSchema,
  z.object({ t: z.literal('photo'), mime: z.string(), size: z.number(), chunks: z.number() })
]);
type Wire = z.output<typeof wireSchema>;

export interface ChatChannelHandlers {
  onOpen: () => void;
  onText: (text: string) => void;
  onTyping: () => void;
  onSeen: () => void;
  onEnd: () => void;
  onPhoto: (photo: Blob) => void;
  onCode: (code: SafetyCode) => void;
  /** The other side can't prove that nobody is in the middle: the chat must not go on. */
  onCodeBroken: () => void;
  onClose: () => void;
}

/** What the safety code needs to know about the connection. */
export interface ChatPeer {
  role: 'caller' | 'callee';
  readFingerprints: () => Fingerprints | null;
}

export interface ChatChannel {
  sendText: (text: string) => void;
  sendTyping: () => void;
  sendSeen: () => void;
  /** Whether all of it was sent. */
  sendPhoto: (photo: Blob) => Promise<boolean>;
  end: () => void;
  close: () => void;
}

/** Normalises a line: trimmed and capped. Empty once trimmed means nothing to send. */
export function cleanMessage(text: string): string {
  return text.trim().slice(0, MAX_MESSAGE_LENGTH);
}

interface IncomingPhoto {
  mime: string;
  size: number;
  chunks: number;
  received: number;
  parts: ArrayBuffer[];
}

export function openChatChannel(
  channel: RTCDataChannel,
  handlers: ChatChannelHandlers,
  peer: ChatPeer
): ChatChannel {
  channel.binaryType = 'arraybuffer';
  let incoming: IncomingPhoto | null = null;
  let exchange: CodeExchange | undefined;

  const sendJson = (data: Wire): void => {
    if (channel.readyState === 'open') channel.send(JSON.stringify(data));
  };

  const breakOff = (): void => {
    channel.onmessage = null;
    channel.onclose = null;
    handlers.onCodeBroken();
  };

  const handleOpen = (): void => {
    const fingerprints = peer.readFingerprints();
    if (!fingerprints) {
      breakOff();
      return;
    }
    exchange ??= createCodeExchange({
      role: peer.role,
      fingerprints,
      send: sendJson,
      onCode: handlers.onCode,
      onBroken: breakOff
    });
    handlers.onOpen();
    exchange.start();
  };

  const handleText = (raw: string): void => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const message = wireSchema.safeParse(parsed);
    if (!message.success) return;
    switch (message.data.t) {
      case 'msg':
        handlers.onText(cleanMessage(message.data.text));
        break;
      case 'typing':
        handlers.onTyping();
        break;
      case 'seen':
        handlers.onSeen();
        break;
      case 'bye':
        handlers.onEnd();
        break;
      case 'code':
        exchange?.receive(message.data);
        break;
      case 'photo':
        // Guard against an oversized or absurd header before buffering anything, and against a page or an
        // SVG that would run as ours when the "photo" is opened in a new tab.
        if (
          isAllowedPhoto(message.data.mime) &&
          message.data.size > 0 &&
          message.data.size <= MAX_PHOTO_BYTES &&
          message.data.chunks > 0 &&
          message.data.chunks <= Math.ceil(MAX_PHOTO_BYTES / CHUNK_BYTES)
        ) {
          const { mime, size, chunks } = message.data;
          incoming = { mime, size, chunks, received: 0, parts: [] };
        } else {
          incoming = null;
        }
        break;
    }
  };

  const handleChunk = (data: ArrayBuffer): void => {
    if (!incoming) return;
    incoming.parts.push(data);
    incoming.received += data.byteLength;
    // More than announced: not our app on the other side.
    if (incoming.received > incoming.size) {
      incoming = null;
      return;
    }
    if (incoming.parts.length < incoming.chunks) return;
    const photo = new Blob(incoming.parts, { type: incoming.mime });
    incoming = null;
    handlers.onPhoto(photo);
  };

  channel.onopen = handleOpen;
  channel.onclose = () => {
    exchange?.stop();
    handlers.onClose();
  };
  channel.onmessage = event => {
    if (typeof event.data === 'string') handleText(event.data);
    else if (event.data instanceof ArrayBuffer) handleChunk(event.data);
  };
  // The side that receives the channel may get it already open, with no "open" event to come.
  if (channel.readyState === 'open') handleOpen();

  // Wait until the send buffer drains below the threshold, so a photo can't overflow it. Resolves
  // on close too, so a peer leaving mid-transfer can't leave this (and the sending loop) hanging.
  const drained = (): Promise<void> =>
    new Promise(resolve => {
      channel.bufferedAmountLowThreshold = BUFFER_HIGH;
      const finish = (): void => {
        channel.removeEventListener('bufferedamountlow', finish);
        channel.removeEventListener('close', finish);
        resolve();
      };
      channel.addEventListener('bufferedamountlow', finish);
      channel.addEventListener('close', finish);
    });

  const transferPhoto = async (photo: Blob): Promise<boolean> => {
    if (channel.readyState !== 'open') return false;
    const buffer = await photo.arrayBuffer();
    const chunks = Math.max(1, Math.ceil(buffer.byteLength / CHUNK_BYTES));
    sendJson({ t: 'photo', mime: photo.type, size: buffer.byteLength, chunks });
    for (let i = 0; i < chunks; i++) {
      if (channel.bufferedAmount > BUFFER_HIGH) await drained();
      if (channel.readyState !== 'open') return false;
      channel.send(buffer.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES));
    }
    return true;
  };
  // One after another: the chunks don't say which photo they belong to.
  let lastPhoto: Promise<unknown> = Promise.resolve();

  return {
    sendText: text => {
      const clean = cleanMessage(text);
      if (clean) sendJson({ t: 'msg', text: clean });
    },
    sendTyping: () => sendJson({ t: 'typing' }),
    sendSeen: () => sendJson({ t: 'seen' }),
    sendPhoto: photo => {
      const sent = lastPhoto.then(() => transferPhoto(photo));
      lastPhoto = sent.catch(() => undefined);
      return sent;
    },
    end: () => sendJson({ t: 'bye' }),
    close: () => {
      exchange?.stop();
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
