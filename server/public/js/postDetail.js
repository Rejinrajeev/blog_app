// Post Detail dynamic operations (likes & comments)
const API_BASE = '/api';

// Post ID (extracted from like button data-id)
let postId = '';
// Comments cache
let commentsList = [];

document.addEventListener('DOMContentLoaded', () => {
    const likeBtn = document.getElementById('like-btn');
    if (!likeBtn) return;
    
    postId = likeBtn.dataset.id;

    // Load initial Likes & Comments state
    loadLikes();
    loadComments();

    // Toggle guest vs auth comment forms
    const token = localStorage.getItem('token');
    const authWrapper = document.getElementById('comment-auth-wrapper');
    const guestWrapper = document.getElementById('comment-guest-wrapper');

    if (token) {
        if (authWrapper) authWrapper.style.display = 'block';
        if (guestWrapper) guestWrapper.style.setProperty('display', 'none', 'important');
    } else {
        if (authWrapper) authWrapper.style.setProperty('display', 'none', 'important');
        if (guestWrapper) guestWrapper.style.display = 'block';
    }

    // Set up auth event listeners (in case user signs in/up from modals)
    document.addEventListener('auth-loaded', () => {
        if (authWrapper) authWrapper.style.display = 'block';
        if (guestWrapper) guestWrapper.style.setProperty('display', 'none', 'important');
        loadLikes(); // reload likes to update user specific states
        loadComments(); // reload comments to show delete actions if applicable
    });

    // Setup Form Submissions
    setupLikeButton();
    setupCommentForm();
});

// ============================================
// Likes Functionality
// ============================================
async function loadLikes() {
    const token = localStorage.getItem('token');
    const headers = {};
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_BASE}/posts/${postId}/likes`, { headers });
        const resData = await response.json();

        if (response.ok && resData.success) {
            document.getElementById('like-count').textContent = resData.likeCount;
            const likeBtn = document.getElementById('like-btn');
            
            if (resData.hasLiked) {
                likeBtn.classList.add('liked');
                likeBtn.querySelector('i').className = 'fa-solid fa-heart fs-5';
            } else {
                likeBtn.classList.remove('liked');
                likeBtn.querySelector('i').className = 'fa-regular fa-heart fs-5';
            }
        }
    } catch (err) {
        console.error('Error loading likes:', err);
    }
}

function setupLikeButton() {
    const likeBtn = document.getElementById('like-btn');
    if (!likeBtn) return;

    likeBtn.addEventListener('click', async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            // Trigger login modal
            const loginModalEl = document.getElementById('loginModal');
            if (loginModalEl) {
                const loginModal = new bootstrap.Modal(loginModalEl);
                loginModal.show();
            }
            return;
        }

        try {
            const response = await fetch(`${API_BASE}/posts/${postId}/likes`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const resData = await response.json();

            if (response.ok && resData.success) {
                document.getElementById('like-count').textContent = resData.likeCount;
                if (resData.liked) {
                    likeBtn.classList.add('liked');
                    likeBtn.querySelector('i').className = 'fa-solid fa-heart fs-5';
                } else {
                    likeBtn.classList.remove('liked');
                    likeBtn.querySelector('i').className = 'fa-regular fa-heart fs-5';
                }
            }
        } catch (err) {
            console.error('Like toggle error:', err);
        }
    });
}

// ============================================
// Comments Functionality
// ============================================
async function loadComments() {
    const commentsListDiv = document.getElementById('comments-list');
    if (!commentsListDiv) return;

    try {
        const response = await fetch(`${API_BASE}/posts/${postId}/comments`);
        const resData = await response.json();

        if (response.ok && resData.success) {
            commentsList = resData.data;
            document.getElementById('total-comments-count').textContent = resData.count;
            renderCommentsTree(resData.data);
        } else {
            commentsListDiv.innerHTML = `<p class="text-center text-danger">Failed to load comments.</p>`;
        }
    } catch (err) {
        console.error('Error fetching comments:', err);
        commentsListDiv.innerHTML = `<p class="text-center text-danger">Network error loading comments.</p>`;
    }
}

function setupCommentForm() {
    const form = document.getElementById('comment-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const textInput = document.getElementById('comment-text');
        const content = textInput.value.trim();
        const token = localStorage.getItem('token');

        if (!content || !token) return;

        try {
            const response = await fetch(`${API_BASE}/posts/${postId}/comments`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ content })
            });

            const resData = await response.json();

            if (response.ok && resData.success) {
                textInput.value = '';
                loadComments(); // reload comment stream
            } else {
                alert(resData.message || 'Failed to submit comment.');
            }
        } catch (err) {
            console.error('Comment submit error:', err);
            alert('Failed to submit comment due to network error.');
        }
    });
}

function renderCommentsTree(comments) {
    const container = document.getElementById('comments-list');
    if (!container) return;

    if (comments.length === 0) {
        container.innerHTML = `<div class="text-center text-muted py-4"><i class="fa-regular fa-comment-dots fs-3 mb-2"></i><p>No discussions yet. Be the first to share your thoughts!</p></div>`;
        return;
    }

    // Build tree
    const rootComments = comments.filter(c => !c.parentComment);
    
    container.innerHTML = '';
    rootComments.forEach(comment => {
        const commentNode = buildCommentHTML(comment, comments);
        container.appendChild(commentNode);
    });
}

function buildCommentHTML(comment, allComments) {
    const node = document.createElement('div');
    node.className = 'comment-block mb-3';
    node.id = `comment-${comment._id}`;

    const dateStr = new Date(comment.createdAt).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const name = comment.user?.name || 'Anonymous';
    const firstLetter = name.charAt(0).toUpperCase();

    // Check delete permissions: current user is author or admin
    let showDelete = false;
    const token = localStorage.getItem('token');
    if (token && window.currentUser) {
        if (comment.user?._id === window.currentUser._id || window.currentUser.role === 'admin') {
            showDelete = true;
        }
    }

    node.innerHTML = `
        <div class="comment-card">
            <div class="comment-header">
                <div class="comment-author-info">
                    <div class="comment-avatar">${firstLetter}</div>
                    <div>
                        <span class="comment-author-name">${name}</span>
                        <span class="comment-date ms-2">${dateStr}</span>
                    </div>
                </div>
            </div>
            <div class="comment-content">
                ${escapeHTML(comment.content)}
            </div>
            <div class="comment-actions">
                ${token ? `<button class="comment-action-btn btn-reply-toggle" data-id="${comment._id}"><i class="fa-solid fa-reply me-1"></i> Reply</button>` : ''}
                ${showDelete ? `<button class="comment-action-btn comment-action-delete btn-delete-comment" data-id="${comment._id}"><i class="fa-regular fa-trash-can me-1"></i> Delete</button>` : ''}
            </div>
            <!-- Reply form placeholder -->
            <div class="reply-form-wrapper mt-3" id="reply-form-${comment._id}" style="display: none;"></div>
        </div>
        <!-- Child replies container -->
        <div class="comment-replies" id="replies-${comment._id}"></div>
    `;

    // Find and render replies recursively
    const childRepliesContainer = node.querySelector(`#replies-${comment._id}`);
    const replies = allComments.filter(c => c.parentComment === comment._id);
    replies.forEach(reply => {
        const replyNode = buildCommentHTML(reply, allComments);
        childRepliesContainer.appendChild(replyNode);
    });

    // Attach button listeners
    const btnReplyToggle = node.querySelector('.btn-reply-toggle');
    if (btnReplyToggle) {
        btnReplyToggle.addEventListener('click', () => toggleReplyForm(comment._id));
    }

    const btnDelete = node.querySelector('.btn-delete-comment');
    if (btnDelete) {
        btnDelete.addEventListener('click', () => deleteComment(comment._id));
    }

    return node;
}

function toggleReplyForm(commentId) {
    const wrapper = document.getElementById(`reply-form-${commentId}`);
    if (!wrapper) return;

    if (wrapper.style.display === 'block') {
        wrapper.style.display = 'none';
        wrapper.innerHTML = '';
    } else {
        // Close other open reply forms first
        document.querySelectorAll('.reply-form-wrapper').forEach(w => {
            w.style.display = 'none';
            w.innerHTML = '';
        });

        wrapper.innerHTML = `
            <form class="reply-submit-form glass-panel p-3">
                <div class="mb-2">
                    <textarea class="form-control form-control-sm text-dark" rows="2" placeholder="Write a reply..." required maxlength="500"></textarea>
                </div>
                <div class="d-flex justify-content-end gap-2">
                    <button type="button" class="btn btn-premium-outline btn-sm py-1 px-3 btn-reply-cancel">Cancel</button>
                    <button type="submit" class="btn btn-premium btn-sm py-1 px-3">Reply</button>
                </div>
            </form>
        `;
        wrapper.style.display = 'block';

        // Attach listeners to new elements
        wrapper.querySelector('.btn-reply-cancel').addEventListener('click', () => {
            wrapper.style.display = 'none';
            wrapper.innerHTML = '';
        });

        wrapper.querySelector('form').addEventListener('submit', (e) => {
            e.preventDefault();
            submitReply(commentId, wrapper.querySelector('textarea').value.trim());
        });
    }
}

async function submitReply(parentCommentId, content) {
    const token = localStorage.getItem('token');
    if (!content || !token) return;

    try {
        const response = await fetch(`${API_BASE}/posts/${postId}/comments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ content, parentComment: parentCommentId })
        });

        const resData = await response.json();

        if (response.ok && resData.success) {
            // Close form
            const wrapper = document.getElementById(`reply-form-${parentCommentId}`);
            if (wrapper) {
                wrapper.style.display = 'none';
                wrapper.innerHTML = '';
            }
            loadComments();
        } else {
            alert(resData.message || 'Failed to submit reply.');
        }
    } catch (err) {
        console.error('Reply submit error:', err);
        alert('Failed to submit reply due to network error.');
    }
}

async function deleteComment(commentId) {
    if (!confirm('Are you sure you want to delete this comment?')) return;
    const token = localStorage.getItem('token');

    try {
        const response = await fetch(`${API_BASE}/posts/comments/${commentId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const resData = await response.json();

        if (response.ok && resData.success) {
            loadComments();
        } else {
            alert(resData.message || 'Failed to delete comment.');
        }
    } catch (err) {
        console.error('Delete comment error:', err);
        alert('Failed to delete comment due to network error.');
    }
}

// Helper to escape HTML tags
function escapeHTML(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
