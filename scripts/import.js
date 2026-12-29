// import.js - Adds meals from JSON files and lists the ones already imported
document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('jsonFileInput');
    const importBtn = document.getElementById('importJsonBtn');
    const list = document.getElementById('importedMealsList');
    const message = document.getElementById('importMessage');
    const clearBtn = document.getElementById('clearImportedBtn');

    // ========== IMPORTED MEALS ==========
    async function getImported() {
        return (await db.meals.orderBy('name').toArray()).filter(isImported);
    }

    async function renderImported() {
        try {
            const meals = await getImported();
            clearBtn.classList.toggle('hidden', meals.length === 0);
            list.innerHTML = meals.map(meal => {
                const name = escapeHtml(meal.name);
                return `
                    <div class="col-6 col-md-4 col-lg-3">
                        <div class="card border-0 shadow-sm h-100">
                            <a href="mealdetail.html?id=${meal.id}&amp;from=import" tabindex="-1" aria-hidden="true">
                                <img src="${escapeHtml(smallImageUrl(meal.imageUrl))}" class="card-img-top rounded card-img-fixed" alt="" loading="lazy">
                            </a>
                            <div class="card-body p-2">
                                <p class="card-text fw-semibold mb-1">
                                    <a href="mealdetail.html?id=${meal.id}&amp;from=import" class="text-dark text-decoration-none">${name}</a>
                                </p>
                                <small class="text-muted d-block mb-2">${escapeHtml(meal.cuisine)}</small>
                                <button type="button" class="btn btn-outline-danger btn-sm btn-delete-imported" data-id="${meal.id}"
                                        aria-label="Remove ${name}"><i class="bi bi-trash"></i> Remove</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('') || statusMessage('<p class="mb-0">No imported meals yet. Add a JSON file above, or save a recipe from <a href="discovery.html">Discover Meals</a>.</p>');
        } catch (error) {
            console.error('Could not load imported meals:', error);
            list.innerHTML = statusMessage('Your imported meals could not be loaded.', 'danger');
        }
    }

    // ========== READING FILES ==========
    const text = value => (typeof value === 'string' || typeof value === 'number') ? String(value).trim() : '';
    const bullets = value => toLines(value).map(line => `• ${line}`).join('\n');
    const numbered = lines => lines.map((line, i) => `${i + 1}. ${line}`).join('\n');

    function fromTheMealDB(meal) {
        const ingredients = [];
        for (let i = 1; i <= 20; i++) {
            const name = text(meal[`strIngredient${i}`]);
            if (name) ingredients.push(`${text(meal[`strMeasure${i}`])} ${name}`.trim());
        }
        const country = text(meal.strCountry) || text(meal.strArea);
        return {
            name: text(meal.strMeal),
            description: [text(meal.strCategory), country].filter(Boolean).join(' from '),
            ingredients: bullets(ingredients),
            instructions: numbered(Recipes.toSteps(meal.strInstructions)),
            imageUrl: text(meal.strMealThumb),
            cuisine: country,
            prepTime: '',
            servings: '',
            difficulty: '',
            nutrition: '',
            tips: meal.strYoutube ? `Watch tutorial: ${text(meal.strYoutube)}` : '',
            equipment: ''
        };
    }

    // Files from this app, or any JSON with at least a name
    function fromSimpleMeal(meal) {
        const video = text(meal.youtube);
        return {
            name: text(meal.name),
            description: text(meal.description),
            ingredients: bullets(meal.ingredients),
            instructions: numbered(toLines(meal.instructions)),
            imageUrl: text(meal.imageUrl) || text(meal.image),
            cuisine: text(meal.cuisine),
            prepTime: text(meal.prepTime),
            servings: text(meal.servings),
            difficulty: text(meal.difficulty),
            nutrition: text(meal.nutrition),
            tips: bullets(meal.tips) || (video ? `Watch tutorial: ${video}` : ''),
            equipment: toLines(meal.equipment).join('\n')
        };
    }

    function readMeals(data) {
        const items = Array.isArray(data) ? data : Array.isArray(data?.meals) ? data.meals : [data];
        const isBackup = data?.app === 'The Culinary Canvas';

        const meals = items.filter(item => item && typeof item === 'object').map(item => ({
            ...(item.strMeal ? fromTheMealDB(item) : fromSimpleMeal(item)),
            createdAt: text(item.createdAt) || new Date().toISOString(),
            // A backup puts meals back the way they were
            source: isBackup && text(item.source) ? text(item.source) : 'imported'
        })).filter(meal => meal.name);

        if (!meals.length) throw new Error('no meals found in this file');
        return meals;
    }

    // ========== IMPORT ==========
    async function importFiles() {
        const files = [...fileInput.files];
        if (!files.length) {
            showResult('warning', 'Choose at least one JSON file first.');
            return;
        }

        importBtn.disabled = true;
        const saved = (await db.meals.toArray()).map(meal => `${meal.name}\n${meal.instructions}`);
        const existing = new Set(saved);
        const problems = [];
        let added = 0;
        let skipped = 0;

        for (const file of files) {
            try {
                for (const meal of readMeals(JSON.parse(await file.text()))) {
                    const key = `${meal.name}\n${meal.instructions}`;
                    if (existing.has(key)) {
                        skipped++;
                        continue;
                    }
                    await db.meals.add(meal);
                    existing.add(key);
                    added++;
                }
            } catch (error) {
                const reason = error instanceof SyntaxError ? 'this isn\'t a valid JSON file' : error.message;
                problems.push(`${file.name}: ${reason}`);
            }
        }

        const summary = [
            added ? `Added ${plural(added, 'meal')}.` : 'No new meals were added.',
            skipped ? `Skipped ${skipped} you already have.` : ''
        ].filter(Boolean).join(' ');
        showResult(problems.length ? 'warning' : 'success', summary, problems);

        fileInput.value = '';
        importBtn.disabled = false;
        await renderImported();
    }

    function showResult(type, summary, problems = []) {
        message.innerHTML = `
            <div class="alert alert-${type}" role="status">
                ${escapeHtml(summary)}
                ${problems.length ? `<ul class="small mb-0 mt-2">${problems.map(text => `<li>${escapeHtml(text)}</li>`).join('')}</ul>` : ''}
            </div>
        `;
    }

    // ========== EVENTS ==========
    importBtn.addEventListener('click', importFiles);

    list.addEventListener('click', async event => {
        const button = event.target.closest('.btn-delete-imported');
        if (!button || !confirm('Remove this meal?')) return;
        await db.meals.delete(Number(button.dataset.id));
        showToast('Meal removed.', 'success');
        renderImported();
    });

    clearBtn.addEventListener('click', async () => {
        const meals = await getImported();
        if (!confirm(`Remove ${plural(meals.length, 'imported meal')}? Meals you created yourself stay. This can't be undone.`)) return;
        await db.meals.bulkDelete(meals.map(meal => meal.id));
        showToast(`Removed ${plural(meals.length, 'meal')}.`, 'success');
        renderImported();
    });

    renderImported();
});
