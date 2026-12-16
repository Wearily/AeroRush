# Aqua Link relay

This optional WebSocket service provides a route when peers cannot negotiate WebRTC. The host still runs the race. Keep the relay URL empty in src/peer.js for direct-only play. To enable it, deploy this directory as its own Node project and set relayURL to the trusted wss endpoint ending in /api/link before rebuilding the game. The room link stays unchanged.

The server accepts the Aero Rush Pages origin. When running outside Vercel it also accepts local development origins. It sees a room digest, random routing IDs, timing, traffic volume and network addresses. The client encrypts control and motion packets with AES-GCM using the invite as a shared secret. Anyone holding the invite can join an open room. No room data is written to disk.

A guest tries WebRTC immediately. After 1.4 seconds it also tries the relay, with the first established connection winning. The host accepts direct and relayed guests simultaneously. The client resends unacknowledged control messages after a brief relay interruption and replaces stale motion updates with fresh positions.

## Hosting considerations

The server keeps its rooms in memory. Guests landing on a different function instance will retry. Function time limits, scale-out and deployments can interrupt rooms. For larger deployments use shared routing or a service with room affinity. Function duration and data transfers count toward the provider's allowance. Origin checks limit browser use but are not authentication. Set usage alerts and rate limits before opening the service to larger audiences.
