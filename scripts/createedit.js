// createedit.js - Create, edit and list the user's own meals
document.addEventListener('DOMContentLoaded', function () {

    // Get DOM elements
    const mealForm = document.getElementById('createMealForm');
    const userMealList = document.getElementById('userMealList');
    const formTitle = document.getElementById('form-title');
    const saveMealBtn = document.getElementById('saveMealBtn');
    const cancelEditBtn = document.getElementById('cancelEditBtn');
    const mealIdInput = document.getElementById('mealId');
    const backupBtn = document.getElementById('backupBtn');

    // ========== LOAD ALL MEALS (USER CREATED + IMPORTED) ==========
    async function loadAllMeals() {
        try {
            // Get ALL meals from database
            const allMeals = await db.meals.orderBy('name').toArray();

            backupBtn.classList.toggle('hidden', allMeals.length === 0);

            if (allMeals.length === 0) {
                userMealList.innerHTML = `
                    <div class="empty-meals text-center py-4">
                        <p class="mb-1 fw-semibold">No meals yet.</p>
                        <p class="text-muted small mb-0">Create one above, import one, or save one from
                            <a href="discovery.html">Discover Meals</a>.</p>
                    </div>
                `;
                return;
            }

            userMealList.innerHTML = allMeals.map(meal => {
                const name = escapeHtml(meal.name);
                const link = `mealdetail.html?id=${meal.id}&amp;from=mine`;
                const badge = !isImported(meal) ? ['bg-success', 'Created'] :
                    meal.source === 'TheMealDB-saved' ? ['bg-danger', 'Saved'] : ['bg-info', 'Imported'];

                return `
                    <div>
                        <div class="card border-0 shadow-sm h-100">
                            <a href="${link}" tabindex="-1" aria-hidden="true">
                                <img src="${escapeHtml(smallImageUrl(meal.imageUrl))}" class="card-img-top rounded card-img-fixed" alt="" loading="lazy">
                            </a>
                            <div class="card-body p-2">
                                <p class="card-text fw-semibold mb-1">
                                    <a href="${link}" class="text-dark text-decoration-none">${name}</a>
                                </p>
                                <div class="mb-2">
                                    <span class="badge ${badge[0]} me-1">${badge[1]}</span>
                                    <small class="text-muted">${escapeHtml(meal.cuisine)}</small>
                                </div>
                                <div class="d-flex gap-1">
                                    <button type="button" class="btn btn-primary-red btn-sm btn-edit me-1" data-id="${meal.id}" aria-label="Edit ${name}">Edit</button>
                                    <button type="button" class="btn btn-outline-danger btn-sm btn-delete" data-id="${meal.id}" aria-label="Delete ${name}">Delete</button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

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
            showToast('Please fill in all required fields: Name, Ingredients, Instructions', 'warning');
            return;
        }

        const mealData = {
            name,
            description,
            ingredients,
            instructions,
            prepTime: document.getElementById('mealPrepTime').value.trim(),
            servings: document.getElementById('mealServings').value.trim(),
            difficulty: document.getElementById('mealDifficulty').value,
            cuisine: document.getElementById('mealCuisine').value.trim(),
            nutrition: document.getElementById('mealNutrition').value.trim(),
            tips: document.getElementById('mealTips').value.trim(),
            equipment: document.getElementById('mealEquipment').value.trim()
        };

        // Handle image upload
        const imageFile = document.getElementById('mealImage').files[0];
        try {
            if (imageFile) mealData.imageUrl = await shrinkImage(imageFile);

            if (mealId) {
                // Only the form fields change, so imported meals stay marked as imported
                await db.meals.update(mealId, mealData);
                showToast('Meal updated successfully!', 'success');
            } else {
                // Create new meal
                await db.meals.add({ ...mealData, createdAt: new Date().toISOString(), source: 'user-created' });
                showToast('Meal created successfully!', 'success');
            }

            resetForm();
            await loadAllMeals();

        } catch (error) {
            console.error('Error saving meal:', error);
            showToast('Error saving meal: ' + error.message, 'danger');
        }
    }

    const asText = value => Array.isArray(value) ? value.join('\n') : value || '';

    function handleEditClick(mealId) {
        db.meals.get(mealId).then(meal => {
            if (!meal) {
                showToast('Meal not found', 'warning');
                return;
            }

            mealIdInput.value = meal.id;
            document.getElementById('mealName').value = meal.name || '';
            document.getElementById('mealDescription').value = meal.description || '';
            document.getElementById('mealIngredients').value = asText(meal.ingredients);
            document.getElementById('mealInstructions').value = asText(meal.instructions);
            document.getElementById('mealPrepTime').value = meal.prepTime || '';
            document.getElementById('mealServings').value = meal.servings || '';
            document.getElementById('mealDifficulty').value = meal.difficulty || '';
            document.getElementById('mealCuisine').value = meal.cuisine || '';
            document.getElementById('mealNutrition').value = meal.nutrition || '';
            document.getElementById('mealTips').value = asText(meal.tips);
            document.getElementById('mealEquipment').value = asText(meal.equipment);

            formTitle.textContent = 'Edit Your Meal';
            saveMealBtn.textContent = 'Update Meal';
            cancelEditBtn.style.display = 'inline-block';

            window.scrollTo({ top: 0, behavior: 'smooth' });
        }).catch(error => {
            console.error('Error loading meal for editing:', error);
            showToast('Error loading meal for editing', 'danger');
        });
    }

    function handleDeleteClick(mealId) {
        if (!confirm('Delete this meal?')) return;

        db.meals.delete(mealId).then(() => {
            loadAllMeals();
            showToast('Meal deleted', 'success');

            // If we were editing this meal, reset the form
            if (Number(mealIdInput.value) === mealId) {
                resetForm();
            }
        }).catch(error => {
            console.error('Error deleting:', error);
            showToast('Error deleting meal', 'danger');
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
    }

    // Phone photos can be several megabytes, so save a smaller copy
    async function shrinkImage(file) {
        const MAX_SIDE = 1000;
        const url = URL.createObjectURL(file);
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(image.naturalWidth * scale);
            canvas.height = Math.round(image.naturalHeight * scale);
            const context = canvas.getContext('2d');
            context.fillStyle = '#fff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/jpeg', 0.85);
        } catch {
            throw new Error('that picture could not be read');
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    // ========== BACKUP ==========
    // The Import page reads this file back in
    async function downloadBackup() {
        const meals = await db.meals.toArray();
        const day = new Date().toISOString().slice(0, 10);
        downloadJson(`culinary_canvas_backup_${day}.json`, { app: 'The Culinary Canvas', savedAt: new Date().toISOString(), meals });
    }

    // ========== INITIALIZE ==========
    function initialize() {
        // Check URL for edit parameter
        const urlParams = new URLSearchParams(window.location.search);
        const editId = urlParams.get('edit');

        if (editId) {
            // If edit parameter exists, load that meal for editing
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

        cancelEditBtn.addEventListener('click', resetForm);
        backupBtn.addEventListener('click', downloadBackup);

        // Load ALL meals (user-created + imported)
        loadAllMeals();
    }

    // Start everything
    initialize();
});