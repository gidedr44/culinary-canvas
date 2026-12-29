// delete.js - Manage banned ingredients

// -------------------------------
// LOCALSTORAGE HELPERS
// -------------------------------
function getBannedIngredients() {
    return JSON.parse(localStorage.getItem("bannedIngredients") || "[]");
}

function saveBannedIngredients(ingredients) {
    localStorage.setItem("bannedIngredients", JSON.stringify(ingredients));
}

function clearBannedIngredients() {
    localStorage.removeItem("bannedIngredients");
}

// -------------------------------
// PARSE INPUT (comma-separated)
// -------------------------------
function parseIngredients(input) {
    return input.split(',')
        .map(ing => ing.trim())
        .filter(ing => ing.length > 0)
        .map(ing => ing.toLowerCase());
}

// -------------------------------
// ADD INGREDIENTS TO BAN LIST
// -------------------------------
function addIngredientsToBan(inputText) {
    const newIngredients = parseIngredients(inputText);

    if (newIngredients.length === 0) {
        showSimpleAlert("Please enter at least one ingredient", "warning");
        return;
    }

    const currentBanned = getBannedIngredients();
    const updatedBanned = [...currentBanned];

    // Add new ingredients (avoid duplicates)
    newIngredients.forEach(ingredient => {
        if (!updatedBanned.includes(ingredient)) {
            updatedBanned.push(ingredient);
        }
    });

    saveBannedIngredients(updatedBanned);
    renderBannedList();
    document.getElementById('ingredientInput').value = '';

    // Show success message
    showMessage(`${newIngredients.length} ingredient(s) added to ban list`, 'success');
}

// -------------------------------
// REMOVE SINGLE INGREDIENT
// -------------------------------
function removeIngredient(ingredient) {
    const currentBanned = getBannedIngredients();
    const updatedBanned = currentBanned.filter(ing => ing !== ingredient);

    saveBannedIngredients(updatedBanned);
    renderBannedList();
    showMessage(`Removed "${ingredient}" from ban list`, 'info');
}

// -------------------------------
// CLEAR ALL BANNED INGREDIENTS
// -------------------------------
function clearAllIngredients() {
    if (confirm("Are you sure you want to clear all banned ingredients?")) {
        clearBannedIngredients();
        renderBannedList();
        showMessage("All banned ingredients have been cleared", 'info');
    }
}

// -------------------------------
// RENDER BANNED LIST
// -------------------------------
function renderBannedList() {
    const bannedList = document.getElementById('bannedList');
    const currentBanned = document.getElementById('currentBanned');
    const bannedIngredients = getBannedIngredients();

    // Update count display
    if (bannedIngredients.length === 0) {
        currentBanned.innerHTML = '<p class="text-muted mb-0">No ingredients banned yet.</p>';
        bannedList.innerHTML = '';
    } else {
        currentBanned.innerHTML = `<p class="fw-semibold mb-0">${bannedIngredients.length} ingredient(s) banned</p>`;

        // Create badge for each banned ingredient
        bannedList.innerHTML = bannedIngredients.map(ingredient => `
            <div class="badge bg-danger p-2 d-flex align-items-center gap-1 m-1">
                <span>${ingredient}</span>
                <button type="button" 
                        class="btn-close btn-close-white btn-close-sm ms-1" 
                        aria-label="Remove"
                        data-ingredient="${ingredient}"
                        style="cursor: pointer;"></button>
            </div>
        `).join('');

        // Add event listeners to remove buttons
        bannedList.querySelectorAll('.btn-close').forEach(button => {
            button.addEventListener('click', (e) => {
                const ingredient = e.target.closest('.btn-close').getAttribute('data-ingredient');
                removeIngredient(ingredient);
            });
        });
    }
}

// -------------------------------
// SHOW TEMPORARY MESSAGE (FIXED - NO BOOTSTRAP DEPENDENCY)
// -------------------------------
function showMessage(text, type = 'info') {
    console.log(`${type}: ${text}`);

    // Remove any existing message
    const existingMessage = document.getElementById('tempMessage');
    if (existingMessage) {
        existingMessage.remove();
    }

    // Create new message
    const message = document.createElement('div');
    message.id = 'tempMessage';

    // Set styles based on type
    const styles = {
        success: {
            background: '#d4edda',
            color: '#155724',
            border: '1px solid #c3e6cb'
        },
        danger: {
            background: '#f8d7da',
            color: '#721c24',
            border: '1px solid #f5c6cb'
        },
        warning: {
            background: '#fff3cd',
            color: '#856404',
            border: '1px solid #ffeaa7'
        },
        info: {
            background: '#d1ecf1',
            color: '#0c5460',
            border: '1px solid #bee5eb'
        }
    };

    const style = styles[type] || styles.info;

    message.style.cssText = `
        padding: 12px 16px;
        margin-top: 15px;
        border-radius: 6px;
        background-color: ${style.background};
        color: ${style.color};
        border: ${style.border};
        display: flex;
        justify-content: space-between;
        align-items: center;
    `;

    message.innerHTML = `
        <span>${text}</span>
        <button type="button" 
                onclick="document.getElementById('tempMessage').remove()"
                style="background: none; border: none; color: inherit; cursor: pointer; font-size: 1.2rem;">
            ×
        </button>
    `;

    // Insert after the save button
    const saveButton = document.getElementById('saveButton');
    if (saveButton && saveButton.parentNode) {
        saveButton.parentNode.insertBefore(message, saveButton.nextSibling);
    } else {
        // Fallback: append to body
        document.body.appendChild(message);
    }

    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (message.parentNode) {
            message.remove();
        }
    }, 5000);
}

// -------------------------------
// SIMPLE ALERT FUNCTION (NO BOOTSTRAP)
// -------------------------------
function showSimpleAlert(message, type = 'info') {
    const alertDiv = document.createElement('div');

    const styles = {
        success: 'background: #d4edda; color: #155724; border: 1px solid #c3e6cb;',
        danger: 'background: #f8d7da; color: #721c24; border: 1px solid #f5c6cb;',
        warning: 'background: #fff3cd; color: #856404; border: 1px solid #ffeaa7;',
        info: 'background: #d1ecf1; color: #0c5460; border: 1px solid #bee5eb;'
    };

    alertDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 16px;
        border-radius: 6px;
        z-index: 9999;
        ${styles[type] || styles.info}
        max-width: 300px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    `;

    alertDiv.innerHTML = `
        ${message}
        <button onclick="this.parentElement.remove()" 
                style="background: none; border: none; color: inherit; margin-left: 10px; cursor: pointer;">
            ×
        </button>
    `;

    document.body.appendChild(alertDiv);

    // Auto-remove after 3 seconds
    setTimeout(() => {
        if (alertDiv.parentNode) {
            alertDiv.remove();
        }
    }, 3000);
}

// -------------------------------
// EVENT LISTENERS
// -------------------------------
document.addEventListener('DOMContentLoaded', () => {
    console.log('delete.js loaded');

    // Initial render
    renderBannedList();

    // Save button
    const saveButton = document.getElementById('saveButton');
    if (saveButton) {
        saveButton.addEventListener('click', () => {
            const input = document.getElementById('ingredientInput');
            addIngredientsToBan(input.value);
        });
    } else {
        console.error('Save button not found');
    }

    // Clear all button
    const clearAllButton = document.getElementById('clearAllButton');
    if (clearAllButton) {
        clearAllButton.addEventListener('click', clearAllIngredients);
    }

    // Allow Enter key in textarea to save (Shift+Enter for new line)
    const ingredientInput = document.getElementById('ingredientInput');
    if (ingredientInput) {
        ingredientInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const saveBtn = document.getElementById('saveButton');
                if (saveBtn) saveBtn.click();
            }
        });
    }
});