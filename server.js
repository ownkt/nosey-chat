require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const cors = require('cors');
const AIService = require('./services/aiService');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;
const aiService = new AIService();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Store conversation history for each socket connection
const conversations = new Map();

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/services', (req, res) => {
  res.json({
    success: true,
    services: aiService.getAvailableServices()
  });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);
  
  // Initialize conversation history for this socket
  conversations.set(socket.id, []);
  
  // Send available AI services to the client
  socket.emit('services', aiService.getAvailableServices());
  
  // Handle chat messages
  socket.on('chat_message', async (data) => {
    const { message, service = 'mock' } = data;
    
    if (!message || !message.trim()) {
      socket.emit('error', { message: 'Message cannot be empty' });
      return;
    }
    
    try {
      // Get conversation history for this socket
      const conversationHistory = conversations.get(socket.id) || [];
      
      // Add user message to history
      conversationHistory.push({
        role: 'user',
        content: message,
        timestamp: new Date().toISOString()
      });
      
      // Emit user message to client
      socket.emit('user_message', {
        message: message,
        timestamp: new Date().toISOString()
      });
      
      // Show typing indicator
      socket.emit('ai_typing', { service: service });
      
      // Generate AI response
      const aiResponse = await aiService.generateResponse(service, message, conversationHistory);
      
      // Hide typing indicator
      socket.emit('ai_typing_stop', { service: service });
      
      if (aiResponse.success) {
        // Add AI response to history
        conversationHistory.push({
          role: 'assistant',
          content: aiResponse.response,
          timestamp: new Date().toISOString(),
          service: aiResponse.service,
          model: aiResponse.model
        });
        
        // Update conversation history
        conversations.set(socket.id, conversationHistory);
        
        // Send AI response to client
        socket.emit('ai_response', {
          message: aiResponse.response,
          service: aiResponse.service,
          model: aiResponse.model,
          timestamp: new Date().toISOString(),
          isImage: aiResponse.isImage,
          imageUrl: aiResponse.imageUrl,
          imagePrompt: aiResponse.imagePrompt
        });
      } else {
        // Send error response
        socket.emit('ai_error', {
          message: aiResponse.response,
          error: aiResponse.error,
          service: service,
          timestamp: new Date().toISOString()
        });
      }
      
    } catch (error) {
      console.error('Error processing chat message:', error);
      socket.emit('ai_error', {
        message: 'Sorry, I encountered an unexpected error. Please try again.',
        error: error.message,
        service: service,
        timestamp: new Date().toISOString()
      });
    }
  });
  
  // Handle service change
  socket.on('change_service', (data) => {
    const { service } = data;
    const availableServices = aiService.getAvailableServices();
    const serviceExists = availableServices.some(s => s.id === service);
    
    if (serviceExists) {
      socket.emit('service_changed', { service: service });
    } else {
      socket.emit('error', { message: `Service '${service}' is not available` });
    }
  });
  
  // Handle conversation history request
  socket.on('get_history', () => {
    const history = conversations.get(socket.id) || [];
    socket.emit('conversation_history', { history: history });
  });
  
  // Handle clear conversation
  socket.on('clear_conversation', () => {
    conversations.set(socket.id, []);
    socket.emit('conversation_cleared');
  });
  
  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    conversations.delete(socket.id);
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!'
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`👁️  Nosey Chat Server running on port ${PORT}`);
  console.log(`🌐 Open your browser to: http://localhost:${PORT}`);
  console.log(`🤖 Nosey 2.0 is watching...`);
  console.log(`📝 Ready to share with friends!`);
});
