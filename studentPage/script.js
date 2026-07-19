document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const questionsList = document.getElementById('questionsList');
    const questionsEmptyMessage = document.getElementById('questionsEmptyMessage');
    const questionsStatusBanner = document.getElementById('questionsStatusBanner');
    const questionForm = document.getElementById('questionForm');
    const submitButton = document.getElementById('submitButton');
    const formStatus = document.getElementById('formStatus');
    const questionFormContainer = document.getElementById('questionFormContainer');
    const messageTextarea = document.getElementById('message');
    const questionPreview = document.getElementById('questionPreview');

    // Socket.io connection with error handling
    let socket;
    try {
        if (typeof io !== 'undefined') {
            socket = io();
        } else {
            console.error('Socket.io not available. Waiting for fallback to load...');
            // Wait for the fallback script to load
            window.addEventListener('load', function() {
                if (typeof io !== 'undefined') {
                    socket = io();
                    console.log('Socket.io fallback loaded successfully');
                } else {
                    console.error('Socket.io could not be loaded. Real-time updates will not work.');
                }
            });
        }
    } catch (e) {
        console.error('Error initializing Socket.io:', e);
    }

    // Track questions state
    let approvedQuestions = [];
    let acceptingQuestions = true;

    // Fetch initial questions
    fetchApprovedQuestions();
    
    // Set up form submission
    questionForm.addEventListener('submit', handleQuestionSubmit);
    
    // Set up live preview
    if (messageTextarea) {
        let debounceTimer;
        messageTextarea.addEventListener('input', function() {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                updateQuestionPreview();
            }, 300); // 300ms debounce
        });
    }

    // Socket event listeners
    socket.on('status:acceptingQuestions', (status) => {
        acceptingQuestions = status;
        updateStatusBanner();
    });

    socket.on('student:newApprovedQuestion', (question) => {
        // Add new question to the list
        approvedQuestions.push(question);
        renderQuestions();

        // Highlight the new question
        setTimeout(() => {
            const newQuestionEl = document.querySelector(`.question-item[data-id="${question.id}"]`);
            if (newQuestionEl) {
                newQuestionEl.classList.add('new');
                // Remove highlight after animation completes
                setTimeout(() => {
                    newQuestionEl.classList.remove('new');
                }, 2000);
            }
        }, 100);
    });

    socket.on('student:questionCompleted', (questionId) => {
        // Remove completed question
        approvedQuestions = approvedQuestions.filter(q => q.id !== questionId);
        renderQuestions();
    });

    socket.on('student:questionsReordered', (updatedQuestions) => {
        // Update questions order
        approvedQuestions = updatedQuestions;
        renderQuestions();
    });

    // Functions
    async function fetchApprovedQuestions() {
        try {
            const response = await fetch('/api/questions');
            const data = await response.json();

            if (data.success) {
                approvedQuestions = data.questions;
                renderQuestions();
            }
        } catch (error) {
            console.error('Error fetching questions:', error);
            showError('Failed to load questions. Please refresh the page to try again.');
        }
    }

    function renderQuestions() {
        // Clear current list
        questionsList.innerHTML = '';

        // Show empty message if no questions
        if (approvedQuestions.length === 0) {
            questionsEmptyMessage.style.display = 'block';
            return;
        }

        // Hide empty message
        questionsEmptyMessage.style.display = 'none';

        // Render each question
        approvedQuestions.forEach(question => {
            const questionEl = createQuestionElement(question);
            questionsList.appendChild(questionEl);
        });

        // Process MathJax if present
        if (window.MathJax) {
            MathJax.typeset();
        }
    }

    function createQuestionElement(question) {
        const questionEl = document.createElement('div');
        questionEl.className = 'question-item';
        questionEl.dataset.id = question.id;

        // Format timestamp
        const timestamp = new Date(question.timestamp).toLocaleString();

        // Build question HTML
        questionEl.innerHTML = `
            <div class="question-header">
                <div class="question-subject">${question.subject}</div>
                <div class="question-timestamp">${timestamp}</div>
            </div>
            <div class="question-author">
                <i class="fas fa-user-graduate"></i>
                <span>Asked by ${question.name}</span>
            </div>
            <div class="question-content">$$${question.message}$$</div>
        `;

        // Process MathJax to render LaTeX in the question content
        if (window.MathJax) {
            MathJax.typeset([questionEl.querySelector('.question-content')]);
        }

        return questionEl;
    }

    function updateStatusBanner() {
        if (acceptingQuestions) {
            questionsStatusBanner.classList.remove('closed');
            questionsStatusBanner.innerHTML = `
                <i class="fas fa-check-circle"></i>
                <span>The professor is currently accepting new questions</span>
            `;
        } else {
            questionsStatusBanner.classList.add('closed');
            questionsStatusBanner.innerHTML = `
                <i class="fas fa-times-circle"></i>
                <span>The professor is not currently accepting new questions</span>
            `;
        }
    }

    function showError(message) {
        questionsEmptyMessage.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i>
            <p>${message}</p>
        `;
        questionsEmptyMessage.style.display = 'block';
    }
    
    // Handle form submission
    async function handleQuestionSubmit(e) {
        e.preventDefault();
        
        // Check if accepting questions
        if (!acceptingQuestions) {
            showFormStatus('The professor is not accepting questions at this time.', 'error');
            return;
        }
        
        // Disable submit button
        submitButton.disabled = true;
        
        // Get form data
        const formData = new FormData(questionForm);
        const questionData = {
            name: formData.get('name'),
            email: formData.get('email'),
            subject: formData.get('subject'),
            message: formData.get('message'),
            contactType: formData.get('contactType')
        };
        
        try {
            // Send question to server
            const response = await fetch('/api/question', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(questionData)
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Show success message
                showFormStatus(data.message, 'success');
                // Reset form
                questionForm.reset();
            } else {
                // Show error message
                showFormStatus(data.error, 'error');
            }
        } catch (error) {
            console.error('Error submitting question:', error);
            showFormStatus('An error occurred while submitting your question. Please try again.', 'error');
        } finally {
            // Re-enable submit button
            submitButton.disabled = false;
        }
    }
    
    // Show form status message
    function showFormStatus(message, type) {
        formStatus.textContent = message;
        formStatus.className = 'form-status';
        formStatus.classList.add(type);
        
        // Hide status after 5 seconds if it's a success message
        if (type === 'success') {
            setTimeout(() => {
                formStatus.style.display = 'none';
            }, 5000);
        }
    }
    
    // Update form visibility based on accepting questions status
    function updateStatusBanner() {
        if (acceptingQuestions) {
            questionsStatusBanner.classList.remove('closed');
            questionsStatusBanner.innerHTML = `
                <i class="fas fa-check-circle"></i>
                <span>The professor is currently accepting new questions</span>
            `;
            questionFormContainer.style.display = 'block';
        } else {
            questionsStatusBanner.classList.add('closed');
            questionsStatusBanner.innerHTML = `
                <i class="fas fa-times-circle"></i>
                <span>The professor is not currently accepting new questions</span>
            `;
            questionFormContainer.style.display = 'none';
        }
    }
    
    // Function to update the question preview with LaTeX rendering
    function updateQuestionPreview() {
        if (!messageTextarea || !questionPreview) return;
        
        const content = messageTextarea.value.trim();
        
        if (content === '') {
            questionPreview.innerHTML = '<span>Your formatted question will appear here as you type</span>';
            return;
        }
        
        // Automatically wrap LaTeX in delimiters like in home page
        questionPreview.innerHTML = `$$${content}$$`;
        
        // Process MathJax to render any LaTeX
        if (window.MathJax) {
            MathJax.typeset([questionPreview]);
        }
    }
});