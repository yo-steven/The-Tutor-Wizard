document.addEventListener('DOMContentLoaded', function() {
    // Check authentication
    if (!localStorage.getItem('adminAuthenticated')) {
        window.location.href = '/admin/login';
        return;
    }
    
    // Safely get DOM Elements with error handling
    function safeGetElement(id) {
        const element = document.getElementById(id);
        if (!element) {
            console.warn(`Element with ID '${id}' not found`);
        }
        return element;
    }
    
    // DOM Elements
    const acceptQuestionsToggle = safeGetElement('acceptQuestionsToggle');
    const pendingCountEl = safeGetElement('pendingCount');
    const approvedCountEl = safeGetElement('approvedCount');
    const draftQuestionsEl = safeGetElement('draftQuestions');
    const approvedQuestionsEl = safeGetElement('approvedQuestions');
    const confirmModal = safeGetElement('confirmModal');
    const confirmMessage = safeGetElement('confirmMessage');
    const confirmCancel = safeGetElement('confirmCancel');
    const confirmOk = safeGetElement('confirmOk');

    // State variables
    let acceptingQuestions = true;
    let pendingQuestions = [];
    let approvedQuestions = [];
    let currentConfirmAction = null;

    // Initialize Socket.io connection if available
    let socket;
    
    if (typeof io !== 'undefined') {
        socket = io();
        // Authenticate as admin
        socket.emit('admin:auth');
    } else {
        console.error('Socket.io not loaded. Real-time functionality will not work.');
    }

    // Socket event listeners
    socket.on('connect', () => {
        console.log('Connected to server');
        // Request initial data
        socket.emit('admin:requestData');
    });

    socket.on('admin:initialData', (data) => {
        // Load initial data from server
        acceptingQuestions = data.acceptingQuestions;
        pendingQuestions = data.pendingQuestions;
        approvedQuestions = data.approvedQuestions;

        // Update UI
        acceptQuestionsToggle.checked = acceptingQuestions;
        updateQuestionsDisplay();
    });

    socket.on('admin:newQuestion', (question) => {
        // Add new question to pending list
        pendingQuestions.unshift(question);
        updateQuestionsDisplay();
    });

    socket.on('admin:questionApproved', (data) => {
        // Move question from pending to approved
        pendingQuestions = pendingQuestions.filter(q => q.id !== data.questionId);
        approvedQuestions.push(data.question);
        updateQuestionsDisplay();
    });

    socket.on('admin:questionDeleted', (questionId) => {
        // Remove question from pending list
        pendingQuestions = pendingQuestions.filter(q => q.id !== questionId);
        updateQuestionsDisplay();
    });

    socket.on('admin:questionCompleted', (questionId) => {
        // Remove question from approved list
        approvedQuestions = approvedQuestions.filter(q => q.id !== questionId);
        updateQuestionsDisplay();
    });

    socket.on('admin:questionsReordered', (newApprovedQuestions) => {
        // Update approved questions order
        approvedQuestions = newApprovedQuestions;
        updateQuestionsDisplay();
    });

    // UI Event Listeners
    acceptQuestionsToggle.addEventListener('change', function() {
        acceptingQuestions = this.checked;
        socket.emit('admin:toggleAcceptingQuestions', acceptingQuestions);
    });

    confirmCancel.addEventListener('click', function() {
        closeConfirmModal();
    });

    confirmOk.addEventListener('click', function() {
        if (currentConfirmAction) {
            currentConfirmAction.callback();
        }
        closeConfirmModal();
    });

    // Initialize native drag and drop
    function initDragAndDrop() {
        // Make sure the approved questions container exists and is accessible
        if (!approvedQuestionsEl || typeof approvedQuestionsEl.addEventListener !== 'function') {
            console.log('Approved questions container not ready for drag and drop');
            return;
        }
        
        let draggedItem = null;
        let placeholder = null;
        
        // Function to make cards draggable
        function setupDraggableCards() {
            // Check if the container exists first
            if (!approvedQuestionsEl) return;
            
            const cards = approvedQuestionsEl.querySelectorAll('.question-card');
            
            cards.forEach(card => {
                // Set draggable attribute
                card.setAttribute('draggable', 'true');
                
                // Attach drag event listeners
                card.addEventListener('dragstart', handleDragStart);
                card.addEventListener('dragend', handleDragEnd);
            });
            
            // Container events
            approvedQuestionsEl.addEventListener('dragover', handleDragOver);
            approvedQuestionsEl.addEventListener('dragenter', handleDragEnter);
            approvedQuestionsEl.addEventListener('dragleave', handleDragLeave);
            approvedQuestionsEl.addEventListener('drop', handleDrop);
        }
        
        // Handle drag start
        function handleDragStart(e) {
            draggedItem = this;
            this.classList.add('dragging');
            
            // Create placeholder
            placeholder = document.createElement('div');
            placeholder.className = 'question-card placeholder';
            placeholder.style.height = `${this.offsetHeight}px`;
            placeholder.style.opacity = '0.4';
            placeholder.style.background = 'rgba(157, 78, 221, 0.1)';
            placeholder.style.borderRadius = 'var(--border-radius)';
            placeholder.style.margin = '1rem 0';
            
            // Set required dataTransfer data
            e.dataTransfer.setData('text/plain', ''); // Required for Firefox
            e.dataTransfer.effectAllowed = 'move';
            
            // Use a custom ghost image for better visual feedback
            // Remove after a small delay so the card doesn't disappear instantly
            setTimeout(() => {
                this.style.opacity = '0.4';
            }, 0);
        }
        
        // Handle drag over
        function handleDragOver(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            
            // Get the element under the cursor
            const cardUnderCursor = getCardUnderCursor(e.clientY);
            
            if (cardUnderCursor && cardUnderCursor !== draggedItem) {
                // Only insert placeholder if we have a valid target
                if (!approvedQuestionsEl.contains(placeholder)) {
                    approvedQuestionsEl.insertBefore(placeholder, cardUnderCursor);
                } else if (cardUnderCursor !== placeholder.nextSibling) {
                    approvedQuestionsEl.insertBefore(placeholder, cardUnderCursor);
                }
            }
        }
        
        // Handle drag enter
        function handleDragEnter(e) {
            e.preventDefault();
        }
        
        // Handle drag leave
        function handleDragLeave(e) {
            // Only remove placeholder if we're leaving the container
            if (e.target === approvedQuestionsEl) {
                if (placeholder && placeholder.parentNode) {
                    placeholder.parentNode.removeChild(placeholder);
                }
            }
        }
        
        // Handle drop
        function handleDrop(e) {
            e.preventDefault();
            
            // Replace placeholder with dragged item
            if (placeholder && placeholder.parentNode) {
                placeholder.parentNode.replaceChild(draggedItem, placeholder);
                
                // Get new order and update server
                updateQuestionOrder();
            }
        }
        
        // Handle drag end
        function handleDragEnd() {
            this.classList.remove('dragging');
            this.style.opacity = '1';
            
            // Remove placeholder if it still exists
            if (placeholder && placeholder.parentNode) {
                placeholder.parentNode.removeChild(placeholder);
            }
            
            draggedItem = null;
            placeholder = null;
        }
        
        // Helper to find card under cursor
        function getCardUnderCursor(y) {
            const cards = [...approvedQuestionsEl.querySelectorAll('.question-card:not(.dragging)')];
            
            return cards.reduce((closest, card) => {
                const box = card.getBoundingClientRect();
                const offset = y - box.top - box.height / 2;
                
                // If we're above a card and it's closer than the previous closest
                if (offset < 0 && offset > closest.offset) {
                    return { offset, element: card };
                } else {
                    return closest;
                }
            }, { offset: Number.NEGATIVE_INFINITY }).element;
        }
        
        // Update question order in the server
        function updateQuestionOrder() {
            const questionElements = approvedQuestionsEl.querySelectorAll('.question-card');
            const newOrder = Array.from(questionElements).map(el => el.dataset.id);
            
            // Reorder approvedQuestions array
            approvedQuestions = newOrder.map(id => 
                approvedQuestions.find(q => q.id === id)
            );
            
            // Emit to server
            socket.emit('admin:reorderQuestions', approvedQuestions);
        }
        
        // Initialize
        setupDraggableCards();
    }
    
    // Add CSS for drag animation
    const style = document.createElement('style');
    style.textContent = `
        .question-card.dragging {
            cursor: grabbing;
            transform: scale(1.02);
            box-shadow: 0 10px 20px rgba(0, 0, 0, 0.2);
            transition: transform 0.1s;
        }
        
        .question-card {
            transition: transform 0.2s, box-shadow 0.2s, opacity 0.2s;
        }
    `;
    document.head.appendChild(style);

    // Functions
    function updateQuestionsDisplay() {
        // Update counters
        pendingCountEl.textContent = pendingQuestions.length;
        approvedCountEl.textContent = approvedQuestions.length;

        // Clear containers
        draftQuestionsEl.innerHTML = '';
        approvedQuestionsEl.innerHTML = '';

        // Populate pending questions
        pendingQuestions.forEach(question => {
            draftQuestionsEl.appendChild(createQuestionCard(question, 'pending'));
        });

        // Populate approved questions
        approvedQuestions.forEach(question => {
            approvedQuestionsEl.appendChild(createQuestionCard(question, 'approved'));
        });
        
        // Initialize drag and drop for approved questions
        initDragAndDrop();
        
        // Process MathJax if present - ensure complete rendering
        if (window.MathJax) {
            MathJax.typesetPromise([draftQuestionsEl, approvedQuestionsEl]).catch(err => {
                console.error("Error rendering math:", err);
            });
        }
    }

    function createQuestionCard(question, type) {
        const card = document.createElement('div');
        card.className = 'question-card';
        card.dataset.id = question.id;

        // Add drag handle for approved questions
        let dragHandle = '';
        if (type === 'approved') {
            dragHandle = `
                <div class="question-drag-handle">
                    <i class="fas fa-grip-lines"></i>
                </div>
            `;
        }

        // Format time
        const timestamp = new Date(question.timestamp).toLocaleString();

        // Build card HTML
        card.innerHTML = `
            ${dragHandle}
            <div class="question-card-header">
                <div class="question-card-subject">${question.subject}</div>
                <div class="question-card-timestamp">${timestamp}</div>
            </div>
            <div class="question-card-student">
                <i class="fas fa-user-graduate"></i>
                <span>${question.name} (${question.email})</span>
            </div>
            <div class="question-card-content">$$${question.message}$$</div>
            <div class="question-card-actions">
                ${type === 'pending' ? `
                    <button class="question-card-button approve" data-id="${question.id}">
                        <i class="fas fa-check"></i> Approve
                    </button>
                    <button class="question-card-button delete" data-id="${question.id}">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                ` : `
                    <button class="question-card-button complete" data-id="${question.id}">
                        <i class="fas fa-check-double"></i> Mark Complete
                    </button>
                `}
            </div>
        `;

        // Add event listeners
        if (type === 'pending') {
            card.querySelector('.approve').addEventListener('click', function(e) {
                e.stopPropagation();
                const questionId = this.dataset.id;
                showConfirmModal(
                    'Are you sure you want to approve this question?',
                    () => approveQuestion(questionId)
                );
            });

            card.querySelector('.delete').addEventListener('click', function(e) {
                e.stopPropagation();
                const questionId = this.dataset.id;
                showConfirmModal(
                    'Are you sure you want to delete this question? This cannot be undone.',
                    () => deleteQuestion(questionId)
                );
            });
        } else {
            card.querySelector('.complete').addEventListener('click', function(e) {
                e.stopPropagation();
                const questionId = this.dataset.id;
                showConfirmModal(
                    'Are you sure you want to mark this question as complete? It will be removed from the list.',
                    () => completeQuestion(questionId)
                );
            });
        }

        return card;
    }

    function showConfirmModal(message, callback) {
        confirmMessage.textContent = message;
        currentConfirmAction = { callback };
        confirmModal.classList.add('show');
    }

    function closeConfirmModal() {
        confirmModal.classList.remove('show');
        currentConfirmAction = null;
    }

    function approveQuestion(questionId) {
        const question = pendingQuestions.find(q => q.id === questionId);
        if (question) {
            socket.emit('admin:approveQuestion', { questionId, question });
        }
    }

    function deleteQuestion(questionId) {
        socket.emit('admin:deleteQuestion', questionId);
    }

    function completeQuestion(questionId) {
        socket.emit('admin:completeQuestion', questionId);
    }

    // Close modal if clicking outside
    window.addEventListener('click', function(e) {
        if (e.target === confirmModal) {
            closeConfirmModal();
        }
    });
    
    // Add logout functionality
    function addLogoutButton() {
        const adminTitle = document.querySelector('.admin-title');
        if (adminTitle) {
            const logoutButton = document.createElement('button');
            logoutButton.className = 'admin-logout-button';
            logoutButton.innerHTML = '<i class="fas fa-sign-out-alt"></i> Logout';
            logoutButton.style.marginLeft = '20px';
            logoutButton.style.background = 'var(--danger-red)';
            logoutButton.style.border = 'none';
            logoutButton.style.color = 'white';
            logoutButton.style.padding = '8px 16px';
            logoutButton.style.borderRadius = '4px';
            logoutButton.style.cursor = 'pointer';
            
            logoutButton.addEventListener('click', function() {
                // Clear authentication data
                localStorage.removeItem('adminAuthenticated');
                localStorage.removeItem('adminToken');
                // Redirect to login
                window.location.href = '/admin/login';
            });
            
            adminTitle.parentNode.insertBefore(logoutButton, adminTitle.nextSibling);
        }
    }
    
    // Execute logout button creation
    addLogoutButton();
});