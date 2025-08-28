class MultiAIChat {
    constructor() {
        this.socket = null;
        this.currentService = 'nosey';
        this.isConnected = false;
        this.init();
    }

    init() {
        this.initializeSocket();
        this.bindEvents();
        this.updateConnectionStatus('connecting');
    }

    initializeSocket() {
        this.socket = io();
        
        // Connection events
        this.socket.on('connect', () => {
            this.isConnected = true;
            this.updateConnectionStatus('connected');
            console.log('Connected to server');
        });

        this.socket.on('disconnect', () => {
            this.isConnected = false;
            this.updateConnectionStatus('disconnected');
            console.log('Disconnected from server');
        });

        // Always use Nosey - no service switching

        // Message events
        this.socket.on('user_message', (data) => {
            // Message already displayed when sent
        });

        this.socket.on('ai_response', (data) => {
            this.hideTypingIndicator();
            this.addMessage('ai', data.message, {
                service: data.service,
                model: data.model,
                timestamp: data.timestamp,
                isImage: data.isImage,
                imageUrl: data.imageUrl,
                imagePrompt: data.imagePrompt
            });
        });

        this.socket.on('ai_error', (data) => {
            this.hideTypingIndicator();
            this.addMessage('ai', data.message, {
                service: data.service,
                isError: true,
                timestamp: data.timestamp
            });
        });

        this.socket.on('ai_typing', (data) => {
            this.showTypingIndicator(data.service);
        });

        this.socket.on('ai_typing_stop', () => {
            this.hideTypingIndicator();
        });

        this.socket.on('conversation_cleared', () => {
            this.clearMessages();
        });

        // Error events
        this.socket.on('error', (data) => {
            console.error('Socket error:', data.message);
            this.showError(data.message);
        });
    }

    bindEvents() {
        const messageInput = document.getElementById('messageInput');
        const clearButton = document.getElementById('clearChat');

        // Send message on Enter (without Shift)
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Clear chat
        clearButton.addEventListener('click', () => {
            this.clearConversation();
        });

        // Auto-focus input
        messageInput.focus();
    }

    sendMessage() {
        const messageInput = document.getElementById('messageInput');
        const message = messageInput.value.trim();

        if (!message) return;
        if (!this.isConnected) {
            this.showError('Not connected to server. Please wait...');
            return;
        }

        // Clear input
        messageInput.value = '';

        // Add user message to UI immediately
        this.addMessage('user', message);

        // Hide welcome message if it exists
        this.hideWelcomeMessage();

        // Send to server
        this.socket.emit('chat_message', {
            message: message,
            service: this.currentService
        });
    }

    // Service is always Nosey - no switching allowed

    clearConversation() {
        if (confirm('Are you sure you want to clear the conversation?')) {
            this.socket.emit('clear_conversation');
        }
    }

    addMessage(type, message, options = {}) {
        const messagesContainer = document.getElementById('messagesContainer');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        
        if (type === 'user') {
            messageDiv.textContent = `> ${message}`;
        } else {
            const service = options.service || 'AI';
            const timestamp = this.formatTimestamp(options.timestamp || new Date().toISOString());
            
            if (options.isImage && options.imageUrl) {
                // Handle image messages
                messageDiv.innerHTML = `
                    <div class="text-content">[${service}] ${timestamp}: ${message}</div>
                    <div class="image-content">
                        <img src="${options.imageUrl}" alt="Generated: ${options.imagePrompt || 'AI Generated Image'}" />
                        <div class="image-info">Image URL: ${options.imageUrl}</div>
                    </div>
                `;
            } else {
                messageDiv.textContent = `[${service}] ${timestamp}: ${message}`;
            }
        }
        
        messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();
    }

    showTypingIndicator(service) {
        const typingIndicator = document.getElementById('typingIndicator');
        typingIndicator.textContent = `${this.getServiceName(service)} is typing...`;
        typingIndicator.style.display = 'block';
        this.scrollToBottom();
    }

    hideTypingIndicator() {
        const typingIndicator = document.getElementById('typingIndicator');
        typingIndicator.style.display = 'none';
    }

    hideWelcomeMessage() {
        const welcomeMessage = document.querySelector('.welcome');
        if (welcomeMessage) {
            welcomeMessage.style.display = 'none';
        }
    }

    clearMessages() {
        const messagesContainer = document.getElementById('messagesContainer');
        messagesContainer.innerHTML = '';
    }

    // No service selector needed - always use Nosey

    updateConnectionStatus(status) {
        const statusText = document.getElementById('statusText');
        
        switch (status) {
            case 'connected':
                statusText.textContent = 'Connected';
                break;
            case 'connecting':
                statusText.textContent = 'Connecting...';
                break;
            case 'disconnected':
                statusText.textContent = 'Disconnected';
                break;
        }
    }

    getServiceName(serviceId) {
        return 'Nosey 2.0';
    }

    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: false 
        });
    }

    showError(message) {
        const messagesContainer = document.getElementById('messagesContainer');
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = message;
        
        messagesContainer.appendChild(errorDiv);
        this.scrollToBottom();

        // Remove error after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 5000);
    }

    scrollToBottom() {
        const messagesContainer = document.getElementById('messagesContainer');
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

// Initialize the chat application when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new MultiAIChat();
});
