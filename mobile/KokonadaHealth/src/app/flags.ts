// v3 app flags. PEBBLE_APP_ENABLED mounts the v3 root (src/navigation/v3) in App.tsx in place of the v2 app; it
// stays false until the v3 server (build-plan tracks 3 and 4: wire v3, the plan and moments routes) is deployed,
// because the v3 screens speak only that contract. The heart-rate offers and "match my body now" are behind the
// server's flag (H-22 GET /api/features), never a client constant.
export const PEBBLE_APP_ENABLED = false;
