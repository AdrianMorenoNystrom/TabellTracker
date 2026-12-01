// Channel names need uniqueness, not the HTTPS-only randomUUID API.
// getRandomValues is also available on local-network HTTP origins.
export function realtimeId(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
    value.toString(16).padStart(8, '0'),
  ).join('');
}
