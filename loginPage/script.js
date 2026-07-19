
document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('adminLoginForm');
    const passwordInput = document.getElementById('password');
    const togglePasswordButton = document.getElementById('togglePassword');
    const loginError = document.getElementById('loginError');

    // Check if already authenticated
    if (localStorage.getItem('adminAuthenticated') === 'true') {
        redirectToAdminDashboard();
    }

    // Toggle password visibility
    if (togglePasswordButton) {
        togglePasswordButton.addEventListener('click', function() {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            
            // Toggle icon
            const icon = togglePasswordButton.querySelector('i');
            icon.classList.toggle('fa-eye');
            icon.classList.toggle('fa-eye-slash');
        });
    }

    // Handle form submission
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            // Clear previous error
            loginError.textContent = '';
            
            const password = passwordInput.value.trim();
            
            if (!password) {
                loginError.textContent = 'Please enter a password';
                return;
            }
            
            try {
                const response = await fetch('/api/admin/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ password })
                });
                
                const data = await response.json();
                
                if (data.success) {
                    // Store authentication status
                    localStorage.setItem('adminAuthenticated', 'true');
                    localStorage.setItem('adminToken', data.token);
                    redirectToAdminDashboard();
                } else {
                    loginError.textContent = data.error || 'Invalid password';
                }
            } catch (error) {
                console.error('Login error:', error);
                loginError.textContent = 'An error occurred during login. Please try again.';
            }
        });
    }

    function redirectToAdminDashboard() {
        window.location.href = '/admin';
    }
});
