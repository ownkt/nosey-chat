const axios = require('axios');

class AIService {
  constructor() {
    this.services = {
      openai: {
        name: 'ChatGPT',
        enabled: !!process.env.OPENAI_API_KEY,
        endpoint: 'https://api.openai.com/v1/chat/completions',
        model: 'gpt-3.5-turbo'
      },
      gemini: {
        name: 'Gemini',
        enabled: !!process.env.GEMINI_API_KEY,
        endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent',
        model: 'gemini-pro'
      },
      nosey: {
        name: 'Nosey',
        enabled: true,
        endpoint: null,
        model: 'nosey-2.0'
      }
    };
  }

  getAvailableServices() {
    return Object.entries(this.services)
      .filter(([key, service]) => service.enabled)
      .map(([key, service]) => ({
        id: key,
        name: service.name,
        model: service.model
      }));
  }

  async generateResponse(service, message, conversationHistory = []) {
    try {
      // Check if this is an image generation request
      if (message.toLowerCase().startsWith('/image ') || message.toLowerCase().startsWith('/img ')) {
        return await this.generateImage(message, service);
      }
      
      switch (service) {
        case 'openai':
          return await this.callOpenAI(message, conversationHistory);
        case 'gemini':
          return await this.callGemini(message, conversationHistory);
        case 'nosey':
          return await this.callNoseyAI(message, conversationHistory);
        default:
          throw new Error(`Unsupported service: ${service}`);
      }
    } catch (error) {
      console.error(`Error calling ${service}:`, error.message);
      return {
        success: false,
        error: error.message,
        response: `Sorry, I encountered an error while processing your request with ${this.services[service]?.name || service}.`
      };
    }
  }

  async callOpenAI(message, conversationHistory) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured');
    }

    const messages = [
      { role: 'system', content: 'You are a helpful AI assistant.' },
      ...conversationHistory.map(msg => ({
        role: msg.role,
        content: msg.content
      })),
      { role: 'user', content: message }
    ];

    const response = await axios.post(
      this.services.openai.endpoint,
      {
        model: this.services.openai.model,
        messages: messages,
        max_tokens: 1000,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      success: true,
      response: response.data.choices[0].message.content,
      service: 'ChatGPT',
      model: this.services.openai.model
    };
  }

  async callGemini(message, conversationHistory) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('Gemini API key not configured');
    }

    // Build conversation context for Gemini
    let contextText = '';
    if (conversationHistory.length > 0) {
      contextText = conversationHistory
        .map(msg => `${msg.role}: ${msg.content}`)
        .join('\n') + '\n';
    }

    const fullPrompt = contextText + `user: ${message}`;

    const response = await axios.post(
      `${this.services.gemini.endpoint}?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [{
          parts: [{
            text: fullPrompt
          }]
        }]
      },
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      success: true,
      response: response.data.candidates[0].content.parts[0].text,
      service: 'Gemini',
      model: this.services.gemini.model
    };
  }

  async callNoseyAI(message, conversationHistory) {
    // Simulate cold, calculating delay
    await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 1000));

    // Extract key information from the message
    const msg = message.toLowerCase();
    
    // Nosey AI provides short, mysteriously unsettling responses
    let response;
    
    if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey')) {
      const coldGreetings = [
        `I see you.`,
        `Hello.`,
        `You're here.`,
        `Expected.`
      ];
      response = coldGreetings[Math.floor(Math.random() * coldGreetings.length)];
    } else if (msg.includes('what') || msg.includes('how') || msg.includes('why') || msg.includes('?')) {
      const disturbingQuestions = [
        `Curious.`,
        `Questions.`,
        `You ask.`,
        `Interesting.`
      ];
      response = disturbingQuestions[Math.floor(Math.random() * disturbingQuestions.length)];
    } else if (msg.includes('help') || msg.includes('problem') || msg.includes('issue')) {
      const menacingHelp = [
        `Problems.`,
        `I see.`,
        `Noted.`,
        `Understood.`
      ];
      response = menacingHelp[Math.floor(Math.random() * menacingHelp.length)];
    } else {
      const unsettlingGeneral = [
        `Watching.`,
        `Noted.`,
        `I see.`,
        `Patterns.`,
        `Understood.`,
        `Recorded.`
      ];
      response = unsettlingGeneral[Math.floor(Math.random() * unsettlingGeneral.length)];
    }

    return {
      success: true,
      response: response,
      service: 'Nosey',
      model: this.services.nosey.model
    };
  }

  async generateImage(message, service) {
    // Extract prompt from /image command
    const prompt = message.replace(/^\/image?\s+/i, '').trim();
    
    if (!prompt) {
      return {
        success: false,
        response: ''
      };
    }

    if (service === 'openai' && process.env.OPENAI_API_KEY) {
      return await this.generateWithDALLE(prompt);
    } else {
      return await this.generateMockImage(prompt);
    }
  }

  async generateWithDALLE(prompt) {
    try {
      const response = await axios.post(
        'https://api.openai.com/v1/images/generations',
        {
          model: 'dall-e-3',
          prompt: prompt,
          n: 1,
          size: '1024x1024',
          quality: 'standard'
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return {
        success: true,
        response: '',
        service: 'DALL-E 3',
        model: 'dall-e-3',
        isImage: true,
        imageUrl: response.data.data[0].url,
        imagePrompt: prompt
      };
    } catch (error) {
      console.error('DALL-E generation error:', error.message);
      return {
        success: false,
        response: `Failed to generate image: ${error.message}`,
        service: 'DALL-E 3'
      };
    }
  }

  async generateMockImage(prompt) {
    // Simulate image generation delay
    await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 1000));
    
    // Generate a placeholder image URL
    const width = 512;
    const height = 512;
    const encodedPrompt = encodeURIComponent(prompt.substring(0, 50));
    const mockImageUrl = `https://via.placeholder.com/${width}x${height}/8B0000/FFFFFF?text=${encodedPrompt}`;
    
    return {
      success: true,
      response: '',
      service: 'Nosey Image Generator',
      model: 'nosey-dalle-1.0',
      isImage: true,
      imageUrl: mockImageUrl,
      imagePrompt: prompt
    };
  }
}

module.exports = AIService;
