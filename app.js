/**
 * DRAFTFLOW - AI PROPOSAL GENERATOR
 * Core Logic and API Integration
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const form = document.getElementById('proposal-form');
    const generateBtn = document.getElementById('generate-btn');
    const outputContainer = document.getElementById('output-container');
    const emptyState = document.getElementById('empty-state');
    const errorState = document.getElementById('error-state');
    const proposalResult = document.getElementById('proposal-result');
    const proposalContent = document.getElementById('proposal-content');
    const copyBtn = document.getElementById('copy-btn');
    const regenerateBtn = document.getElementById('regenerate-btn');

    // Stats for animations
    const revealElements = document.querySelectorAll('.reveal');

    /**
     * Reveal animation on scroll using IntersectionObserver
     */
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // Stagger process cards if applicable
                if (entry.target.classList.contains('process-card')) {
                    const cards = document.querySelectorAll('.process-card');
                    cards.forEach((card, i) => {
                        card.style.transitionDelay = `${i * 0.12}s`;
                        card.classList.add('animate-fade');
                    });
                }
            }
        });
    }, { threshold: 0.1 });

    revealElements.forEach(el => revealObserver.observe(el));

    /**
     * Submit handler for the proposal form
     */
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Log start for transparency
        console.log("Generating proposal...");

        // Get form data
        const formData = {
            bizName: document.getElementById('bizName').value,
            clientName: document.getElementById('clientName').value,
            service: document.getElementById('service').value,
            problem: document.getElementById('problem').value,
            timeline: document.getElementById('timeline').value,
            price: document.getElementById('price').value
        };

        // Set Loading State
        setLoading(true);

        try {
            // Build the system and user prompts
            const systemPrompt = `You are an expert proposal writer for agencies, consultants, and freelancers. You write professional, persuasive project proposals that win clients. 
            
            Write the proposal in this exact format with these exact section headers. Use the client and project details provided. Make it sound specific, confident, and tailored — not generic.

            EXECUTIVE SUMMARY
            [2 paragraphs. Sets the scene. Shows you understand the big picture.]

            UNDERSTANDING YOUR CHALLENGE  
            [1 paragraph. Restate their problem in a way that shows deep understanding.]

            OUR PROPOSED SOLUTION
            [2-3 paragraphs. How you specifically solve it.]

            PROJECT SCOPE
            [5-7 bullet points of specific deliverables.]

            TIMELINE & MILESTONES
            [Format each milestone exactly like this:
            Week 1-2: [milestone name] — [one sentence description]
            Repeat for 3-4 milestones.]

            INVESTMENT
            [Professional framing of the price. 2-3 sentences about value. End with the actual price clearly stated.]

            WHY US
            [2 paragraphs. Confident. Specific. No generic claims.]

            NEXT STEPS
            [1 paragraph. Clear call to action. What happens after they say yes.]

            Rules:
            - Use the actual names, service, and price provided
            - Sound like a seasoned professional wrote this
            - Never use placeholder text or [brackets] in output
            - Keep total length under 800 words
            - No commentary outside the eight sections`;

            const userMessage = `Generate a proposal with these details:
            My business: ${formData.bizName}
            Client name: ${formData.clientName}
            Service: ${formData.service}
            Client's problem: ${formData.problem}
            Timeline: ${formData.timeline}
            Price: ${formData.price}`;

            // Determine if we are running in local development or production (Vercel)
            // If CONFIG is not available (ignored by git on Vercel), we call our serverless proxy
            const isProduction = typeof CONFIG === 'undefined' || !CONFIG.GROQ_KEY;
            
            let data;
            
            if (isProduction) {
                console.log("Production mode: Calling secure serverless proxy...");
                const response = await fetch('/api/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ systemPrompt, userMessage })
                });
                
                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || 'Serverless failure');
                }
                
                data = await response.json();
            } else {
                console.log("Local mode: Calling Groq directly...");
                const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${CONFIG.GROQ_KEY}`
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

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error?.message || 'Groq API failure');
                }
                
                data = await response.json();
            }

            const proposalText = data.choices[0].message.content;

            console.log("Proposal generated successfully.");
            
            // Render the result
            renderProposal(proposalText);
            showState('result');

        } catch (error) {
            console.error("Critical error during generation:", error);
            showState('error');
        } finally {
            setLoading(false);
        }
    });

    /**
     * UI State Management
     */
    function showState(state) {
        emptyState.classList.add('hidden');
        errorState.classList.add('hidden');
        proposalResult.classList.add('hidden');

        if (state === 'empty') emptyState.classList.remove('hidden');
        else if (state === 'error') errorState.classList.remove('hidden');
        else if (state === 'result') proposalResult.classList.remove('hidden');
    }

    function setLoading(isLoading) {
        if (isLoading) {
            generateBtn.disabled = true;
            generateBtn.innerHTML = '<span class="generating-text">Generating...</span>';
            // Clear current proposal for fresh view
            proposalContent.innerHTML = '';
        } else {
            generateBtn.disabled = false;
            generateBtn.innerHTML = '<span class="btn-text">Generate Proposal</span>';
        }
    }

    /**
     * Parse and render proposal sections
     * Improved to handle variable AI formatting (markdown, case, etc.)
     */
    function renderProposal(text) {
        // Log the raw text for debugging in case the UI doesn't look right
        console.log("Raw Response:", text);
        
        // Clear previous
        proposalContent.innerHTML = '';

        const sections = [
            'EXECUTIVE SUMMARY',
            'UNDERSTANDING YOUR CHALLENGE',
            'OUR PROPOSED SOLUTION',
            'PROJECT SCOPE',
            'TIMELINE & MILESTONES',
            'INVESTMENT',
            'WHY US',
            'NEXT STEPS'
        ];

        /**
         * Robust Parsing Logic:
         * We look for the section headers, allowing for optional markdown like ## or ** 
         * and case-insensitive matches.
         */
        let currentText = text;
        const resultSections = [];

        // Identify the position of each header to split the text accurately
        sections.forEach((title, index) => {
            // This regex finds the title even if wrapped in markdown like ## TITLE or **TITLE**
            const regex = new RegExp(`(?:[^a-zA-Z0-9]|^)(${title})(?:[^a-zA-Z0-9]|$)`, 'i');
            const match = currentText.match(regex);
            
            if (match) {
                const startIdx = match.index;
                // We keep track of titles and their start positions
                resultSections.push({ title, startIdx });
            }
        });

        // Sort by occurrence in case AI reordered them (rare but possible)
        resultSections.sort((a, b) => a.startIdx - b.startIdx);

        if (resultSections.length === 0) {
            // Fallback: If no headers match, just show the raw content in a block
            console.warn("Parser failed to find structured headers. Falling back to raw render.");
            createSectionElement("PROPOSAL CONTENT", text);
        } else {
            resultSections.forEach((section, i) => {
                const nextSection = resultSections[i + 1];
                const endIdx = nextSection ? nextSection.startIdx : text.length;
                
                // Extract content between this header and the next
                let content = text.substring(section.startIdx + section.title.length, endIdx).trim();
                
                // Clean up any remaining markdown artifacts from the start of the content (like ## or :)
                content = content.replace(/^[:\s#\*]+/, '').trim();
                
                createSectionElement(section.title, content);
            });
        }

        // Trigger stagger animation for sections
        const blocks = proposalContent.querySelectorAll('.proposal-section');
        blocks.forEach((block, index) => {
            setTimeout(() => {
                block.classList.add('animate');
            }, index * 150); // 0.15s stagger
        });
    }

    function createSectionElement(title, content) {
        const section = document.createElement('div');
        section.className = 'proposal-section';

        const header = document.createElement('div');
        header.className = 'section-header';
        header.innerHTML = `<div class="header-marker"></div><span>${title}</span>`;
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'section-content';

        // Special handling for bullet points and timeline
        if (title === 'PROJECT SCOPE') {
            const list = document.createElement('ul');
            // Clean content from bullet point characters AI might add
            const items = content.split('\n').filter(i => i.trim());
            items.forEach(item => {
                const li = document.createElement('li');
                li.textContent = item.replace(/^[\*\-\d\.\s]+/, '').trim();
                list.appendChild(li);
            });
            contentDiv.appendChild(list);
        } else if (title === 'TIMELINE & MILESTONES') {
            const container = document.createElement('div');
            container.className = 'milestones-container';
            
            const milestones = content.split('\n').filter(m => m.trim());
            milestones.forEach(m => {
                const parts = m.split(':');
                if (parts.length >= 2) {
                    const time = parts[0].trim();
                    const desc = parts.slice(1).join(':').trim();
                    
                    const mItem = document.createElement('div');
                    mItem.className = 'milestone-item';
                    mItem.innerHTML = `
                        <div class="milestone-visual"><div class="visual-line"><div class="visual-dot"></div></div></div>
                        <div class="milestone-details">
                            <div class="milestone-label">${time}</div>
                            <div class="milestone-desc">${desc}</div>
                        </div>
                    `;
                    container.appendChild(mItem);
                } else {
                    // Fallback for unexpected formatting
                    const p = document.createElement('p');
                    p.textContent = m;
                    container.appendChild(p);
                }
            });
            contentDiv.appendChild(container);
        } else {
            // Standard text blocks
            content.split('\n\n').forEach(para => {
                if (para.trim()) {
                    const p = document.createElement('p');
                    p.textContent = para.trim();
                    contentDiv.appendChild(p);
                }
            });
        }

        section.appendChild(header);
        section.appendChild(contentDiv);
        proposalContent.appendChild(section);
    }

    /**
     * Clipboard Functionality
     */
    copyBtn.addEventListener('click', () => {
        const text = proposalContent.innerText;
        navigator.clipboard.writeText(text).then(() => {
            const originalText = copyBtn.innerText;
            copyBtn.innerText = 'Copied!';
            copyBtn.style.background = 'var(--ink)';
            copyBtn.style.color = 'var(--bg)';
            setTimeout(() => {
                copyBtn.innerText = originalText;
                copyBtn.style.background = 'var(--accent)';
                copyBtn.style.color = '#0F1117';
            }, 2000);
        });
    });

    /**
     * Regenerate Functionality
     */
    regenerateBtn.addEventListener('click', () => {
        // Trigger the form submit again
        form.dispatchEvent(new Event('submit'));
        // Scroll back to output
        outputContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    /**
     * Ripple logic for buttons
     */
    document.querySelectorAll('.ripple-trigger').forEach(btn => {
        btn.addEventListener('mousedown', function(e) {
            const rect = this.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const ripple = document.createElement('span');
            ripple.style.left = `${x}px`;
            ripple.style.top = `${y}px`;
            ripple.classList.add('ripple-element');
            
            // Note: Ripple CSS would need to be added to style.css for this effect
            // For now, it's a structural placeholder for "premium feel"
            this.appendChild(ripple);
            
            setTimeout(() => ripple.remove(), 600);
        });
    });
});
