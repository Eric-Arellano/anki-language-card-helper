// Asks Claude for a structured answer, and says what went wrong in the editor's words. The caller
// passes in where to ask and the request settings.
import Anthropic, { type AnthropicError } from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';

// Whose spend limit an account reached: one it set itself, which it can raise, or one Anthropic
// sets, by the account's usage tier each month or by its contract.
export type SpendLimit = 'own' | 'tier' | 'contract';

// Whether the editor can ask Claude. When it can't, it hides what would ask.
export type ClaudeAccess = { kind: 'ready' } | { kind: 'noKey' } | ClaudeOff;

// Why Claude can't be asked any more, as a reply from Anthropic told it. Asking again won't help.
export type ClaudeOff =
  | { kind: 'spendLimit'; limit: SpendLimit }
  // The account's prepaid balance is spent.
  | { kind: 'noCredit' }
  // The key was mistyped, revoked or disabled.
  | { kind: 'keyRefused' };

// The error type of an answer the add-on's pass-through gives itself, rather than Anthropic. Its
// message is already in words the editor can show.
export const LEARNER_FACING_ERROR_TYPE = 'learner_facing_error';

// Everything but the prompt, such as the model and the effort.
export type RequestSettings = Omit<
  Anthropic.Beta.MessageCreateParamsNonStreaming,
  'system' | 'messages'
>;

/** What went wrong asking Claude, in words the editor can show as they are. Any other error is a bug. */
export class AiError extends Error {
  override name = 'AiError';
}

// The header says what to do about each.
const CLAUDE_OFF_MESSAGES: Record<ClaudeOff['kind'], string> = {
  spendLimit: 'Claude reached the Anthropic account’s spend limit.',
  noCredit: 'The Anthropic account is out of credit.',
  keyRefused: 'Anthropic refused your Claude key.',
};

/** Claude can't be asked any more, for the reason in `access`. */
export class ClaudeOffError extends AiError {
  override name = 'ClaudeOffError';
  readonly access: ClaudeOff;

  constructor(access: ClaudeOff, options?: ErrorOptions) {
    super(CLAUDE_OFF_MESSAGES[access.kind], options);
    this.access = access;
  }
}

// The slice of the SDK's `client.beta.messages` this module uses, so a test can fake it.
export type ClaudeMessages = {
  create(
    params: Anthropic.Beta.MessageCreateParamsNonStreaming,
  ): Promise<Anthropic.Beta.BetaMessage>;
};

export type StructuredRequest<T> = {
  system: string;
  user: string;
  schema: z.ZodType<T>;
};

/**
 * Claude, asked through the pass-through at `baseURL`, until `signal` aborts. Requests go by `fetch`,
 * or the browser's own without one. The SDK demands a key and an opt-in in a browser, but the key
 * here is a placeholder: the pass-through adds the real one.
 */
export function passThroughMessages(
  baseURL: string,
  { signal, fetch }: { signal?: AbortSignal; fetch?: typeof globalThis.fetch } = {},
): ClaudeMessages {
  const { messages } = new Anthropic({
    apiKey: 'placeholder',
    baseURL,
    dangerouslyAllowBrowser: true,
    fetch,
  }).beta;
  return { create: (params) => messages.create(params, { signal }) };
}

/** Claude's answer to `user`, parsed against `schema`. */
export async function askForStructured<T>(
  { system, user, schema }: StructuredRequest<T>,
  messages: ClaudeMessages,
  settings: RequestSettings,
): Promise<T> {
  const format = betaZodOutputFormat(schema);
  const message = await withSdkErrorsAsAiErrors(() =>
    messages.create({
      ...settings,
      output_config: { ...settings.output_config, format },
      system,
      messages: [{ role: 'user', content: user }],
    }),
  );

  // Checked before parsing, because an answer that stopped early may not be valid JSON.
  if (message.stop_reason === 'refusal') throw new AiError('Claude declined to answer.');
  if (message.stop_reason === 'max_tokens')
    throw new AiError('Claude’s answer was cut off. Try again.');
  // *Rejected: asking again here, because the learner would pay twice for one click.*
  if (message.stop_reason === 'schema_enforcement_failed')
    throw new AiError('Claude’s answer was unusable. Try again.');

  const text = message.content.find((block) => block.type === 'text')?.text;
  if (text === undefined) throw new AiError('Claude sent no answer. Try again.');
  try {
    return format.parse(text);
  } catch {
    throw new AiError('The card helper couldn’t read Claude’s answer. Try again.');
  }
}

async function withSdkErrorsAsAiErrors<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (cause) {
    if (!(cause instanceof Anthropic.AnthropicError)) throw cause;
    const off = whyClaudeIsOff(cause);
    if (off !== undefined) throw new ClaudeOffError(off, { cause });
    const message = sdkErrorMessage(cause);
    if (message === undefined) throw cause;
    throw new AiError(message, { cause });
  }
}

// A tier's monthly cap and a contract's are 429s with their own error codes. A limit the account
// set itself and a spent balance are 400s with no code, so only their messages tell them apart.
// Anthropic documents the limit's message as starting this way, for an organization's limit and a
// workspace's alike. A funded account has been sent the balance's message for a beta header
// (github.com/anthropics/claude-code/issues/111897), so `ask.test.ts` pins the headers we send.
function whyClaudeIsOff(error: AnthropicError): ClaudeOff | undefined {
  if (error instanceof Anthropic.EnforcedSpendLimitReachedError) {
    return { kind: 'spendLimit', limit: 'tier' };
  }
  if (error instanceof Anthropic.ContractSpendLimitReachedError) {
    return { kind: 'spendLimit', limit: 'contract' };
  }
  if (error instanceof Anthropic.AuthenticationError) return { kind: 'keyRefused' };
  if (!(error instanceof Anthropic.BadRequestError)) return undefined;
  const message = error.apiMessage ?? '';
  if (message.startsWith('You have reached your specified')) {
    return { kind: 'spendLimit', limit: 'own' };
  }
  return message.startsWith('Your credit balance is too low') ? { kind: 'noCredit' } : undefined;
}

// Widened, since the SDK types only the types Anthropic answers with.
function isLearnerFacing({ type }: { type: string | null }): boolean {
  return type === LEARNER_FACING_ERROR_TYPE;
}

// `undefined` for an error only a bug of ours explains, such as a request Anthropic calls invalid.
// Most specific first: the timeout and status classes all extend `APIError`.
function sdkErrorMessage(error: AnthropicError): string | undefined {
  if (error instanceof Anthropic.APIError && isLearnerFacing(error)) {
    return error.apiMessage ?? error.message;
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError)
    return 'Claude took too long to answer. Try again.';
  // The page reaches only the add-on, which answers for itself when it can't reach Anthropic.
  if (error instanceof Anthropic.APIConnectionError) {
    return 'Can’t reach the card helper. Wait a minute, then try again.';
  }
  if (error instanceof Anthropic.RateLimitError) {
    return 'Claude got too many requests. Wait a minute, then try again.';
  }
  if (error instanceof Anthropic.InternalServerError) {
    return 'Claude is too busy to answer. Wait a few minutes, then try again.';
  }
  return undefined;
}
