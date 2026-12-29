// common.js - Small helpers shared by every page

// Text from recipes, imports and forms goes through this before it is put in HTML
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
}

// Only web links and uploaded pictures are allowed as image sources
function safeImageUrl(url) {
    const text = String(url || '').trim();
    return /^(https?:\/\/|data:image\/)/i.test(text) ? text : 'images/ingredients.webp';
}

// TheMealDB serves smaller copies of its pictures, which load much faster on cards
function smallImageUrl(url) {
    const safe = safeImageUrl(url);
    return /^https:\/\/www\.themealdb\.com\/images\/media\/meals\/[^/]+$/.test(safe) ? `${safe}/medium` : safe;
}

function plural(count, word) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

// Small message in the corner that goes away by itself
function showToast(message, type = 'info') {
    let area = document.getElementById('toast-area');
    if (!area) {
        area = document.createElement('div');
        area.id = 'toast-area';
        area.setAttribute('role', 'status');
        area.setAttribute('aria-live', 'polite');
        document.body.appendChild(area);
    }

    const toast = document.createElement('div');
    toast.className = `alert alert-${type} shadow-sm mb-2`;
    toast.textContent = message;
    area.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// ========== RECIPE CARDS ==========
// Cards are real links, so they work with a keyboard and can open in a new tab.
// `from` tells the recipe page where its back button should go.
function recipeCard(recipe, from, extraHtml = '') {
    const details = [recipe.country, recipe.category].filter(Boolean).join(' • ');
    return `
        <div class="col-6 col-md-4 col-lg-3">
            <a class="card border-0 shadow-sm h-100 clickable-meal-card"
               href="mealdetail.html?id=${encodeURIComponent(recipe.id)}&amp;source=themealdb&amp;from=${from}">
                <img src="${escapeHtml(smallImageUrl(recipe.image))}" class="card-img-top" alt="" loading="lazy"
                     data-full="${escapeHtml(safeImageUrl(recipe.image))}">
                <div class="card-body p-2">
                    <p class="card-text fw-semibold mb-0">${escapeHtml(recipe.name)}</p>
                    <small class="text-muted">${escapeHtml(details)}</small>
                    ${extraHtml}
                </div>
            </a>
        </div>
    `;
}

function statusMessage(html, type = 'light') {
    return `<div class="col-12 text-center py-4"><div class="alert alert-${type} mb-0">${html}</div></div>`;
}

function loadingMessage(text) {
    return `
        <div class="col-12 text-center py-4" role="status">
            <div class="spinner-border text-danger" aria-hidden="true"></div>
            <p class="text-muted mt-2 mb-0">${escapeHtml(text)}</p>
        </div>
    `;
}

// If a picture fails, try the full size one, then the placeholder
document.addEventListener('error', event => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;

    if (img.classList.contains('flag')) {
        img.style.visibility = 'hidden';
    } else if (img.dataset.full) {
        const full = img.dataset.full;
        delete img.dataset.full;
        img.src = full;
    } else if (!img.dataset.failed) {
        img.dataset.failed = 'yes';
        img.src = 'images/ingredients.webp';
    }
}, true);

// ========== HEADER ==========
document.addEventListener('DOMContentLoaded', () => {
    const page = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('header a').forEach(link => {
        if (link.getAttribute('href') === page) link.setAttribute('aria-current', 'page');
    });
});
