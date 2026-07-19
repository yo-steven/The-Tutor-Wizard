// Form Type Selection
const typeSelectors = document.querySelectorAll('.type-selector-card');
const contactTypeSelect = document.getElementById('contactType');

// Type selector functionality
typeSelectors.forEach(selector => {
    selector.addEventListener('click', () => {
        // Remove active class from all selectors
        typeSelectors.forEach(s => s.classList.remove('active'));

        // Add active class to clicked selector
        selector.classList.add('active');

        // Update the select dropdown value
        const isQuestion = selector.querySelector('.type-selector-title').textContent.includes('Questions');
        contactTypeSelect.value = isQuestion ? 'questions' : 'tutoring';
    });
});

// Form Validation and Submission
const form = document.querySelector('.wizard-contact-form');
const inputs = form.querySelectorAll('.wizard-form-input');

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    let isValid = true;

    // Validate all inputs
    inputs.forEach(input => {
        if (input.value.trim() === '') {
            isValid = false;
            input.classList.add('invalid');
        } else {
            input.classList.remove('invalid');
        }
    });

    if (!isValid) {
        return;
    }

    // Show loading state
    const submitButton = form.querySelector('.wizard-form-submit');
    const originalText = submitButton.innerHTML;
    submitButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
    submitButton.disabled = true;

    try {
        // Prepare the form data
        const formData = {
            name: document.getElementById('name').value,
            email: document.getElementById('email').value,
            subject: document.getElementById('subject').value,
            message: document.getElementById('message').value,
            contactType: document.getElementById('contactType').value
        };

        // Submit the question to the API
        // to be made, not done yet

        alert("The contact form is not yet finished, please reach us through our socials.")
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Error sending message. Please try again.');
    } finally {
        // Restore button state
        submitButton.innerHTML = originalText;
        submitButton.disabled = false;
    }
});

// Input validation on blur
inputs.forEach(input => {
    input.addEventListener('blur', () => {
        if (input.value.trim() === '') {
            input.classList.add('invalid');
        } else {
            input.classList.remove('invalid');
            input.classList.add('valid');
        }
    });

    // Remove invalid class when user starts typing
    input.addEventListener('input', () => {
        input.classList.remove('invalid');
    });
});

// Initialize button state on page load
updateSubmitButtonState();

// Math Editor Functionality - Simplified Version
document.addEventListener('DOMContentLoaded', function() {
    // Get elements
    const latexInput = document.getElementById('latex-input');
    const renderButton = document.getElementById('render-button');
    const clearButton = document.getElementById('clear-button');
    const mathOutput = document.getElementById('math-output');
    const exampleItems = document.querySelectorAll('.example-item');

    // Function to render the LaTeX equation
    function renderEquation() {
        const latex = latexInput.value.trim();

        if (latex === '') {
            mathOutput.innerHTML = '<span>Your equation will appear here</span>';
            return;
        }

        // Wrap the LaTeX input with delimiters
        mathOutput.innerHTML = `$$${latex}$$`;

        // Tell MathJax to typeset the new content
        if (window.MathJax) {
            MathJax.typeset([mathOutput]);
        }
    }

    // Event listeners
    if (renderButton) {
        renderButton.addEventListener('click', renderEquation);
    }

    if (clearButton) {
        clearButton.addEventListener('click', function() {
            latexInput.value = '';
            mathOutput.innerHTML = '<span>Your equation will appear here</span>';
        });
    }

    // Add real-time rendering with debounce
    if (latexInput) {
        let debounceTimer;
        latexInput.addEventListener('input', function() {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(renderEquation, 500); // 0.5 second delay
        });
    }

    // Example items click handler
    exampleItems.forEach(item => {
        item.addEventListener('click', function() {
            const latex = this.getAttribute('data-latex');
            latexInput.value = latex;
            renderEquation();
        });
    });
});