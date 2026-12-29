// javaScript/homeData.js - Clear All Data functionality for homepage ONLY

document.addEventListener('DOMContentLoaded', function () {
    console.log('Home Data Management loaded');

    const clearDataBtn = document.getElementById('clearDataBtnHome');

    if (!clearDataBtn) {
        console.log('Clear data button not found');
        return;
    }



    // Initialize Dexie database connection for homepage
    let db;
    try {
        db = new Dexie('MyMealDatabase');
        db.version(1).stores({
            meals: '++id, name'
        });
        db.meals = db.table('meals');
        console.log('Database initialized for homepage');
    } catch (error) {
        console.error('Could not initialize database:', error);
        showNotification('Database error. Some data may not be cleared.', 'warning');
    }

    // Function to check what data exists
    async function checkDataCount() {
        let total = 0;

        // Check IndexedDB meals
        if (db && db.meals) {
            try {
                const mealCount = await db.meals.count();
                total += mealCount;
                console.log(`Found ${mealCount} meals in database`);
            } catch (error) {
                console.log('Could not count meals:', error);
            }
        }

        // Check banned ingredients in localStorage
        const bannedIngredients = JSON.parse(localStorage.getItem("bannedIngredients") || "[]");
        total += bannedIngredients.length;
        console.log(`Found ${bannedIngredients.length} banned ingredients`);

        return total;
    }

    // Update button with data count
    async function updateButtonCount() {
        try {
            const total = await checkDataCount();
            if (total > 0) {
                clearDataBtn.innerHTML = `🗑️ Clear All Data <span class="badge bg-danger ms-1">${total}</span>`;
            }
        } catch (error) {
            console.log('Could not update button count:', error);
        }
    }

    // Main clear data function
    async function handleClearData() {
        console.log('Clear All Data button clicked');

        // Double confirmation
        if (!confirm('⚠️ WARNING: This will delete ALL your saved data:\n• All created meals\n• All banned ingredients\n• All app preferences\n\nThis cannot be undone!')) {
            return;
        }

        if (!confirm('Are you REALLY sure? This is your last chance to cancel.')) {
            return;
        }

        try {
            let clearedItems = [];

            // 1. Clear IndexedDB meals
            if (db && db.meals) {
                try {
                    const mealCount = await db.meals.count();
                    await db.meals.clear();
                    clearedItems.push(`${mealCount} meals`);
                    console.log(`Cleared ${mealCount} meals from database`);
                } catch (dbError) {
                    console.error('Error clearing database:', dbError);
                }
            }

            // 2. Clear banned ingredients from localStorage
            const bannedIngredients = JSON.parse(localStorage.getItem("bannedIngredients") || "[]");
            if (bannedIngredients.length > 0) {
                clearedItems.push(`${bannedIngredients.length} banned ingredients`);
            }
            localStorage.removeItem("bannedIngredients");

            // 3. Clear other app-specific localStorage items
            const appKeys = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                // Target keys that are likely from our app
                if (key.includes("banned") ||
                    key.includes("culinary") ||
                    key.includes("meal") ||
                    key.includes("ingredient") ||
                    key.includes("selectedMeal") ||
                    key.includes("importMealData")) {
                    appKeys.push(key);
                }
            }

            // Remove each app key
            appKeys.forEach(key => {
                localStorage.removeItem(key);
                console.log(`Removed: ${key}`);
            });

            // 4. Clear sessionStorage (optional)
            sessionStorage.clear();

            // Show success message
            let message = 'All data cleared successfully!';
            if (clearedItems.length > 0) {
                message = `Cleared: ${clearedItems.join(', ')}`;
            }

            showNotification(message, 'success');

            // Update button (remove badge)
            clearDataBtn.innerHTML = '🗑️ Clear All Data';

            // Refresh the page after 2 seconds
            setTimeout(() => {
                window.location.reload();
            }, 2000);

        } catch (error) {
            console.error('Clear data error:', error);
            showNotification('Error clearing data: ' + error.message, 'danger');
        }
    }

    // Helper function to show notifications
    function showNotification(message, type = 'info') {
        console.log(`${type}: ${message}`);

        // Remove any existing notification
        const existing = document.getElementById('homeDataNotification');
        if (existing) existing.remove();

        // Create notification
        const notification = document.createElement('div');
        notification.id = 'homeDataNotification';
        notification.className = `alert alert-${type} alert-dismissible fade show`;
        notification.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 300px;';
        notification.innerHTML = `
            ${message}
            <button type="button" class="btn-close" onclick="this.parentElement.remove()"></button>
        `;

        document.body.appendChild(notification);

        // Auto remove after 3 seconds
        setTimeout(() => {
            if (notification.parentNode) notification.remove();
        }, 3000);
    }

    // Setup event listener
    clearDataBtn.addEventListener('click', handleClearData);

    // Update button on page load
    updateButtonCount();
});