// Dashboard dynamic operations script
const API_BASE = '/api';

const getToken = () => {
    let token = window.token || localStorage.getItem('token');
    if (token && !localStorage.getItem('token')) {
        localStorage.setItem('token', token);
    }
    return token;
};

// Quill instance
let quill;
// User's own posts list
let userPosts = [];

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Quill Editor
    if (document.getElementById('editor-container')) {
        quill = new Quill('#editor-container', {
            theme: 'snow',
            placeholder: 'Draft your story content here...',
            modules: {
                toolbar: [
                    [{ 'header': [1, 2, 3, false] }],
                    ['bold', 'italic', 'underline', 'strike'],
                    ['blockquote', 'code-block'],
                    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                    [{ 'color': [] }, { 'background': [] }],
                    ['link', 'clean']
                ]
            }
        });
    }

    // 2. Auth checks
    const token = getToken();
    if (!token) {
        window.location.href = '/';
        return;
    }

    // Check if window.currentUser is already populated by auth.js
    if (window.currentUser) {
        setupDashboard(window.currentUser);
    } else {
        // Wait for auth-loaded event
        document.addEventListener('auth-loaded', (e) => {
            setupDashboard(e.detail);
        });
        document.addEventListener('auth-failed', () => {
            window.location.href = '/';
        });
    }

    // Set up form listeners
    setupUploadHandlers();
    setupPostForm();
    setupProfileForm();
    setupPasswordForm();
    setupQuickCreate();
});

// ============================================
// Core Setup
// ============================================
function setupDashboard(user) {
    // Load initial stats & posts
    loadUserPosts(user._id);

    // Profile inputs
    const profileName = document.getElementById('profileName');
    const profileEmail = document.getElementById('profileEmail');
    if (profileName) profileName.value = user.name;
    if (profileEmail) profileEmail.value = user.email;

    // Check Admin Privileges
    if (user.role === 'admin') {
        const adminTabLi = document.getElementById('admin-panel-tab-li');
        if (adminTabLi) adminTabLi.style.setProperty('display', 'block', 'important');
        setupAdminPanel();
    }
}

// ============================================
// My Articles Operations
// ============================================
async function loadUserPosts(userId) {
    const tbody = document.getElementById('user-posts-table-body');
    const token = getToken();

    try {
        const response = await fetch(`${API_BASE}/posts?author=${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const resData = await response.json();

        if (resData.success) {
            userPosts = resData.data;
            updateStats(userPosts);
            renderUserPosts(userPosts);
        } else {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Failed to fetch articles.</td></tr>`;
        }
    } catch (err) {
        console.error('Error loading posts:', err);
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Network error loading articles.</td></tr>`;
    }
}

function updateStats(posts) {
    const totalCount = posts.length;
    const publishedCount = posts.filter(p => p.status === 'published').length;
    const draftCount = posts.filter(p => p.status === 'draft').length;
    const totalViews = posts.reduce((sum, p) => sum + (p.views || 0), 0);

    const elTotal = document.getElementById('stats-total-posts');
    const elPub = document.getElementById('stats-published');
    const elDrafts = document.getElementById('stats-drafts');
    const elViews = document.getElementById('stats-views');

    if (elTotal) elTotal.textContent = totalCount;
    if (elPub) elPub.textContent = publishedCount;
    if (elDrafts) elDrafts.textContent = draftCount;
    if (elViews) elViews.textContent = totalViews;
}

function renderUserPosts(posts) {
    const tbody = document.getElementById('user-posts-table-body');
    if (!tbody) return;

    if (posts.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">You haven't written any articles yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = '';
    posts.forEach(post => {
        const tr = document.createElement('tr');
        
        const dateStr = new Date(post.createdAt).toLocaleDateString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric'
        });

        const imgUrl = post.featuredImage || 'https://via.placeholder.com/80x45?text=No+Image';

        let statusBadge = '';
        if (post.status === 'published') statusBadge = `<span class="badge bg-success-subtle text-success border border-success-subtle">Published</span>`;
        else if (post.status === 'draft') statusBadge = `<span class="badge bg-warning-subtle text-warning border border-warning-subtle">Draft</span>`;
        else statusBadge = `<span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle">Archived</span>`;

        tr.innerHTML = `
            <td><img src="${imgUrl}" style="width: 70px; height: 40px; object-fit: cover; border-radius: var(--radius-sm);" alt="Post Image"></td>
            <td><a href="/posts/${post._id}" target="_blank" class="fw-semibold text-dark hover-underline">${post.title}</a></td>
            <td>${post.categories.map(c => `<span class="badge bg-secondary-subtle text-dark border border-secondary-subtle me-1">${c}</span>`).join('') || 'None'}</td>
            <td>${statusBadge}</td>
            <td><i class="fa-regular fa-eye me-1"></i> ${post.views || 0}</td>
            <td>${dateStr}</td>
            <td class="text-end">
                <button class="btn btn-outline-dark btn-sm me-1 btn-edit-post" data-id="${post._id}"><i class="fa-regular fa-pen-to-square"></i></button>
                <button class="btn btn-outline-danger btn-sm btn-delete-post" data-id="${post._id}"><i class="fa-regular fa-trash-can"></i></button>
            </td>
        `;

        tbody.appendChild(tr);
    });

    // Attach actions
    tbody.querySelectorAll('.btn-edit-post').forEach(btn => {
        btn.addEventListener('click', () => startEditPost(btn.dataset.id));
    });
    tbody.querySelectorAll('.btn-delete-post').forEach(btn => {
        btn.addEventListener('click', () => deletePost(btn.dataset.id));
    });
}

// ============================================
// Create & Edit Post Form Handling
// ============================================
function setupQuickCreate() {
    const btn = document.getElementById('btn-quick-create');
    if (!btn) return;
    btn.addEventListener('click', () => {
        resetPostForm();
        const tabEl = document.getElementById('create-tab');
        const tab = new bootstrap.Tab(tabEl);
        tab.show();
    });
}

function setupUploadHandlers() {
    const dropzone = document.getElementById('image-dropzone');
    const fileInput = document.getElementById('image-file-input');
    const previewWrapper = document.getElementById('image-preview-wrapper');
    const previewImg = document.getElementById('image-preview');
    const btnRemove = document.getElementById('btn-remove-image');
    const token = getToken();

    if (!dropzone || !fileInput) return;

    dropzone.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async () => {
        if (fileInput.files.length === 0) return;
        const file = fileInput.files[0];
        
        const formData = new FormData();
        formData.append('image', file);

        try {
            dropzone.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin fs-1 mb-2"></i><p class="mb-0 fs-7">Uploading...</p>`;
            
            const response = await fetch('/api/upload', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            const resData = await response.json();

            if (response.ok && resData.success) {
                // Populate path
                document.getElementById('postFeaturedImage').value = resData.data.path;
                previewImg.src = resData.data.path;
                dropzone.style.display = 'none';
                previewWrapper.style.display = 'block';
            } else {
                alert(resData.message || 'Image upload failed.');
                resetDropzone();
            }
        } catch (err) {
            console.error('Upload error:', err);
            alert('Image upload failed due to network error.');
            resetDropzone();
        }
    });

    btnRemove.addEventListener('click', () => {
        resetDropzone();
    });

    function resetDropzone() {
        document.getElementById('postFeaturedImage').value = '';
        fileInput.value = '';
        previewImg.src = '';
        previewWrapper.style.display = 'none';
        dropzone.style.display = 'block';
        dropzone.innerHTML = `<i class="fa-regular fa-image fs-1 text-muted mb-2"></i><p class="mb-0 fs-7 text-muted">Click to upload featured image</p>`;
    }
}

function setupPostForm() {
    const postForm = document.getElementById('postForm');
    const btnCancel = document.getElementById('btn-cancel-edit');
    const token = getToken();

    if (!postForm) return;

    postForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const editId = document.getElementById('edit-post-id').value;
        const title = document.getElementById('postTitle').value;
        const categoryStr = document.getElementById('postCategories').value;
        const status = document.getElementById('postStatus').value;
        const featuredImage = document.getElementById('postFeaturedImage').value;
        const content = quill.root.innerHTML;

        if (quill.getText().trim().length === 0) {
            alert('Please compose content for your article.');
            return;
        }

        // Process categories
        const categories = categoryStr.split(',')
            .map(c => c.trim())
            .filter(c => c.length > 0);

        const payload = { title, content, categories, status, featuredImage };

        try {
            let response;
            if (editId) {
                // Edit existing post
                response = await fetch(`${API_BASE}/posts/${editId}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                });
            } else {
                // Create new post
                response = await fetch(`${API_BASE}/posts`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                });
            }

            const resData = await response.json();

            if (response.ok && resData.success) {
                alert(editId ? 'Article updated successfully!' : 'Article published successfully!');
                resetPostForm();
                // Reload posts
                if (window.currentUser) loadUserPosts(window.currentUser._id);
                // Switch tabs
                const tabEl = document.getElementById('articles-tab');
                const tab = new bootstrap.Tab(tabEl);
                tab.show();
            } else {
                alert(resData.message || 'Operation failed.');
            }
        } catch (err) {
            console.error('Submit error:', err);
            alert('Operation failed due to network error.');
        }
    });

    if (btnCancel) {
        btnCancel.addEventListener('click', () => {
            resetPostForm();
            const tabEl = document.getElementById('articles-tab');
            const tab = new bootstrap.Tab(tabEl);
            tab.show();
        });
    }
}

function startEditPost(postId) {
    const post = userPosts.find(p => p._id === postId);
    if (!post) return;

    // Load data
    document.getElementById('edit-post-id').value = post._id;
    document.getElementById('postTitle').value = post.title;
    document.getElementById('postCategories').value = post.categories.join(', ');
    document.getElementById('postStatus').value = post.status;
    document.getElementById('postFeaturedImage').value = post.featuredImage;

    // Editor Content
    quill.root.innerHTML = post.content;

    // Image preview
    const dropzone = document.getElementById('image-dropzone');
    const previewWrapper = document.getElementById('image-preview-wrapper');
    const previewImg = document.getElementById('image-preview');

    if (post.featuredImage) {
        previewImg.src = post.featuredImage;
        dropzone.style.display = 'none';
        previewWrapper.style.display = 'block';
    } else {
        document.getElementById('image-file-input').value = '';
        previewImg.src = '';
        previewWrapper.style.display = 'none';
        dropzone.style.display = 'block';
    }

    // Toggle labels
    document.getElementById('editor-title-label').textContent = 'Modify Article';
    document.getElementById('btn-cancel-edit').style.display = 'inline-block';

    // Switch tab
    const tabEl = document.getElementById('create-tab');
    const tab = new bootstrap.Tab(tabEl);
    tab.show();
}

function resetPostForm() {
    document.getElementById('edit-post-id').value = '';
    document.getElementById('postTitle').value = '';
    document.getElementById('postCategories').value = '';
    document.getElementById('postStatus').value = 'draft';
    document.getElementById('postFeaturedImage').value = '';
    quill.root.innerHTML = '';

    // Reset dropzone
    document.getElementById('image-file-input').value = '';
    document.getElementById('image-preview').src = '';
    document.getElementById('image-preview-wrapper').style.display = 'none';
    document.getElementById('image-dropzone').style.display = 'block';

    // Toggle labels back
    document.getElementById('editor-title-label').textContent = 'Compose New Article';
    document.getElementById('btn-cancel-edit').style.display = 'none';
}

async function deletePost(postId) {
    if (!confirm('Are you sure you want to delete this article? This action is irreversible.')) return;
    const token = getToken();

    try {
        const response = await fetch(`${API_BASE}/posts/${postId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const resData = await response.json();

        if (response.ok && resData.success) {
            alert('Article deleted successfully.');
            if (window.currentUser) loadUserPosts(window.currentUser._id);
        } else {
            alert(resData.message || 'Failed to delete article.');
        }
    } catch (err) {
        console.error('Delete error:', err);
        alert('Delete failed due to network error.');
    }
}

// ============================================
// Profile Settings Forms
// ============================================
function setupProfileForm() {
    const form = document.getElementById('profileForm');
    const token = getToken();
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = document.getElementById('profileName').value;
        const email = document.getElementById('profileEmail').value;

        try {
            const response = await fetch(`${API_BASE}/users/me`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ name, email })
            });

            const resData = await response.json();

            if (response.ok && resData.success) {
                alert('Profile updated successfully!');
                window.currentUser = resData.user;
                document.getElementById('user-name').textContent = resData.user.name;
            } else {
                alert(resData.message || 'Profile update failed.');
            }
        } catch (err) {
            console.error('Profile update error:', err);
            alert('Profile update failed due to network error.');
        }
    });
}

function setupPasswordForm() {
    const form = document.getElementById('passwordForm');
    const token = getToken();
    if (!form) return;

    const errorDiv = document.getElementById('passwordError');
    const successDiv = document.getElementById('passwordSuccess');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        errorDiv.style.display = 'none';
        successDiv.style.display = 'none';

        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;

        if (newPassword.length < 6) {
            errorDiv.textContent = 'New password must be at least 6 characters.';
            errorDiv.style.display = 'block';
            return;
        }

        try {
            const response = await fetch(`${API_BASE}/users/change-password`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ currentPassword, newPassword })
            });

            const resData = await response.json();

            if (response.ok && resData.success) {
                successDiv.textContent = 'Password changed successfully!';
                successDiv.style.display = 'block';
                form.reset();
                if (resData.token) localStorage.setItem('token', resData.token);
            } else {
                errorDiv.textContent = resData.message || 'Password update failed.';
                errorDiv.style.display = 'block';
            }
        } catch (err) {
            console.error('Password change error:', err);
            errorDiv.textContent = 'Password update failed due to network error.';
            errorDiv.style.display = 'block';
        }
    });
}

// ============================================
// Platform Administration Panel
// ============================================
function setupAdminPanel() {
    loadAdminUsers();
    loadAdminPosts();
}

async function loadAdminUsers() {
    const tbody = document.getElementById('admin-users-table-body');
    const token = getToken();
    if (!tbody) return;

    try {
        tbody.innerHTML = `<tr><td colspan="3" class="text-center py-2 text-muted"><i class="fa-solid fa-spinner fa-spin"></i></td></tr>`;
        
        const response = await fetch('/admin/users', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const resData = await response.json();

        if (resData.success) {
            tbody.innerHTML = '';
            resData.data.forEach(user => {
                const tr = document.createElement('tr');
                
                // Don't let users edit themselves or demote/delete themselves via the admin panel
                const isSelf = user._id === window.currentUser._id;

                const roleOptions = ['user', 'admin', 'superadmin'].map(role => {
                    return `<option value="${role}" ${user.role === role ? 'selected' : ''}>${role}</option>`;
                }).join('');

                tr.innerHTML = `
                    <td>
                        <div class="fw-semibold text-white">${user.name}</div>
                        <div class="fs-7 text-muted" style="font-size: 0.8rem;">${user.email}</div>
                    </td>
                    <td>
                        <select class="form-select form-select-sm select-user-role" data-id="${user._id}" ${isSelf ? 'disabled' : ''}>
                            ${roleOptions}
                        </select>
                    </td>
                    <td class="text-end">
                        <button class="btn btn-outline-danger btn-sm btn-delete-user" data-id="${user._id}" ${isSelf ? 'disabled' : ''}>
                            <i class="fa-regular fa-trash-can"></i>
                        </button>
                    </td>
                `;

                tbody.appendChild(tr);
            });

            // Role change listener
            tbody.querySelectorAll('.select-user-role').forEach(select => {
                select.addEventListener('change', async () => {
                    const userId = select.dataset.id;
                    const newRole = select.value;
                    
                    try {
                        const res = await fetch(`/admin/users/${userId}`, {
                            method: 'PUT',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`
                            },
                            body: JSON.stringify({ role: newRole })
                        });
                        const data = await res.json();
                        if (res.ok && data.success) {
                            alert('User role updated.');
                        } else {
                            alert(data.message || 'Failed to update role.');
                            loadAdminUsers(); // revert
                        }
                    } catch (e) {
                        alert('Network error updating role.');
                        loadAdminUsers(); // revert
                    }
                });
            });

            // Delete listener
            tbody.querySelectorAll('.btn-delete-user').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const userId = btn.dataset.id;
                    if (!confirm('Are you sure you want to delete this user? This will remove all their information.')) return;

                    try {
                        const res = await fetch(`/admin/users/${userId}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        const data = await res.json();
                        if (res.ok && data.success) {
                            alert('User deleted.');
                            loadAdminUsers();
                        } else {
                            alert(data.message || 'Failed to delete user.');
                        }
                    } catch (e) {
                        alert('Network error deleting user.');
                    }
                });
            });

        } else {
            tbody.innerHTML = `<tr><td colspan="3" class="text-center text-danger">Failed to load users.</td></tr>`;
        }
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="3" class="text-center text-danger">Network error.</td></tr>`;
    }
}

async function loadAdminPosts() {
    const tbody = document.getElementById('admin-posts-table-body');
    const token = getToken();
    if (!tbody) return;

    try {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center py-2 text-muted"><i class="fa-solid fa-spinner fa-spin"></i></td></tr>`;
        
        const response = await fetch('/admin/posts', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const resData = await response.json();

        if (resData.success) {
            tbody.innerHTML = '';
            resData.data.forEach(post => {
                const tr = document.createElement('tr');

                const statusOptions = ['draft', 'published', 'archived'].map(status => {
                    return `<option value="${status}" ${post.status === status ? 'selected' : ''}>${status}</option>`;
                }).join('');

                tr.innerHTML = `
                    <td>
                        <div class="fw-semibold text-white text-truncate" style="max-width: 200px;">
                            <a href="/posts/${post._id}" target="_blank" class="text-white">${post.title}</a>
                        </div>
                    </td>
                    <td class="fs-7 text-muted" style="font-size: 0.85rem;">${post.author?.name || 'Unknown'}</td>
                    <td>
                        <select class="form-select form-select-sm select-post-status" data-id="${post._id}">
                            ${statusOptions}
                        </select>
                    </td>
                    <td class="text-end">
                        <button class="btn btn-outline-danger btn-sm btn-delete-post-admin" data-id="${post._id}">
                            <i class="fa-regular fa-trash-can"></i>
                        </button>
                    </td>
                `;

                tbody.appendChild(tr);
            });

            // Status change listener
            tbody.querySelectorAll('.select-post-status').forEach(select => {
                select.addEventListener('change', async () => {
                    const postId = select.dataset.id;
                    const newStatus = select.value;

                    try {
                        const res = await fetch(`/admin/posts/${postId}`, {
                            method: 'PUT',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`
                            },
                            body: JSON.stringify({ status: newStatus })
                        });
                        const data = await res.json();
                        if (res.ok && data.success) {
                            alert('Post status updated.');
                            if (window.currentUser) loadUserPosts(window.currentUser._id);
                        } else {
                            alert(data.message || 'Failed to update status.');
                            loadAdminPosts();
                        }
                    } catch (e) {
                        alert('Network error updating post status.');
                        loadAdminPosts();
                    }
                });
            });

            // Delete post listener
            tbody.querySelectorAll('.btn-delete-post-admin').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const postId = btn.dataset.id;
                    if (!confirm('Are you sure you want to delete this post as admin?')) return;

                    try {
                        const res = await fetch(`/admin/posts/${postId}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        const data = await res.json();
                        if (res.ok && data.success) {
                            alert('Post deleted.');
                            loadAdminPosts();
                            if (window.currentUser) loadUserPosts(window.currentUser._id);
                        } else {
                            alert(data.message || 'Failed to delete post.');
                        }
                    } catch (e) {
                        alert('Network error deleting post.');
                    }
                });
            });

        } else {
            tbody.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Failed to load posts.</td></tr>`;
        }
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Network error.</td></tr>`;
    }
}
