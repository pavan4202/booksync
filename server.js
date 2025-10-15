const WebSocket = require('ws');

const wss = new WebSocket.Server({ port: 8080 });

const rooms = {};

console.log('Signaling server started on port 8080');

wss.on('connection', ws => {
  let roomName = null;
  let peerId = null;

  ws.on('message', message => {
    const data = JSON.parse(message);

    switch (data.type) {
      case 'create':
        roomName = generateRoomName();
        rooms[roomName] = [ws];
        peerId = 'peer1';
        ws.send(JSON.stringify({ type: 'roomCreated', roomName }));
        console.log(`Room ${roomName} created`);
        break;
      case 'join':
        roomName = data.roomName;
        if (rooms[roomName] && rooms[roomName].length === 1) {
          rooms[roomName].push(ws);
          peerId = 'peer2';
          ws.send(JSON.stringify({ type: 'roomJoined', roomName }));
          // Notify the first peer that the second has joined
          rooms[roomName][0].send(JSON.stringify({ type: 'peerJoined' }));
          console.log(`Peer joined room ${roomName}`);
        } else {
          ws.send(JSON.stringify({ type: 'error', message: 'Room not found or full' }));
        }
        break;
      case 'offer':
      case 'answer':
      case 'candidate':
        if (roomName && rooms[roomName]) {
          const otherPeer = rooms[roomName].find(client => client !== ws);
          if (otherPeer) {
            otherPeer.send(message.toString());
          }
        }
        break;
    }
  });

  ws.on('close', () => {
    if (roomName && rooms[roomName]) {
      rooms[roomName] = rooms[roomName].filter(client => client !== ws);
      if (rooms[roomName].length === 0) {
        delete rooms[roomName];
        console.log(`Room ${roomName} closed`);
      } else {
        // Notify the other peer that this one has left
        const otherPeer = rooms[roomName][0];
        if (otherPeer) {
          otherPeer.send(JSON.stringify({ type: 'peerLeft' }));
        }
      }
    }
  });
});

function generateRoomName() {
  return Math.random().toString(36).substring(2, 7).toUpperCase();
}