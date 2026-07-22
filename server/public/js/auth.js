// Base URL of your API
const API_BASE = '/api';

// Globally accessible user state
window.currentUser = null;

// Cookie syncing helpers
const setTokenCookie = (token) => {
    document.cookie = `token=${token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax;`;
};

const clearTokenCookie = () => {
    document.cookie = "token=; path=/; max-age=0; SameSite=Lax;";
};

// ============================================
// 1. Check authentication status on page load
// ============================================
const initAuth = () => {
    let token = localStorage.getItem('token');

    // Sync token from window.token (passed by server EJS)
    if (!token && typeof window.token !== 'undefined' && window.token) {
        token = window.token;
        localStorage.setItem('token', token);
    }

    // Sync token from document.cookie fallback
    if (!token) {
        const match = document.cookie.match(new RegExp('(^| )token=([^;]+)'));
        if (match) {
            token = match[2];
            localStorage.setItem('token', token);
        }
    }

    if (token) {
        // Verify token and fetch user
        fetch(`${API_BASE}/users/me`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        })
        .then(res => {
            if (!res.ok) {
                // If 401 or invalid, clear token
                localStorage.removeItem('token');
                clearTokenCookie();
                throw new Error('Invalid token');
            }
            return res.json();
        })
        .then(data => {
            if (data.success && data.user) {
                window.currentUser = data.user;
                // Sync cookie just in case it expired or got deleted
                setTokenCookie(token);
                // Show logged-in UI
                showLoggedInUI(data.user);
                
                // Dispatch custom event for page-specific scripts to know user loaded
                document.dispatchEvent(new CustomEvent('auth-loaded', { detail: data.user }));
            } else {
                localStorage.removeItem('token');
                clearTokenCookie();
                showLoggedOutUI();
            }
        })
        .catch(err => {
            console.error('Auth error:', err);
            localStorage.removeItem('token');
            clearTokenCookie();
            showLoggedOutUI();
            document.dispatchEvent(new CustomEvent('auth-failed'));
        });
    } else {
        showLoggedOutUI();
        document.dispatchEvent(new CustomEvent('auth-failed'));
    }
};

document.addEventListener('DOMContentLoaded', () => {
    initAuth();
    setupLoginForm();
    setupRegisterForm();
    setupLogoutButton();
});

// ============================================
// 2. UI Helpers
// ============================================
function showLoggedInUI(user) {
    const authBtns = document.getElementById('auth-buttons');
    const userGreet = document.getElementById('user-greeting');
    const userNameSpan = document.getElementById('user-name');
    const navDashboardLink = document.getElementById('nav-dashboard-link');

    if (authBtns) authBtns.style.setProperty('display', 'none', 'important');
    if (userGreet) userGreet.style.setProperty('display', 'flex', 'important');
    if (userNameSpan) userNameSpan.textContent = user.name;
    if (navDashboardLink) navDashboardLink.style.setProperty('display', 'block', 'important');
}

function showLoggedOutUI() {
    const authBtns = document.getElementById('auth-buttons');
    const userGreet = document.getElementById('user-greeting');
    const navDashboardLink = document.getElementById('nav-dashboard-link');

    if (authBtns) authBtns.style.setProperty('display', 'flex', 'important');
    if (userGreet) userGreet.style.setProperty('display', 'none', 'important');
    if (navDashboardLink) navDashboardLink.style.setProperty('display', 'none', 'important');
}

// ============================================
// 3. Login Form Handler
// ============================================
function setupLoginForm() {
    const loginForm = document.getElementById('loginForm');
    if (!loginForm) return;

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        const errorDiv = document.getElementById('loginError');

        if (errorDiv) {
            errorDiv.style.display = 'none';
            errorDiv.textContent = '';
        }

        try {
            const response = await fetch(`${API_BASE}/users/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (!response.ok) {
                if (errorDiv) {
                    errorDiv.textContent = data.message || 'Login failed. Please check credentials.';
                    errorDiv.style.display = 'block';
                }
                return;
            }

            // Save token and sync cookie, then redirect to dashboard
            localStorage.setItem('token', data.token);
            setTokenCookie(data.token);
            window.location.href = '/dashboard'; 

        } catch (err) {
            console.error('Login error:', err);
            if (errorDiv) {
                errorDiv.textContent = 'Network connection failed. Please try again.';
                errorDiv.style.display = 'block';
            }
        }
    });
}

// ============================================
// 4. Register Form Handler
// ============================================
function setupRegisterForm() {
    const registerForm = document.getElementById('registerForm');
    if (!registerForm) return;

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = document.getElementById('registerName').value;
        const email = document.getElementById('registerEmail').value;
        const password = document.getElementById('registerPassword').value;
        const errorDiv = document.getElementById('registerError');

        if (errorDiv) {
            errorDiv.style.display = 'none';
            errorDiv.textContent = '';
        }

        try {
            // Registering directly as user role by default
            const response = await fetch(`${API_BASE}/users/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password })
            });

            const data = await response.json();

            if (!response.ok) {
                if (errorDiv) {
                    errorDiv.textContent = data.message || 'Registration failed. Try a different email.';
                    errorDiv.style.display = 'block';
                }
                return;
            }

            // On success, save token and sync cookie, then redirect to dashboard
            localStorage.setItem('token', data.token);
            setTokenCookie(data.token);
            window.location.href = '/dashboard';

        } catch (err) {
            console.error('Register error:', err);
            if (errorDiv) {
                errorDiv.textContent = 'Network connection failed. Please try again.';
                errorDiv.style.display = 'block';
            }
        }
    });
}

// ============================================
// 5. Logout Handler
// ============================================
function setupLogoutButton() {
    const logoutBtn = document.getElementById('logout-btn');
    if (!logoutBtn) return;

    logoutBtn.addEventListener('click', () => {
        // Clear local storage and cookies client-side immediately
        localStorage.removeItem('token');
        clearTokenCookie();
    });
}