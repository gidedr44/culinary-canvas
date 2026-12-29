// javaScript/createedit.js - FIXED with proper form state management
document.addEventListener('DOMContentLoaded', function () {
    localStorage.setItem('mealReferrer', 'user-meals');
    console.log('Create/Edit page loaded');

    // Get DOM elements
    const mealForm = document.getElementById('createMealForm');
    const userMealList = document.getElementById('userMealList');
    const formTitle = document.getElementById('form-title');
    const saveMealBtn = document.getElementById('saveMealBtn');
    const cancelEditBtn = document.getElementById('cancelEditBtn');
    const mealIdInput = document.getElementById('mealId');

    // ========== LOAD ALL MEALS (USER CREATED + IMPORTED) ==========
    async function loadAllMeals() {
        try {
            // Get ALL meals from database
            const allMeals = await db.meals.orderBy('name').toArray();

            userMealList.innerHTML = '';

            if (allMeals.length === 0) {
                userMealList.innerHTML = `
                    <div class="col-12 text-center py-4">
                        <div class="alert alert-light">
                            <i class="bi bi-egg-fried fs-1 text-muted"></i>
                            <p class="mt-3">No meals yet.</p>
                            <p class="text-muted small">Create meals or import them to see them here.</p>
                        </div>
                    </div>
                `;
                return;
            }

            allMeals.forEach(meal => {
                const imageUrl = meal.imageUrl || 'images/ingredients.png';
                const cuisine = meal.cuisine || 'Not specified';
                const source = meal.source || 'user-created';

                // Add source badge
                const sourceBadge = source === 'user-created' ?
                    '<span class="badge bg-success me-1">Created</span>' :
                    '<span class="badge bg-info me-1">Imported</span>';

                const cardHtml = `
                    <div class="col-6 col-md-4 col-lg-3">
                        <div class="card border-0 shadow-sm">
                            <a href="mealdetail.html?id=${meal.id}" class="text-decoration-none">
                                <img src="${imageUrl}" class="card-img-top rounded" alt="${meal.name}" style="height: 150px; object-fit: cover;">
                            </a>
                            <div class="card-body p-2">
                                <p class="card-text fw-semibold mb-1">
                                    <a href="mealdetail.html?id=${meal.id}" class="text-dark text-decoration-none">${meal.name}</a>
                                </p>
                                <div class="mb-2">
                                    ${sourceBadge}
                                    <small class="text-muted">${cuisine}</small>
                                </div>
                                <div class="d-flex gap-1">
                                    <button class="btn btn-primary-red btn-sm btn-edit me-1" data-id="${meal.id}">Edit</button>
                                    <button class="btn btn-outline-danger btn-sm btn-delete" data-id="${meal.id}">Delete</button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                userMealList.innerHTML += cardHtml;
            });

            console.log(`Loaded ${allMeals.length} total meals (user-created + imported)`);

        } catch (error) {
            console.error('Error loading meals:', error);
            userMealList.innerHTML = `
                <div class="col-12 text-center py-4">
                    <div class="alert alert-danger">
                        <i class="bi bi-exclamation-triangle"></i>
                        <p class="mt-2">Error loading meals</p>
                    </div>
                </div>
            `;
        }
    }

    // ========== CREATE/EDIT MEAL FORM ==========
    async function handleFormSubmit(event) {
        event.preventDefault();

        const mealId = Number(mealIdInput.value);
        const name = document.getElementById('mealName').value.trim();
        const description = document.getElementById('mealDescription').value.trim();
        const ingredients = document.getElementById('mealIngredients').value.trim();
        const instructions = document.getElementById('mealInstructions').value.trim();

        // Basic validation
        if (!name || !ingredients || !instructions) {
            showMessage('Please fill in all required fields: Name, Ingredients, Instructions', 'warning');
            return;
        }

        // Ensure description is not too long (max 200 chars)
        const shortDescription = description.length > 200 ?
            description.substring(0, 200) + '...' :
            description;

        const mealData = {
            name,
            description: shortDescription,
            ingredients,
            instructions,
            prepTime: document.getElementById('mealPrepTime').value.trim(),
            servings: document.getElementById('mealServings').value.trim(),
            difficulty: document.getElementById('mealDifficulty').value,
            cuisine: document.getElementById('mealCuisine').value.trim(),
            nutrition: document.getElementById('mealNutrition').value.trim(),
            tips: document.getElementById('mealTips').value.trim(),
            equipment: document.getElementById('mealEquipment').value.trim(),
            createdAt: new Date().toISOString(),
            source: 'user-created'
        };

        // Handle image upload
        const imageFile = document.getElementById('mealImage').files[0];
        if (imageFile) {
            mealData.imageUrl = await readImageAsDataURL(imageFile);
        }

        try {
            if (mealId) {
                // Update existing meal
                await db.meals.update(mealId, mealData);
                showMessage('Meal updated successfully!', 'success');
            } else {
                // Create new meal
                await db.meals.add(mealData);
                showMessage('Meal created successfully!', 'success');
            }

            resetForm();
            await loadAllMeals();

        } catch (error) {
            console.error('Error saving meal:', error);
            showMessage('Error saving meal: ' + error.message, 'danger');
        }
    }

    function handleEditClick(mealId) {
        db.meals.get(mealId).then(meal => {
            if (!meal) {
                showMessage('Meal not found', 'warning');
                return;
            }

            mealIdInput.value = meal.id;
            document.getElementById('mealName').value = meal.name || '';
            document.getElementById('mealDescription').value = meal.description || '';
            document.getElementById('mealIngredients').value = meal.ingredients || '';
            document.getElementById('mealInstructions').value = meal.instructions || '';
            document.getElementById('mealPrepTime').value = meal.prepTime || '';
            document.getElementById('mealServings').value = meal.servings || '';
            document.getElementById('mealDifficulty').value = meal.difficulty || '';
            document.getElementById('mealCuisine').value = meal.cuisine || '';
            document.getElementById('mealNutrition').value = meal.nutrition || '';
            document.getElementById('mealTips').value = meal.tips || '';
            document.getElementById('mealEquipment').value = meal.equipment || '';

            formTitle.textContent = 'Edit Your Meal';
            saveMealBtn.textContent = 'Update Meal';
            cancelEditBtn.style.display = 'inline-block';

            window.scrollTo({ top: 0, behavior: 'smooth' });
            showMessage(`Editing: ${meal.name}`, 'info');
        }).catch(error => {
            console.error('Error loading meal for editing:', error);
            showMessage('Error loading meal for editing', 'danger');
        });
    }

    function handleDeleteClick(mealId) {
        if (!confirm('Delete this meal?')) return;

        db.meals.delete(mealId).then(() => {
            loadAllMeals();
            showMessage('Meal deleted', 'success');

            // If we were editing this meal, reset the form
            if (Number(mealIdInput.value) === mealId) {
                resetForm();
            }
        }).catch(error => {
            console.error('Error deleting:', error);
            showMessage('Error deleting meal', 'danger');
        });
    }

    function resetForm() {
        mealForm.reset();
        mealIdInput.value = '';
        formTitle.textContent = 'Create Your Meal';
        saveMealBtn.textContent = 'Save Meal';
        cancelEditBtn.style.display = 'none';

        // Clear file input
        document.getElementById('mealImage').value = '';

        console.log('Form reset to create mode');
    }

    function readImageAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // ========== HELPER FUNCTIONS ==========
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

    // ========== INITIALIZE ==========
    function initialize() {
        // Check URL for edit parameter
        const urlParams = new URLSearchParams(window.location.search);
        const editId = urlParams.get('edit');

        if (editId) {
            // If edit parameter exists, load that meal for editing
            console.log('Edit parameter detected in URL:', editId);
            handleEditClick(Number(editId));
        } else {
            // Otherwise, reset to create mode
            resetForm();
        }

        // Form submission
        mealForm.addEventListener('submit', handleFormSubmit);

        // Edit/Delete buttons (event delegation)
        userMealList.addEventListener('click', (event) => {
            const target = event.target;

            if (target.classList.contains('btn-edit')) {
                const mealId = Number(target.getAttribute('data-id'));
                handleEditClick(mealId);
                event.preventDefault();
            }

            if (target.classList.contains('btn-delete')) {
                const mealId = Number(target.getAttribute('data-id'));
                handleDeleteClick(mealId);
                event.preventDefault();
            }
        });

        // Cancel button
        cancelEditBtn.addEventListener('click', resetForm);

        // Load ALL meals (user-created + imported)
        loadAllMeals();

        console.log('Create/Edit page initialized');
    }

    // Start everything
    initialize();
});