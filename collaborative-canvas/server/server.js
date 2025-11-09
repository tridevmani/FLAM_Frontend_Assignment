const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Serve static files from the client directory
app.use(express.static(path.join(__dirname, '../client')));

// Store active users and drawing history
const users = new Map();
const drawingHistory = [];

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);
  
  // Assign a random color to each user
  const userColor = '#' + Math.floor(Math.random() * 16777215).toString(16);
  users.set(socket.id, { id: socket.id, color: userColor });
  
  // Send current users and history to the new user
  socket.emit('init', {
    users: Array.from(users.values()),
    history: drawingHistory,
    userId: socket.id,
    userColor
  });
  
  // Notify other users about the new user
  socket.broadcast.emit('userConnected', {
    id: socket.id,
    color: userColor
  });
  
  // Handle drawing events
  socket.on('draw', (data) => {
    // Add to history
    drawingHistory.push({
      ...data,
      userId: socket.id,
      timestamp: Date.now()
    });
    
    // Broadcast to all other users
    socket.broadcast.emit('draw', {
      ...data,
      userId: socket.id
    });
  });
  
  // Handle cursor movement
  socket.on('cursorMove', (position) => {
    if (users.has(socket.id)) {
      users.get(socket.id).position = position;
      socket.broadcast.emit('userCursorMove', {
        userId: socket.id,
        position
      });
    }
  });
  
  // Handle disconnection
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    users.delete(socket.id);
    io.emit('userDisconnected', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
