/** Marks AI request errors whose message is written for users and can be shown as-is. */
export class AIRequestError extends Error {}

/** Turn timeouts and expected provider failures into user messages. Hide details from unexpected errors. */
export function aiErrorMessage(error: unknown) {
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return 'The request took too long. Please retry or use focused depth.';
  }
  if (error instanceof AIRequestError) return error.message;
  return 'The service could not complete the request. Please try again.';
}

/** Map a provider's status to a useful message without passing through its response body. */
export function aiProviderError(provider: string, status: number) {
  if ([402, 429, 432].includes(status)) {
    return new AIRequestError(`${provider} usage or rate limit reached. Please retry later or check the provider quota.`);
  }
  if (status === 401 || status === 403) {
    return new AIRequestError(`${provider} rejected the server credentials or model access.`);
  }
  return new AIRequestError(`${provider} could not complete the request (HTTP ${status}).`);
}
