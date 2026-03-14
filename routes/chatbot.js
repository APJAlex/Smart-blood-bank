const express = require('express');
const router = express.Router();

// Initialize OpenAI - handle missing API key gracefully
let openai = null;
let openaiAvailable = false;

try {
    if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'sk-your-api-key-here') {
        const OpenAI = require('openai');
        openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });
        openaiAvailable = true;
        console.log('✅ OpenAI API initialized');
    } else {
        console.log('⚠️  OpenAI API key not configured - using mock responses');
        openaiAvailable = false;
    }
} catch (error) {
    console.warn('⚠️  OpenAI initialization warning:', error.message);
    openaiAvailable = false;
}

// Blood bank context for the bot
const BLOOD_BANK_CONTEXT = `You are a helpful Blood Bank Assistant for a Smart Blood Bank Management System. 
You help users with:
1. Blood donation information and procedures
2. Blood type compatibility and information
3. Emergency blood requests
4. Hospital locations and blood availability
5. Health and safety related to blood donation
6. General FAQs about the blood banking system

When users ask:
- About blood types: Explain compatibility (O+ is universal donor, O- is universal recipient, etc.)
- About donation: Mention eligibility (18-65 years, weight >50kg, no recent illness)
- About requests: Guide them to use the "Request Blood" tab in dashboard
- About hospitals: Suggest using "Find Hospitals" feature with location
- About emergencies: Advise them to call local hospital or blood bank directly

Be empathetic, professional, and concise. Always prioritize user safety.`;

// Store conversation history (in production, use database)
const conversationHistory = {};

// Chat endpoint
router.post('/chat', async (req, res) => {
    try {
        const { message, userId } = req.body;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        if (!userId) {
            return res.status(400).json({ error: 'User ID is required' });
        }

        // Initialize user conversation history if doesn't exist
        if (!conversationHistory[userId]) {
            conversationHistory[userId] = [];
        }

        // Add user message to history
        conversationHistory[userId].push({
            role: 'user',
            content: message
        });

        let botResponse = '';

        // If OpenAI is available, use it. Otherwise, provide smart mock responses
        if (openaiAvailable && openai) {
            try {
                // Prepare messages for OpenAI
                const messages = [
                    {
                        role: 'system',
                        content: BLOOD_BANK_CONTEXT
                    },
                    ...conversationHistory[userId]
                ];

                // Call OpenAI API
                const response = await openai.chat.completions.create({
                    model: 'gpt-3.5-turbo',
                    messages: messages,
                    temperature: 0.7,
                    max_tokens: 500
                });

                botResponse = response.choices[0].message.content;
            } catch (apiError) {
                console.error('OpenAI API Error:', apiError.message);
                botResponse = getMockResponse(message);
            }
        } else {
            // Provide mock response when API key is not configured
            botResponse = getMockResponse(message);
        }

        // Add bot response to history
        conversationHistory[userId].push({
            role: 'assistant',
            content: botResponse
        });

        // Keep only last 20 messages for context
        if (conversationHistory[userId].length > 40) {
            conversationHistory[userId] = conversationHistory[userId].slice(-40);
        }

        res.json({
            success: true,
            message: botResponse,
            timestamp: new Date()
        });

    } catch (error) {
        console.error('Chatbot Error:', error.message);
        res.status(500).json({
            error: 'Failed to get response from chatbot',
            details: error.message
        });
    }
});

// Mock response function for when API is not available
function getMockResponse(message) {
    const lowerMessage = message.toLowerCase();
    
    const mockResponses = {
        'blood type': 'There are 8 main blood types: O+, O-, A+, A-, B+, B-, AB+, and AB-. O+ is the universal donor, while AB- is the universal recipient. Would you like to know more about compatibility?',
        'donate': 'To donate blood, you should be: 18-65 years old, weigh at least 50kg, and be in good health. You can register your donation through the "Donate Blood" tab in the dashboard.',
        'request': 'To request blood, use the "Request Blood" tab and select the blood type and quantity needed. The system will search for available blood in our inventory.',
        'hospital': 'Use the "Find Hospitals" tab to search for nearby hospitals. Enter your location and we\'ll show you hospitals with available blood types.',
        'emergency': 'For emergencies, please contact your local hospital or blood bank directly. You can use our "Find Hospitals" feature to locate the nearest facility.',
        'faq': 'I can help you with: blood type information, donation eligibility, blood requests, hospital locations, and general FAQs. What would you like to know?',
        'help': '👋 I can assist you with: 📌 Blood type information & compatibility, 💉 Donation eligibility & procedures, 🩸 Emergency blood requests, 🏥 Hospital locations, and general FAQs. What can I help you with?'
    };

    // Check if message contains any keywords
    for (const [key, response] of Object.entries(mockResponses)) {
        if (lowerMessage.includes(key)) {
            return response;
        }
    }

    // Default response
    return '👋 I\'m your Blood Bank Assistant! I can help you with blood type information, donation procedures, blood requests, hospital locations, and more. What would you like to know? (Note: OpenAI API is not configured for AI responses, but I can still help with common questions!)';
}

// Clear conversation history endpoint (optional)
router.post('/clear-history', (req, res) => {
    try {
        const { userId } = req.body;
        if (userId && conversationHistory[userId]) {
            delete conversationHistory[userId];
        }
        res.json({ success: true, message: 'Conversation history cleared' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Health check endpoint
router.get('/status', (req, res) => {
    res.json({
        status: 'Chatbot service is running',
        apiKey: process.env.OPENAI_API_KEY ? 'Configured ✅' : 'Missing ❌',
        timestamp: new Date()
    });
});

module.exports = router;
