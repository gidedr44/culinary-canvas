// javaScript/import.js
document.addEventListener('DOMContentLoaded', async function () {
    console.log('Import page loaded');

    // Get DOM elements
    const jsonFileInput = document.getElementById('jsonFileInput');
    const importJsonBtn = document.getElementById('importJsonBtn');
    const importedMealsList = document.getElementById('importedMealsList');
    const importMessage = document.getElementById('importMessage');
    const clearImportedBtn = document.getElementById('clearImportedBtn');

    // ========== DATABASE INITIALIZATION ==========
    let db;
    try {
        // Initialize database
        db = new Dexie('MyMealDatabase');
        db.version(3).stores({
            meals: '++id, name, description, ingredients, instructions, imageUrl, prepTime, servings, difficulty, cuisine, nutrition, tips, equipment, createdAt'
        });

        await db.open();
        console.log('Database initialized for import page');

    } catch (error) {
        console.error('Database initialization error:', error);
        showMessage('Database connection error. Please refresh the page.', 'danger');
        disableButtons();
        return;
    }

    // ========== LOAD IMPORTED MEALS ==========
    async function loadImportedMeals() {
        try {
            // Get all meals
            const allMeals = await db.meals.orderBy('name').toArray();

            // Filter meals that are likely imported
            const importedMeals = allMeals.filter(meal => {
                // Check if it has imported characteristics
                const hasImportedSource = meal.source &&
                    (meal.source.includes('TheMealDB') ||
                        meal.source.includes('imported') ||
                        meal.source === 'TheMealDB API');

                // Check if ingredients/instructions are in array format
                const hasArrayFormat = Array.isArray(meal.ingredients) || Array.isArray(meal.instructions);

                // Check if it has youtube link
                const hasYoutubeLink = (meal.tips && meal.tips.includes('youtube')) ||
                    (meal.tips && meal.tips.includes('YouTube')) ||
                    meal.strYoutube;

                return hasImportedSource || hasArrayFormat || hasYoutubeLink;
            });

            updateImportedMealsDisplay(importedMeals);

        } catch (error) {
            console.error('Error loading imported meals:', error);
            showImportMessage(`Error loading imported meals: ${error.message}`, 'danger');
        }
    }

    function updateImportedMealsDisplay(meals) {
        importedMealsList.innerHTML = '';

        if (meals.length === 0) {
            importedMealsList.innerHTML = `
                <div class="col-12 text-center py-4">
                    <div class="alert alert-light">
                        <i class="bi bi-file-earmark-text fs-1 text-muted"></i>
                        <p class="mt-3">No imported meals yet. Upload some JSON files above!</p>
                        <p class="text-muted small">Imported meals will also appear in your "Your Created Meals" section.</p>
                    </div>
                </div>
            `;
            return;
        }

        meals.forEach(meal => {
            // Fix meal data for display
            const fixedMeal = fixMealDataForDisplay(meal);

            const imageUrl = fixedMeal.imageUrl || fixedMeal.image || 'images/ingredients.png';
            const cuisine = fixedMeal.cuisine || 'Unknown cuisine';
            const source = fixedMeal.source || 'Imported';

            const cardHtml = `
                <div class="col-6 col-md-4 col-lg-3">
                    <div class="card border-0 shadow-sm">
                        <div class="card-image-container position-relative">
                            <a href="mealdetail.html?id=${meal.id}" class="stretched-link meal-link">
                                <img src="${imageUrl}" class="card-img-top rounded" alt="${fixedMeal.name}" style="height: 150px; object-fit: cover;">
                            </a>
                        </div>
                        <div class="card-body p-2 position-relative">
                            <p class="card-text fw-semibold mb-1">
                                <a href="mealdetail.html?id=${meal.id}" class="text-dark text-decoration-none meal-link">${fixedMeal.name}</a>
                            </p>
                            <div class="mb-2">
                                <span class="badge bg-info">Imported</span>
                                <small class="text-muted d-block">${cuisine}</small>
                            </div>
                            <button class="btn btn-outline-danger btn-sm btn-delete-imported position-relative" data-id="${meal.id}" style="z-index: 10">
                                <i class="bi bi-trash"></i> Remove
                            </button>
                        </div>
                    </div>
                </div>
            `;
            importedMealsList.innerHTML += cardHtml;
        });

        console.log(`Displayed ${meals.length} imported meals`);

        // Attach delete button event listeners
        attachDeleteButtonListeners();
    }

    function fixMealDataForDisplay(meal) {
        // Create a copy to avoid modifying the original
        const fixedMeal = { ...meal };

        // Fix name
        fixedMeal.name = fixedMeal.name || fixedMeal.strMeal || 'Unnamed Meal';

        // Fix cuisine
        if (!fixedMeal.cuisine && fixedMeal.strArea) {
            fixedMeal.cuisine = fixedMeal.strArea;
        }

        // Fix image URL
        if (!fixedMeal.imageUrl && fixedMeal.image) {
            fixedMeal.imageUrl = fixedMeal.image;
        }
        if (!fixedMeal.imageUrl && fixedMeal.strMealThumb) {
            fixedMeal.imageUrl = fixedMeal.strMealThumb;
        }

        return fixedMeal;
    }

    // ========== ATTACH DELETE BUTTON LISTENERS ==========
    function attachDeleteButtonListeners() {
        // Remove existing listeners first
        document.querySelectorAll('.btn-delete-imported').forEach(button => {
            const newButton = button.cloneNode(true);
            button.parentNode.replaceChild(newButton, button);
        });

        // Add new listeners
        document.querySelectorAll('.btn-delete-imported').forEach(button => {
            button.addEventListener('click', async function (e) {
                e.preventDefault();
                e.stopPropagation(); // CRITICAL: Stop event from bubbling up

                console.log('Delete button clicked, event stopped');

                const mealId = Number(this.getAttribute('data-id'));
                console.log('Delete button clicked for ID:', mealId);

                if (!confirm('Are you sure you want to remove this imported meal?')) {
                    return;
                }

                try {
                    await db.meals.delete(mealId);
                    showMessage('Meal removed successfully', 'success');
                    await loadImportedMeals();
                } catch (error) {
                    console.error('Error deleting meal:', error);
                    showMessage('Error removing meal', 'danger');
                }
            });
        });

        // Also add click handlers to prevent card clicks when delete is clicked
        document.querySelectorAll('.btn-delete-imported').forEach(button => {
            // Add mousedown handler too to catch all interactions
            button.addEventListener('mousedown', function (e) {
                e.stopPropagation();
            });

            button.addEventListener('touchstart', function (e) {
                e.stopPropagation();
            });
        });

        console.log('Delete button listeners attached');
    }

    // ========== IMPORT FUNCTION ==========
    async function handleImportJson() {
        if (!jsonFileInput.files.length) {
            showImportMessage('Please select at least one JSON file', 'warning');
            return;
        }

        const files = Array.from(jsonFileInput.files);

        // Check all files are JSON
        for (const file of files) {
            if (!file.name.endsWith('.json')) {
                showImportMessage(`"${file.name}" is not a JSON file. Please select only .json files.`, 'danger');
                return;
            }
        }

        showImportMessage(`
            <div class="alert alert-info">
                <div class="d-flex align-items-center">
                    <div class="spinner-border spinner-border-sm me-2" role="status"></div>
                    <div>Importing ${files.length} file(s)... Please wait.</div>
                </div>
            </div>
        `);

        try {
            let totalImported = 0;
            let totalFailed = 0;
            const errors = [];

            for (const file of files) {
                try {
                    const text = await file.text();
                    const jsonData = JSON.parse(text);

                    const importResult = await importJsonData(jsonData);

                    if (importResult.success) {
                        totalImported += importResult.count;
                    } else {
                        errors.push(`${file.name}: ${importResult.error}`);
                        totalFailed++;
                    }

                } catch (error) {
                    console.error(`Error processing ${file.name}:`, error);
                    errors.push(`${file.name}: ${error.message}`);
                    totalFailed++;
                }
            }

            // Display results
            displayImportResults(totalImported, totalFailed, errors);

            // Reload imported meals
            await loadImportedMeals();

        } catch (error) {
            console.error('Import error:', error);
            showImportMessage(`Import failed: ${error.message}`, 'danger');
        }

        // Clear file input
        jsonFileInput.value = '';
    }

    async function importJsonData(jsonData) {
        try {
            // Check which format we have
            if (jsonData.app === "The Culinary Canvas" && jsonData.meals) {
                // App backup format
                return await importAppBackup(jsonData.meals);

            } else if (jsonData.type === "TheMealDB Meal" && jsonData.name) {
                // Your custom TheMealDB format (the one you uploaded)
                return await importCustomMealDB(jsonData);

            } else if (jsonData.strMeal) {
                // Original TheMealDB API format
                return await importTheMealDB(jsonData);

            } else if (jsonData.meals && Array.isArray(jsonData.meals)) {
                // TheMealDB array format
                return await importTheMealDBArray(jsonData.meals);

            } else if (jsonData.name) {
                // Simple meal format
                return await importSimpleMeal(jsonData);

            } else {
                return { success: false, count: 0, error: 'Unsupported JSON format' };
            }

        } catch (error) {
            return { success: false, count: 0, error: error.message };
        }
    }

    async function importAppBackup(meals) {
        let count = 0;
        for (const meal of meals) {
            try {
                const { id, ...mealData } = meal;
                mealData.createdAt = mealData.createdAt || new Date().toISOString();
                mealData.source = mealData.source || 'imported';
                await db.meals.add(mealData);
                count++;
            } catch (error) {
                console.warn('Failed to import meal:', error);
            }
        }
        return { success: true, count };
    }

    async function importCustomMealDB(jsonData) {
        console.log('Importing custom TheMealDB format:', jsonData.name);

        // Use the provided description, or create one if missing
        let description = jsonData.description || '';

        // If description is too long (likely full instructions), shorten it
        if (description.length > 200) {
            const firstSentence = description.split('.')[0];
            description = firstSentence.length > 150 ?
                firstSentence.substring(0, 150) + '...' :
                firstSentence;
        }

        // If still no description, create from instructions
        if (!description.trim() && jsonData.instructions) {
            if (Array.isArray(jsonData.instructions)) {
                description = jsonData.instructions[0] || '';
            } else {
                const firstSentence = jsonData.instructions.split('.')[0];
                description = firstSentence.length > 150 ?
                    firstSentence.substring(0, 150) + '...' :
                    firstSentence;
            }
        }

        // Transform your custom format to match database schema
        const mealData = {
            name: jsonData.name,
            description: description.trim(),
            ingredients: Array.isArray(jsonData.ingredients) ?
                jsonData.ingredients.map(ing => `• ${ing}`).join('\n') :
                jsonData.ingredients || '',
            instructions: Array.isArray(jsonData.instructions) ?
                jsonData.instructions.map((step, i) => `${i + 1}. ${step}`).join('\n') :
                jsonData.instructions || '',
            imageUrl: jsonData.image || '',
            cuisine: jsonData.cuisine || '',
            prepTime: '',
            servings: '',
            difficulty: '',
            nutrition: '',
            tips: jsonData.youtube ? `Watch tutorial: ${jsonData.youtube}` : '',
            equipment: '',
            createdAt: new Date().toISOString(),
            source: 'imported'
        };

        const id = await db.meals.add(mealData);
        console.log(`Meal imported with ID: ${id}`);
        return { success: true, count: 1, id: id };
    }

    async function importTheMealDB(apiMeal) {
        // Transform original TheMealDB format
        const mealData = transformTheMealDBToDatabaseFormat(apiMeal);
        const id = await db.meals.add(mealData);
        return { success: true, count: 1, id: id };
    }

    async function importTheMealDBArray(meals) {
        let count = 0;
        for (const apiMeal of meals) {
            if (apiMeal.strMeal) {
                const mealData = transformTheMealDBToDatabaseFormat(apiMeal);
                await db.meals.add(mealData);
                count++;
            }
        }
        return { success: true, count };
    }

    async function importSimpleMeal(jsonData) {
        // Create a short description from instructions if not provided
        let description = jsonData.description || '';
        if (!description && jsonData.instructions) {
            if (Array.isArray(jsonData.instructions)) {
                description = jsonData.instructions[0] || '';
            } else {
                const firstSentence = jsonData.instructions.split('.')[0];
                description = firstSentence.length > 150 ?
                    firstSentence.substring(0, 150) + '...' :
                    firstSentence;
            }
        }

        const mealData = {
            name: jsonData.name,
            description: description,
            ingredients: jsonData.ingredients || '',
            instructions: jsonData.instructions || '',
            imageUrl: jsonData.imageUrl || jsonData.image || '',
            cuisine: jsonData.cuisine || '',
            prepTime: jsonData.prepTime || '',
            servings: jsonData.servings || '',
            difficulty: jsonData.difficulty || '',
            nutrition: jsonData.nutrition || '',
            tips: jsonData.tips || '',
            equipment: jsonData.equipment || '',
            createdAt: new Date().toISOString(),
            source: 'imported'
        };

        const id = await db.meals.add(mealData);
        return { success: true, count: 1, id: id };
    }

    // In import.js, update the transformTheMealDBToDatabaseFormat function:
    function transformTheMealDBToDatabaseFormat(apiMeal) {
        // Parse ingredients
        let ingredients = '';
        for (let i = 1; i <= 20; i++) {
            const ing = apiMeal[`strIngredient${i}`];
            const measure = apiMeal[`strMeasure${i}`];
            if (ing && ing.trim()) {
                ingredients += `• ${measure ? measure.trim() + ' ' : ''}${ing.trim()}\n`;
            }
        }

        // Parse instructions
        let instructions = '';
        if (apiMeal.strInstructions) {
            const steps = apiMeal.strInstructions.split(/\n|\.(?=\s|$)/)
                .filter(step => step.trim())
                .map((step, i) => `${i + 1}. ${step.trim()}`);
            instructions = steps.join('\n');
        }

        // For TheMealDB API, create a short description from instructions
        let description = '';
        if (apiMeal.strInstructions) {
            // Take first sentence (up to first period)
            const firstSentence = apiMeal.strInstructions.split('.')[0];
            description = firstSentence.length > 150 ?
                firstSentence.substring(0, 150) + '...' :
                firstSentence;
        }

        // If no description created, use a default
        if (!description.trim()) {
            description = `A delicious ${apiMeal.strCategory || ''} recipe from ${apiMeal.strArea || 'TheMealDB'}`;
        }

        return {
            name: apiMeal.strMeal,
            description: description.trim(),
            ingredients: ingredients.trim(),
            instructions: instructions.trim(),
            imageUrl: apiMeal.strMealThumb || '',
            cuisine: apiMeal.strArea || '',
            prepTime: '',
            servings: '',
            difficulty: '',
            nutrition: '',
            tips: apiMeal.strYoutube ? `Watch tutorial: ${apiMeal.strYoutube}` : '',
            equipment: '',
            createdAt: new Date().toISOString(),
            source: 'TheMealDB-imported'
        };
    }

    function displayImportResults(totalImported, totalFailed, errors) {
        let html = '';

        if (totalImported > 0) {
            html += `
                <div class="alert alert-success">
                    <i class="bi bi-check-circle-fill"></i>
                    <strong>Success!</strong> Imported ${totalImported} meal(s)
                    ${totalFailed > 0 ? `(${totalFailed} failed)` : ''}
                </div>
            `;
        }

        if (errors.length > 0) {
            html += `
                <div class="alert alert-warning mt-2">
                    <h6><i class="bi bi-exclamation-triangle"></i> ${totalFailed} file(s) had issues:</h6>
                    <ul class="small mb-0">
                        ${errors.map(err => `<li>${err}</li>`).join('')}
                    </ul>
                </div>
            `;
        }

        if (totalImported === 0 && errors.length === 0) {
            html = `<div class="alert alert-info">No meals were imported from the selected files.</div>`;
        }

        showImportMessage(html);
    }

    // ========== CLEAR ALL IMPORTED ==========
    async function clearAllImported() {
        if (!confirm('⚠️ Remove ALL imported meals? This cannot be undone.')) return;

        try {
            // Get all meals first
            const allMeals = await db.meals.toArray();

            // Identify imported meals
            const importedMeals = allMeals.filter(meal => {
                const hasImportedSource = meal.source &&
                    (meal.source.includes('TheMealDB') ||
                        meal.source.includes('imported') ||
                        meal.source === 'TheMealDB API');
                const hasArrayFormat = Array.isArray(meal.ingredients) || Array.isArray(meal.instructions);
                const hasYoutubeLink = (meal.tips && meal.tips.includes('youtube')) ||
                    (meal.tips && meal.tips.includes('YouTube'));

                return hasImportedSource || hasArrayFormat || hasYoutubeLink;
            });

            // Delete them
            for (const meal of importedMeals) {
                await db.meals.delete(meal.id);
            }

            showMessage(`Removed ${importedMeals.length} imported meals`, 'success');
            await loadImportedMeals();

        } catch (error) {
            console.error('Error clearing imported meals:', error);
            showMessage('Error clearing imported meals', 'danger');
        }
    }

    // ========== HELPER FUNCTIONS ==========
    function showImportMessage(message, type = '') {
        if (!importMessage) return;

        if (type) {
            importMessage.innerHTML = `
                <div class="alert alert-${type} alert-dismissible fade show">
                    ${message}
                    <button type="button" class="btn-close" onclick="this.parentElement.remove()"></button>
                </div>
            `;
        } else {
            importMessage.innerHTML = message;
        }

        importMessage.style.display = 'block';
    }

    function showMessage(message, type = 'info') {
        console.log(`${type}: ${message}`);

        // Create a simple alert
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
        alertDiv.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 300px;';
        alertDiv.innerHTML = `
            ${message}
            <button type="button" class="btn-close" onclick="this.parentElement.remove()"></button>
        `;

        document.body.appendChild(alertDiv);

        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.remove();
            }
        }, 3000);
    }

    function disableButtons() {
        if (importJsonBtn) importJsonBtn.disabled = true;
        if (clearImportedBtn) clearImportedBtn.disabled = true;
        if (jsonFileInput) jsonFileInput.disabled = true;
    }

    // ========== EVENT LISTENERS ==========
    if (importJsonBtn) {
        importJsonBtn.addEventListener('click', handleImportJson);
    }

    if (clearImportedBtn) {
        clearImportedBtn.addEventListener('click', clearAllImported);
    }

    // ========== INITIALIZE ==========
    // Load imported meals on page load
    await loadImportedMeals();

    console.log('Import page initialized successfully');
});