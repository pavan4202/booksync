/*
    Signaling Server for WebRTC
    -----------------------------
    This script sets up a WebSocket server to facilitate the WebRTC connection
    between two peers. It's designed to be the "public meeting place" where
    peers can exchange connection information (called signaling) before
    establishing a direct peer-to-peer connection.

    How it works:
    1.  A user (the "host") initiates a session and gets a unique session ID.
    2.  The host sends this ID to a friend.
    3.  The friend (the "client") uses the ID to join the session.
    4.  The server then relays signaling messages (like offers, answers, and
        ICE candidates) between the two connected peers.
    5.  Once the direct connection is established, the server's job is done
        for that pair.

    Deployment as a Serverless Function (e.g., on Vercel or Netlify):
    -   This Node.js code can be deployed as a serverless function.
    -   You would typically need a `vercel.json` or `netlify.toml` file to configure
        the rewrite rules so that WebSocket requests are correctly routed to this function.
    -   Platforms like Vercel automatically handle the `ws` dependency.
    -   The `wss` (secure WebSocket) protocol should be used in production.
    -   Environment variables should be used for configuration (like PORT).
*/

const WebSocket = require('ws');

// Use the PORT environment variable provided by the hosting service, or default to 8080.
const PORT = process.env.PORT || 8080;

// Create a new WebSocket server.
const wss = new WebSocket.Server({ port: PORT });

// In-memory storage for sessions. A more robust solution for a large-scale
// application might use a database like Redis.
const sessions = {};

console.log(`Signaling server started on port ${PORT}`);

// --- Helper Functions ---

// Generates a simple, random 6-digit session ID.
function generateSessionId() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

// Safely sends a message to a WebSocket client.
function sendMessage(ws, type, payload) {
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type, ...payload }));
    }
}

// --- WebSocket Server Logic ---

wss.on('connection', (ws) => {
    console.log('Client connected');
    ws.sessionId = null; // Will be set when creating or joining a session

    ws.on('message', (message) => {
        let data;
        try {
            data = JSON.parse(message);
        } catch (error) {
            console.error('Invalid JSON received:', message);
            return;
        }

        switch (data.type) {
            // Case 1: A user wants to create a new session.
            case 'create-session': {
                const sessionId = generateSessionId();
                sessions[sessionId] = { host: ws, client: null };
                ws.sessionId = sessionId; // Associate this ws connection with the session
                console.log(`Session ${sessionId} created by host.`);
                sendMessage(ws, 'session-created', { sessionId });
                break;
            }

            // Case 2: A user wants to join an existing session.
            case 'join-session': {
                const { sessionId } = data;
                const session = sessions[sessionId];

                if (!session) {
                    sendMessage(ws, 'error', { message: 'Session not found.' });
                    return;
                }
                if (session.client) {
                    sendMessage(ws, 'error', { message: 'Session is already full.' });
                    return;
                }

                session.client = ws;
                ws.sessionId = sessionId;
                console.log(`Client joined session ${sessionId}. Notifying host.`);

                // Notify both peers that the session is ready to start signaling.
                sendMessage(session.host, 'peer-joined');
                sendMessage(session.client, 'session-joined');
                break;
            }

            // Case 3: Relaying a WebRTC signal (offer, answer, or ICE candidate).
            case 'signal': {
                const session = sessions[ws.sessionId];
                if (!session) return;

                // Determine who the other peer is.
                const otherPeer = ws === session.host ? session.client : session.host;

                if (otherPeer) {
                    // Forward the signal to the other peer.
                    console.log(`Relaying signal in session ${ws.sessionId}`);
                    sendMessage(otherPeer, 'signal', { signal: data.signal });
                }
                break;
            }
        }
    });

    ws.on('close', () => {
        console.log('Client disconnected');
        const { sessionId } = ws;
        if (sessionId && sessions[sessionId]) {
            const session = sessions[sessionId];
            const otherPeer = ws === session.host ? session.client : session.host;

            // If a peer disconnects, notify the other peer and clean up the session.
            if (otherPeer) {
                sendMessage(otherPeer, 'peer-left');
            }
            delete sessions[sessionId];
            console.log(`Session ${sessionId} closed.`);
        }
    });
});