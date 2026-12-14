/**
 * Real-time GPS tracking Event Hub (Server-Sent Events / SSE)
 * Broadcasts live vehicle location updates instantaneously to all connected Live Map clients.
 */
const clients = new Set();

export function addLiveClient(res) {
  clients.add(res);
  res.on('close', () => {
    clients.delete(res);
  });
}

export function getLiveClientCount() {
  return clients.size;
}

export function broadcastVehicleLocation(payload) {
  const data = `event: vehicle_location\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(data);
    } catch {
      clients.delete(res);
    }
  }
}
