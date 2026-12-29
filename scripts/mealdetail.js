// mealdetail.js - Add element existence checks
document.addEventListener('DOMContentLoaded', async () => {
    console.log('=== mealdetail.js STARTING ===');

    // Check if we're on the meal detail page
    if (!document.getElementById('mealName')) {
        console.log('Not on meal detail page, skipping meal detail initialization');
        return;
    }

    // Check URL parameters FIRST
    const urlParams = new URLSearchParams(window.location.search);
    const mealId = Number(urlParams.get('id'));
    const source = urlParams.get('source');

    console.log('URL params:', { mealId, source });

    // If it's explicitly a TheMealDB meal, let the other script handle it
    if (source === 'themealdb') {
        console.log('TheMealDB meal detected, EXITING mealdetail.js');
        return;
    }

    // If no meal ID, exit
    if (!mealId) {
        console.log('No meal ID found');
        showError('Meal not found', 'Please go back and select a valid meal.');
        return;
    }

    console.log('This is a USER-CREATED meal, proceeding...');

    // ========== DATABASE INITIALIZATION ==========
    let db;
    try {
        db = new Dexie('MyMealDatabase');
        db.version(3).stores({
            meals: '++id, name, description, ingredients, instructions, imageUrl, prepTime, servings, difficulty, cuisine, nutrition, tips, equipment, createdAt'
        });
        await db.open();
        console.log('Database initialized for meal detail page');
    } catch (error) {
        console.error('Database initialization error:', error);
        showError('Cannot connect to database. Please refresh the page.');
        return;
    }

    // Fetch the meal from the Dexie database
    try {
        const meal = await db.meals.get(mealId);

        if (!meal) {
            showError('Meal not found', 'Could not find this meal in your database.');
            return;
        }

        console.log('User-created meal loaded:', meal.name);

        // Fix imported meal data
        const fixedMeal = fixImportedMealData(meal);

        // Display the meal
        displayMeal(fixedMeal);

        // Set up event listeners for buttons
        setupEventListeners(mealId, fixedMeal);

    } catch (error) {
        console.error('Failed to load meal:', error);
        showError('Error', 'There was an error loading this meal.');
    }
});

// ========== FIX IMPORTED MEAL DATA ==========
function fixImportedMealData(meal) {
    if (!meal) return meal;

    // Create a copy to avoid modifying the original
    const fixedMeal = { ...meal };

    // name
    fixedMeal.name = fixedMeal.name || fixedMeal.strMeal || 'Unnamed Meal';

    // description - only if it's missing or too long (like full instructions)
    if (fixedMeal.description) {
        // Check if description is actually instructions (longer than 200 chars)
        if (fixedMeal.description.length > 200 &&
            fixedMeal.description === fixedMeal.instructions) {
            // It's actually instructions, create a short description
            const firstSentence = fixedMeal.description.split('.')[0];
            fixedMeal.description = firstSentence.length > 150 ?
                firstSentence.substring(0, 150) + '...' :
                firstSentence;
        }
    } else {
        // No description, create one from instructions
        if (fixedMeal.instructions) {
            const firstSentence = fixedMeal.instructions.split('.')[0];
            fixedMeal.description = firstSentence.length > 150 ?
                firstSentence.substring(0, 150) + '...' :
                firstSentence;
        } else if (fixedMeal.strInstructions) {
            const firstSentence = fixedMeal.strInstructions.split('.')[0];
            fixedMeal.description = firstSentence.length > 150 ?
                firstSentence.substring(0, 150) + '...' :
                firstSentence;
        }
    }

    // Ensure description exists
    if (!fixedMeal.description || !fixedMeal.description.trim()) {
        fixedMeal.description = `A delicious ${fixedMeal.cuisine || ''} recipe`;
    }

    // ingredients if it's an array
    if (Array.isArray(fixedMeal.ingredients)) {
        fixedMeal.ingredients = fixedMeal.ingredients
            .map(ing => ing.trim())
            .filter(ing => ing.length > 0)
            .map(ing => `• ${ing}`)
            .join('\n');
    } else if (!fixedMeal.ingredients) {
        // Try to build ingredients from TheMealDB format
        let ingredients = '';
        for (let i = 1; i <= 20; i++) {
            const ing = fixedMeal[`strIngredient${i}`];
            const measure = fixedMeal[`strMeasure${i}`];
            if (ing && ing.trim()) {
                ingredients += `• ${measure ? measure.trim() + ' ' : ''}${ing.trim()}\n`;
            }
        }
        if (ingredients) {
            fixedMeal.ingredients = ingredients.trim();
        }
    }
    fixedMeal.ingredients = fixedMeal.ingredients || '';

    // Fix instructions if it's an array
    if (Array.isArray(fixedMeal.instructions)) {
        fixedMeal.instructions = fixedMeal.instructions
            .map(step => step.trim())
            .filter(step => step.length > 0)
            .map((step, i) => `${i + 1}. ${step}`)
            .join('\n');
    } else if (!fixedMeal.instructions && fixedMeal.strInstructions) {
        // Parse from TheMealDB format
        const steps = fixedMeal.strInstructions.split(/\n|\.(?=\s|$)/)
            .filter(step => step.trim())
            .map((step, i) => `${i + 1}. ${step.trim()}`);
        fixedMeal.instructions = steps.join('\n');
    }
    fixedMeal.instructions = fixedMeal.instructions || '';

    // Rest of the function remains the same...
    // Fix image URL
    if (!fixedMeal.imageUrl && fixedMeal.image) {
        fixedMeal.imageUrl = fixedMeal.image;
    }
    if (!fixedMeal.imageUrl && fixedMeal.strMealThumb) {
        fixedMeal.imageUrl = fixedMeal.strMealThumb;
    }

    // Fix cuisine
    if (!fixedMeal.cuisine && fixedMeal.strArea) {
        fixedMeal.cuisine = fixedMeal.strArea;
    }
    if (!fixedMeal.cuisine && fixedMeal.cuisineType) {
        fixedMeal.cuisine = fixedMeal.cuisineType;
    }
    fixedMeal.cuisine = fixedMeal.cuisine || 'Not specified';

    // Fix prep time
    if (!fixedMeal.prepTime && fixedMeal.prepTimeMinutes) {
        fixedMeal.prepTime = `${fixedMeal.prepTimeMinutes} minutes`;
    }
    fixedMeal.prepTime = fixedMeal.prepTime || 'Not specified';

    // Fix servings
    fixedMeal.servings = fixedMeal.servings || 'Not specified';

    // Fix difficulty
    fixedMeal.difficulty = fixedMeal.difficulty || 'Not specified';

    // Fix nutrition
    fixedMeal.nutrition = fixedMeal.nutrition || '';

    // Fix tips
    if (!fixedMeal.tips && fixedMeal.strYoutube) {
        fixedMeal.tips = `Watch tutorial: ${fixedMeal.strYoutube}`;
    } else if (!fixedMeal.tips && fixedMeal.youtube) {
        fixedMeal.tips = `Watch tutorial: ${fixedMeal.youtube}`;
    }
    fixedMeal.tips = fixedMeal.tips || '';

    // Fix equipment
    fixedMeal.equipment = fixedMeal.equipment || '';

    return fixedMeal;
}

// ========== DISPLAY MEAL ==========
function displayMeal(meal) {
    try {
        console.log('Displaying meal:', meal.name);

        // Set the page title
        document.title = `${meal.name} - The Culinary Canvas`;

        // Set header
        const mealNameEl = document.getElementById('mealName');
        const mealDescriptionEl = document.getElementById('mealDescription');

        if (mealNameEl) mealNameEl.textContent = meal.name || 'Unnamed Meal';
        if (mealDescriptionEl) {
            // Show description, or a default if empty
            if (meal.description && meal.description.trim) {
                mealDescriptionEl.textContent = meal.description.trim();
            } else {
                mealDescriptionEl.textContent = `A delicious ${meal.cuisine || ''} recipe`;
            }
        }

        // Set image
        const mealImage = document.getElementById('mealImage');
        if (mealImage) {
            if (meal.imageUrl) {
                mealImage.src = meal.imageUrl;
                mealImage.alt = meal.name || 'Meal image';
            } else {
                mealImage.src = 'images/ingredients.png';
                mealImage.alt = 'No image available';
            }
        }

        // Set meal meta information
        const mealMeta = document.getElementById('mealMeta');
        if (mealMeta) {
            if (meal.prepTime || meal.servings || meal.difficulty || meal.cuisine) {
                mealMeta.style.display = 'flex';
                mealMeta.innerHTML = ''; // Clear existing content

                if (meal.prepTime && meal.prepTime !== 'Not specified') {
                    mealMeta.innerHTML += `<div class="meta-item">⏱️ ${meal.prepTime}</div>`;
                }
                if (meal.servings && meal.servings !== 'Not specified') {
                    mealMeta.innerHTML += `<div class="meta-item">🍽️ ${meal.servings}</div>`;
                }
                if (meal.difficulty && meal.difficulty !== 'Not specified') {
                    mealMeta.innerHTML += `<div class="meta-item">${getDifficultyIcon(meal.difficulty)} ${meal.difficulty}</div>`;
                }
                if (meal.cuisine && meal.cuisine !== 'Not specified') {
                    mealMeta.innerHTML += `<div class="meta-item">${getCuisineFlag(meal.cuisine)} ${meal.cuisine}</div>`;
                }

                // Hide meta section if nothing to show
                if (mealMeta.innerHTML.trim() === '') {
                    mealMeta.style.display = 'none';
                }
            } else {
                mealMeta.style.display = 'none';
            }
        }

        // Set Ingredients
        const ingredientsList = document.getElementById('ingredientsList');
        if (ingredientsList) {
            ingredientsList.innerHTML = ''; // Clear loading text
            if (meal.ingredients && meal.ingredients.trim()) {
                const ingredients = meal.ingredients.split('\n');
                ingredients.forEach(item => {
                    if (item.trim()) { // Only add non-empty lines
                        const li = document.createElement('li');
                        li.textContent = item.replace(/^[•\-\*]\s*/, ''); // Remove bullet points if present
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
            if (meal.instructions && meal.instructions.trim()) {
                const instructions = meal.instructions.split('\n');
                instructions.forEach(step => {
                    if (step.trim()) { // Only add non-empty lines
                        const li = document.createElement('li');
                        li.textContent = step.replace(/^\d+\.\s*/, ''); // Remove numbers if present
                        instructionsList.appendChild(li);
                    }
                });
            } else {
                instructionsList.innerHTML = '<li>No instructions available</li>';
            }
        }

        // Set Nutrition & Tips
        const nutritionTips = document.getElementById('nutritionTips');
        if (nutritionTips) {
            if (meal.nutrition && meal.nutrition.trim()) {
                nutritionTips.innerHTML = `<p><strong>Nutrition:</strong><br>${meal.nutrition}</p>`;
            } else {
                nutritionTips.innerHTML = '<p>No nutrition information available.</p>';
            }
        }

        const tipsList = document.getElementById('tipsList');
        if (tipsList) {
            // Safely handle tips - could be string, array, or undefined
            let tipsContent = '';

            if (meal.tips) {
                if (Array.isArray(meal.tips)) {
                    // If tips is an array, join with newlines
                    tipsContent = meal.tips.join('\n');
                } else if (typeof meal.tips === 'string') {
                    // If tips is a string, use it directly
                    tipsContent = meal.tips;
                }
            }

            if (tipsContent.trim()) {
                tipsList.innerHTML = '';
                const tips = tipsContent.split('\n');
                tips.forEach(tip => {
                    if (tip.trim()) {
                        const li = document.createElement('li');
                        li.textContent = tip.replace(/^[•\-\*]\s*/, '');
                        tipsList.appendChild(li);
                    }
                });
            } else {
                tipsList.innerHTML = '<li>No cooking tips available.</li>';
            }
        }

        // Set Cooking Notes
        const prepTimeEl = document.getElementById('prepTime');
        const servingsEl = document.getElementById('servings');
        const difficultyEl = document.getElementById('difficulty');
        const cuisineEl = document.getElementById('cuisine');

        if (prepTimeEl) prepTimeEl.textContent = meal.prepTime;
        if (servingsEl) servingsEl.textContent = meal.servings;
        if (difficultyEl) difficultyEl.textContent = meal.difficulty;
        if (cuisineEl) cuisineEl.textContent = meal.cuisine;

        // Set Equipment
        const equipmentList = document.getElementById('equipmentList');
        if (equipmentList) {
            // Safely handle equipment
            let equipmentContent = '';

            if (meal.equipment) {
                if (Array.isArray(meal.equipment)) {
                    equipmentContent = meal.equipment.join('\n');
                } else if (typeof meal.equipment === 'string') {
                    equipmentContent = meal.equipment;
                }
            }

            if (equipmentContent.trim()) {
                equipmentList.innerHTML = '';
                const equipment = equipmentContent.split('\n');
                equipment.forEach(item => {
                    if (item.trim()) {
                        const li = document.createElement('li');
                        li.textContent = item;
                        equipmentList.appendChild(li);
                    }
                });
            } else {
                equipmentList.innerHTML = '<li>No equipment specified</li>';
            }
        }

        // Show/hide edit button based on meal source
        const editBtn = document.getElementById('editBtn');
        if (editBtn) {
            // Optional: Hide edit button for certain imported sources
            if (meal.source && meal.source === 'TheMealDB') {
                editBtn.style.display = 'none';
            } else {
                editBtn.style.display = 'inline-block';
            }
        }
    } catch (error) {
        console.error('Error displaying meal:', error);
        showError('Error', 'There was an error loading this meal. Please try again.');
    }
}

// ========== HELPER FUNCTIONS ==========
function getDifficultyIcon(difficulty) {
    const iconMap = {
        'Easy': '🟢',
        'Medium': '🟡',
        'Hard': '🔴',
        'Beginner': '🟢',
        'Intermediate': '🟡',
        'Advanced': '🔴'
    };
    return iconMap[difficulty] || '⚪';
}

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

function showError(title, message) {
    console.error(title + ': ' + message);

    try {
        const mealNameEl = document.getElementById('mealName');
        const mealDescriptionEl = document.getElementById('mealDescription');
        const mealMetaEl = document.getElementById('mealMeta');
        const actionButtons = document.querySelector('.action-buttons');

        if (mealNameEl) mealNameEl.textContent = title || 'Error';
        if (mealDescriptionEl) mealDescriptionEl.textContent = message || 'An error occurred';

        // Hide other sections if they exist
        if (mealMetaEl) mealMetaEl.style.display = 'none';
        if (actionButtons) actionButtons.style.display = 'none';

        // Also clear any loading content
        const loadingSelectors = ['#ingredientsList', '#instructionsList', '#tipsList', '#equipmentList'];
        loadingSelectors.forEach(selector => {
            const el = document.querySelector(selector);
            if (el) el.innerHTML = '';
        });

    } catch (innerError) {
        console.error('Error in showError function:', innerError);
    }
}

// ========== EVENT LISTENERS ==========
function setupEventListeners(mealId, meal) {
    console.log('Local setupEventListeners called for meal:', meal?.name);

    // Remove any existing event listeners first
    removeAllEventListeners();

    // Print button
    const printBtn = document.getElementById('printBtn');
    if (printBtn) {
        printBtn.addEventListener('click', () => {
            console.log('Local print button clicked');
            window.print();
        });
    }

    // Share button
    const shareBtn = document.getElementById('shareBtn');
    if (shareBtn) {
        shareBtn.addEventListener('click', () => {
            console.log('Local share button clicked for:', meal.name);
            shareMealAsJSON(meal);
        });
    }

    // Edit button
    const editBtn = document.getElementById('editBtn');
    if (editBtn && editBtn.style.display !== 'none') {
        editBtn.addEventListener('click', () => {
            console.log('Local edit button clicked');
            editMeal(mealId);
        });
    }
}

// Helper function to remove all event listeners
function removeAllEventListeners() {
    const printBtn = document.getElementById('printBtn');
    const shareBtn = document.getElementById('shareBtn');
    const editBtn = document.getElementById('editBtn');

    if (printBtn) {
        const newPrintBtn = printBtn.cloneNode(true);
        printBtn.parentNode.replaceChild(newPrintBtn, printBtn);
    }

    if (shareBtn) {
        const newShareBtn = shareBtn.cloneNode(true);
        shareBtn.parentNode.replaceChild(newShareBtn, shareBtn);
    }

    if (editBtn) {
        const newEditBtn = editBtn.cloneNode(true);
        editBtn.parentNode.replaceChild(newEditBtn, editBtn);
    }
}

// ========== SHARE AS JSON ==========
function shareMealAsJSON(meal) {
    console.log('Sharing meal:', meal.name);

    // Prepare meal data for export
    const exportData = {
        type: "The Culinary Canvas Meal",
        id: meal.id,
        name: meal.name,
        description: meal.description || '',
        ingredients: meal.ingredients ?
            meal.ingredients.split('\n').filter(line => line.trim()) : [],
        instructions: meal.instructions ?
            meal.instructions.split('\n').filter(line => line.trim()) : [],
        imageUrl: meal.imageUrl || '',
        prepTime: meal.prepTime || '',
        servings: meal.servings || '',
        difficulty: meal.difficulty || '',
        cuisine: meal.cuisine || '',
        nutrition: meal.nutrition || '',
        tips: meal.tips ? meal.tips.split('\n').filter(line => line.trim()) : [],
        equipment: meal.equipment ? meal.equipment.split('\n').filter(line => line.trim()) : [],
        createdAt: meal.createdAt || new Date().toISOString(),
        source: "The Culinary Canvas",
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
        a.download = `${meal.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        console.log('JSON downloaded successfully');
    } catch (error) {
        console.error('Error downloading JSON:', error);
        alert('Failed to download JSON file');
    }
}

// ========== EDIT MEAL ==========
function editMeal(mealId) {
    if (mealId) {
        window.location.href = `createedit.html?edit=${mealId}`;
    }
}