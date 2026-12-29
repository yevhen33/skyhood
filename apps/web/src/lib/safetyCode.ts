import * as z from 'zod/mini';

/**
 * A safety code both people can compare (#319, part of #76): a few pictures made of the two ends' DTLS
 * certificate fingerprints. Somebody in the middle has a certificate of their own on each side, so the
 * two codes would differ.
 *
 * So few pictures are enough only because nobody can try out certificates until two codes are equal.
 * Each side adds a random number, and the caller promises theirs (a hash of it) before seeing the
 * other: whoever is in the middle has to choose blindly, once per chat. The same idea is in ZRTP and
 * in Telegram's calls. That holds only while each step is taken once and in this order:
 *
 *   caller: commit = hash(own number)  →
 *                                      ←  callee: nonce = own number
 *   caller: reveal = own number        →  callee checks it against the promise
 */

/** The names are in the messages, in the same order. Pictures that look alike on every phone,
 * and whose names can't be misheard for each other. */
export const SAFETY_EMOJI = [
  ...'🐶🐱🐭🐰🦊🐻🐼🦁🐷🐸🐵🐔🐧🦉🐴🐝',
  ...'🦋🐌🐢🐍🐙🦀🐟🐘🐫🌵🌲🌻🍄🌙⭐🔥',
  ...'⛄🌈🍎🍌🍋🍇🍉🍒🍓🥕🌽🍕🧀🎂🚗🚲',
  ...'🚂🚀⛵⚓🏰🔑🔔💡📷⏰📖🎁🎈⚽🎸👑'
];

const CODE_LENGTH = 4;
/** Whoever is in the middle could also just stay silent, so that there is no code to compare. */
const EXCHANGE_MS = 15_000;

/** Places in SAFETY_EMOJI. */
export type SafetyCode = readonly number[];

export interface Fingerprints {
  caller: string;
  callee: string;
}

export const codeStepSchema = z.object({
  t: z.literal('code'),
  step: z.enum(['commit', 'nonce', 'reveal']),
  value: z.string().check(z.regex(/^[0-9a-f]{64}$/))
});
export type CodeStep = z.output<typeof codeStepSchema>;

export interface CodeExchangeOptions {
  role: 'caller' | 'callee';
  fingerprints: Fingerprints;
  send: (step: CodeStep) => void;
  onCode: (code: SafetyCode) => void;
  /** The other side is silent, or broke the order or its promise: an old version, or not our app. */
  onBroken: () => void;
}

export interface CodeExchange {
  /** The caller begins, once the channel is open. */
  start: () => void;
  receive: (step: CodeStep) => void;
  /** The chat is over: nothing is reported any more. */
  stop: () => void;
}

/**
 * The certificate fingerprint from an SDP, as upper-case hex without separators. Null if there is none,
 * or several: the browser accepts any of them, so the code could be made of one that isn't in use.
 */
export function extractFingerprint(sdp: string): string | null {
  const lines = sdp.match(/^a=fingerprint:.*$/gim) ?? [];
  const [found, ...others] = new Set(lines.map(line => line.trim().toUpperCase()));
  const hex = /^A=FINGERPRINT:SHA-256 ([0-9A-F:]+)$/.exec(found ?? '')?.[1];
  return hex && others.length === 0 ? hex.replace(/:/g, '') : null;
}

async function sha256(...parts: string[]): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(parts.join('|'));
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

const promiseOf = async (nonce: string): Promise<string> => toHex(await sha256('commit', nonce));

async function computeCode(
  { caller, callee }: Fingerprints,
  callerNonce: string,
  calleeNonce: string
): Promise<SafetyCode> {
  const digest = await sha256('code', caller, callee, callerNonce, calleeNonce);
  return Array.from(digest.subarray(0, CODE_LENGTH), byte => byte % SAFETY_EMOJI.length);
}

export function createCodeExchange({
  role,
  fingerprints,
  send,
  onCode,
  onBroken
}: CodeExchangeOptions): CodeExchange {
  const own = toHex(crypto.getRandomValues(new Uint8Array(32)));
  /** The one step that may come next. It changes before anything is awaited, so none counts twice. */
  let expected: CodeStep['step'] | null = role === 'callee' ? 'commit' : null;
  let promised = '';
  let isStarted = false;
  let isOver = false;

  const stop = (): void => {
    isOver = true;
    clearTimeout(timer);
  };
  const fail = (): void => {
    if (isOver) return;
    stop();
    onBroken();
  };
  const finish = (code: SafetyCode): void => {
    if (isOver) return;
    stop();
    onCode(code);
  };
  const timer = setTimeout(fail, EXCHANGE_MS);

  const start = async (): Promise<void> => {
    const value = await promiseOf(own);
    expected = 'nonce';
    send({ t: 'code', step: 'commit', value });
  };

  const receive = async ({ step, value }: CodeStep): Promise<void> => {
    if (step !== expected) {
      fail();
      return;
    }
    expected = null;
    switch (step) {
      case 'commit':
        promised = value;
        expected = 'reveal';
        send({ t: 'code', step: 'nonce', value: own });
        break;
      case 'nonce':
        send({ t: 'code', step: 'reveal', value: own });
        finish(await computeCode(fingerprints, own, value));
        break;
      case 'reveal':
        if ((await promiseOf(value)) === promised) {
          finish(await computeCode(fingerprints, value, own));
        } else fail();
        break;
    }
  };

  return {
    start: () => {
      if (role !== 'caller' || isStarted) return;
      isStarted = true;
      void start().catch(fail);
    },
    receive: step => void receive(step).catch(fail),
    stop
  };
}
