export type PrepStudioEvent =
  | 'landing_view'
  | 'plan_started'
  | 'plan_created'
  | 'demo_opened'
  | 'duration_selected'
  | 'practice_started'
  | 'mock_started'
  | 'community_view'
  | 'community_posted'
  | 'community_helpful';

/** Send an allowlisted event only; analytics requests never include workspace or user content. */
export function recordPrepStudioEvent(event: PrepStudioEvent) {
  if (typeof window === 'undefined') return;
  void fetch('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).then(response => {
    if (!response.ok) console.warn(`Aggregate analytics event was not recorded (${response.status}).`);
  }).catch(() => console.warn('Aggregate analytics event could not be sent.'));
}
