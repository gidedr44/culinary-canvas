// javaScript/mealdetail-themealdb.js
document.addEventListener('DOMContentLoaded', async () => {
    console.log('=== TheMealDB meal detail script STARTING ===');

    // Check if we're on the meal detail page
    if (!document.getElementById('mealName')) {
        console.log('Not on meal detail page, skipping TheMealDB script');
        return;
    }

    // Check URL parameters FIRST
    const urlParams = new URLSearchParams(window.location.search);
    const mealId = urlParams.get('id');
    const source = urlParams.get('source');

    // CRITICAL: Only run if EXPLICITLY a TheMealDB meal
    if (source !== 'themealdb') {
        console.log('Not a TheMealDB meal (source not themealdb), skipping ENTIRE TheMealDB script');
        return; // STOP HERE - don't run ANY of this script
    }

    if (!mealId) {
        console.log('No meal ID, skipping TheMealDB script');
        return;
    }

    console.log('This IS a TheMealDB meal, proceeding...');

    // Clear any existing content set by other scripts
    clearMealDisplay();

    // API Configuration
    const API_KEY = '1';
    const API_BASE = 'https://www.themealdb.com/api/json/v2';

    try {
        // Fetch meal details from TheMealDB API
        console.log(`Fetching TheMealDB meal with ID: ${mealId}`);
        const response = await fetch(`${API_BASE}/${API_KEY}/lookup.php?i=${mealId}`);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (!data.meals || !data.meals[0]) {
            throw new Error('Meal not found in TheMealDB');
        }

        const meal = data.meals[0];
        console.log('TheMealDB meal loaded:', meal.strMeal);

        // ========== DISPLAY THE MEAL ==========

        // Set the page title
        document.title = `${meal.strMeal} - The Culinary Canvas`;

        // Set header
        document.getElementById('mealName').textContent = meal.strMeal;

        // Create a short description from instructions
        let description = '';
        if (meal.strInstructions) {
            const firstSentence = meal.strInstructions.split('.')[0];
            description = firstSentence.length > 150 ?
                firstSentence.substring(0, 150) + '...' :
                firstSentence;
        }

        // If no description, create a default one
        if (!description.trim()) {
            description = `A delicious ${meal.strCategory || ''} recipe from ${meal.strArea || 'TheMealDB'}`;
        }

        document.getElementById('mealDescription').textContent = description;

        // Set image
        if (meal.strMealThumb) {
            const mealImage = document.getElementById('mealImage');
            mealImage.src = meal.strMealThumb;
            mealImage.alt = meal.strMeal;
            mealImage.classList.add('card-img-fixed');
        }

        // Set meal meta information
        const mealMeta = document.getElementById('mealMeta');
        if (mealMeta) {
            if (meal.strArea || meal.strCategory) {
                mealMeta.classList.remove('hidden');
                mealMeta.innerHTML = ''; // Clear existing content

                if (meal.strArea) {
                    mealMeta.innerHTML += `<div class="meta-item">${getCuisineFlag(meal.strArea)} ${meal.strArea}</div>`;
                }
                if (meal.strCategory) {
                    mealMeta.innerHTML += `<div class="meta-item">${getCategoryIcon(meal.strCategory)} ${meal.strCategory}</div>`;
                }
            } else {
                mealMeta.classList.add('hidden');
            }
        }

        // Set Ingredients
        const ingredientsList = document.getElementById('ingredientsList');
        if (ingredientsList) {
            ingredientsList.innerHTML = ''; // Clear loading text

            const ingredients = parseIngredients(meal);
            if (ingredients.length > 0) {
                ingredients.forEach(item => {
                    if (item.trim()) {
                        const li = document.createElement('li');
                        li.textContent = item;
                        ingredientsList.appendChild(li);
                    }
                });
            } else {
                ingredientsList.innerHTML = '<li>No ingredients listed</li>';
            }
        }

        // Set Instructions
        const instructionsList = document.getElementById('instructionsList');
        if (instructionsList) {
            instructionsList.innerHTML = ''; // Clear loading text
            if (meal.strInstructions) {
                // Split instructions by new lines or periods
                const instructions = meal.strInstructions.split(/\n|\.(?=\s|$)/);
                instructions.forEach((step, index) => {
                    if (step.trim()) {
                        const li = document.createElement('li');
                        li.textContent = `${index + 1}. ${step.trim()}`;
                        instructionsList.appendChild(li);
                    }
                });
            } else {
                instructionsList.innerHTML = '<li>No instructions available</li>';
            }
        }

        // Set Nutrition & Tips
        const nutritionTips = document.getElementById('nutritionTips');
        const tipsList = document.getElementById('tipsList');

        if (nutritionTips) {
            if (meal.strTags) {
                nutritionTips.innerHTML = `<p><strong>Tags:</strong><br>${meal.strTags.split(',').join(', ')}</p>`;
            } else {
                nutritionTips.innerHTML = '<p>No tags available.</p>';
            }
        }

        if (tipsList) {
            tipsList.innerHTML = ''; // Clear loading text
            if (meal.strYoutube) {
                const li = document.createElement('li');
                li.innerHTML = `Watch tutorial: <a href="${meal.strYoutube}" target="_blank" class="text-primary">YouTube Video</a>`;
                tipsList.appendChild(li);
            } else {
                tipsList.innerHTML = '<li>No cooking tips available.</li>';
            }
        }

        // Set Cooking Notes
        const prepTimeEl = document.getElementById('prepTime');
        const servingsEl = document.getElementById('servings');
        const difficultyEl = document.getElementById('difficulty');
        const cuisineEl = document.getElementById('cuisine');

        if (prepTimeEl) prepTimeEl.textContent = 'Not specified';
        if (servingsEl) servingsEl.textContent = meal.strYoutube ? 'Check video' : 'Not specified';
        if (difficultyEl) difficultyEl.textContent = 'Not specified';
        if (cuisineEl) cuisineEl.textContent = meal.strArea || 'Not specified';

        // Set Equipment
        const equipmentList = document.getElementById('equipmentList');
        if (equipmentList) {
            equipmentList.innerHTML = '<li>Standard kitchen equipment</li>';
        }

        // Set up event listeners for buttons
        setupEventListeners(meal);

    } catch (error) {
        console.error('Failed to load TheMealDB meal:', error);
        showError('Error', 'There was an error loading this meal from TheMealDB.');
    }
});

// ========== HELPER FUNCTIONS ==========

function clearMealDisplay() {
    document.getElementById('mealName').textContent = 'Loading meal...';
    document.getElementById('mealDescription').textContent = '';
    document.getElementById('mealMeta').innerHTML = '';
    document.getElementById('ingredientsList').innerHTML = '<li>Loading ingredients...</li>';
    document.getElementById('instructionsList').innerHTML = '<li>Loading instructions...</li>';
    document.getElementById('tipsList').innerHTML = '<li>No cooking tips available.</li>';
}

// Helper function to parse ingredients from TheMealDB response
function parseIngredients(meal) {
    const ingredients = [];

    for (let i = 1; i <= 20; i++) {
        const ingredient = meal[`strIngredient${i}`];
        const measure = meal[`strMeasure${i}`];

        if (ingredient && ingredient.trim()) {
            const ingredientText = measure ? `${measure.trim()} ${ingredient.trim()}` : ingredient.trim();
            ingredients.push(ingredientText);
        }
    }

    return ingredients;
}

// Helper function for category icons
function getCategoryIcon(category) {
    const iconMap = {
        'Beef': '🥩',
        'Chicken': '🍗',
        'Dessert': '🍰',
        'Lamb': '🐑',
        'Miscellaneous': '🍽️',
        'Pasta': '🍝',
        'Pork': '🐷',
        'Seafood': '🐟',
        'Side': '🥗',
        'Starter': '🥘',
        'Vegan': '🌱',
        'Vegetarian': '🥦',
        'Breakfast': '🍳',
        'Goat': '🐐'
    };
    return iconMap[category] || '🍴';
}

// Helper function for cuisine flags
function getCuisineFlag(cuisine) {
    const flagMap = {
        'Mexican': '🇲🇽',
        'Italian': '🇮🇹',
        'Chinese': '🇨🇳',
        'Indian': '🇮🇳',
        'French': '🇫🇷',
        'Japanese': '🇯🇵',
        'Thai': '🇹🇭',
        'American': '🇺🇸',
        'Mediterranean': '🌍',
        'Greek': '🇬🇷',
        'Spanish': '🇪🇸',
        'British': '🇬🇧',
        'Canadian': '🇨🇦',
        'Croatian': '🇭🇷',
        'Dutch': '🇳🇱',
        'Egyptian': '🇪🇬',
        'Filipino': '🇵🇭',
        'Irish': '🇮🇪',
        'Jamaican': '🇯🇲',
        'Kenyan': '🇰🇪',
        'Malaysian': '🇲🇾',
        'Moroccan': '🇲🇦',
        'Polish': '🇵🇱',
        'Portuguese': '🇵🇹',
        'Russian': '🇷🇺',
        'Tunisian': '🇹🇳',
        'Turkish': '🇹🇷',
        'Vietnamese': '🇻🇳'
    };
    return flagMap[cuisine] || '🌍';
}

// Error display function
function showError(title, message) {
    const mealNameEl = document.getElementById('mealName');
    const mealDescriptionEl = document.getElementById('mealDescription');
    const mealMetaEl = document.getElementById('mealMeta');
    const actionButtons = document.querySelector('.action-buttons');

    if (mealNameEl) mealNameEl.textContent = title || 'Error';
    if (mealDescriptionEl) mealDescriptionEl.textContent = message || 'An error occurred';

    // Hide other sections if they exist
    if (mealMetaEl) mealMetaEl.classList.add('hidden');
    if (actionButtons) actionButtons.classList.add('hidden');

    // Also clear any loading content
    const loadingSelectors = ['#ingredientsList', '#instructionsList', '#tipsList', '#equipmentList'];
    loadingSelectors.forEach(selector => {
        const el = document.querySelector(selector);
        if (el) el.innerHTML = '';
    });
}

// ========== EVENT LISTENERS ==========
function setupEventListeners(meal) {
    console.log('TheMealDB setupEventListeners called with meal:', meal?.strMeal);

    // Print button
    const printBtn = document.getElementById('printBtn');
    if (printBtn) {
        // Remove any existing listeners first to avoid duplicates
        const newPrintBtn = printBtn.cloneNode(true);
        printBtn.parentNode.replaceChild(newPrintBtn, printBtn);

        newPrintBtn.addEventListener('click', () => {
            window.print();
        });
    }

    // Share button - Downloads as JSON file
    const shareBtn = document.getElementById('shareBtn');
    if (shareBtn && meal && meal.strMeal) {
        // Only attach listener if this is a valid TheMealDB meal
        const newShareBtn = shareBtn.cloneNode(true);
        shareBtn.parentNode.replaceChild(newShareBtn, shareBtn);

        newShareBtn.addEventListener('click', () => {
            console.log('TheMealDB share button clicked for:', meal.strMeal);
            shareMealAsJSON(meal);
        });
    } else {
        console.log('Not attaching TheMealDB share listener - no valid meal data');
    }

    // Edit button - hide for TheMealDB meals since they can't be edited
    const editBtn = document.getElementById('editBtn');
    if (editBtn) {
        editBtn.classList.add('hidden');
    }
}

// ========== SHARE AS JSON ==========

function shareMealAsJSON(meal) {
    // Parse ingredients for the export
    const ingredients = parseIngredients(meal);

    // Parse instructions into array
    let instructions = [];
    if (meal.strInstructions) {
        instructions = meal.strInstructions.split(/\n|\.(?=\s|$)/)
            .filter(step => step.trim())
            .map(step => step.trim());
    }

    // Create export data for JSON file
    const exportData = {
        type: "TheMealDB Meal",
        id: meal.idMeal,
        name: meal.strMeal,
        description: meal.strInstructions ?
            meal.strInstructions.substring(0, 200) + '...' : '',
        image: meal.strMealThumb,
        ingredients: ingredients,
        instructions: instructions,
        category: meal.strCategory,
        cuisine: meal.strArea,
        youtube: meal.strYoutube,
        source: "TheMealDB API",
        shareDate: new Date().toISOString()
    };

    // Download as JSON file
    downloadAsJSON(meal, exportData);
}

function downloadAsJSON(meal, exportData) {
    try {
        const jsonString = JSON.stringify(exportData, null, 2);
        const blob = new Blob([jsonString], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${meal.strMeal.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_themealdb.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        // Show success message
        showNotification(`"${meal.strMeal}" exported as JSON file`, 'success');

    } catch (error) {
        console.error('Error exporting JSON:', error);
        showNotification('Error exporting meal', 'danger');
    }
}

// ========== NOTIFICATION FUNCTION ==========

function showNotification(message, type = 'info') {
    console.log(`${type}: ${message}`);

    // Remove any existing notification
    const existing = document.getElementById('mealDetailNotification');
    if (existing) existing.remove();

    // Create notification
    const notification = document.createElement('div');
    notification.id = 'mealDetailNotification';
    notification.className = `alert alert-${type} alert-dismissible fade show data-notification`;
    notification.innerHTML = `
        ${message}
        <button type="button" class="btn-close" onclick="this.parentElement.remove()"></button>
    `;

    document.body.appendChild(notification);

    // Auto-remove after 3 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 3000);
}