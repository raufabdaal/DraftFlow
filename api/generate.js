/**
 * VERCEL SERVERLESS FUNCTION: api/generate
 * This function acts as a secure proxy to Groq.
 * It protects your GROQ_KEY by keeping it on the server.
 */

export default async function handler(request, response) {
    // Check if the request is a POST
    if (request.method !== 'POST') {
        return response.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { systemPrompt, userMessage } = request.body;

        // The key is read from Vercel Environment Variables
        const apiKey = process.env.GROQ_KEY;

        if (!apiKey) {
            throw new Error('GROQ_KEY is not configured on the server.');
        }

        const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userMessage }
                ],
                temperature: 0.6
            })
        });

        if (!groqResponse.ok) {
            const error = await groqResponse.json();
            throw new Error(error.error?.message || 'Groq API failure');
        }

        const data = await groqResponse.json();
        return response.status(200).json(data);

    } catch (error) {
        console.error('Serverless Error:', error);
        return response.status(500).json({ error: error.message });
    }
}
