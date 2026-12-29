// mealdetail.js - Shows one recipe, either from TheMealDB or from the user's own meals
document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    const fromApi = params.get('source') === 'themealdb';
    const $ = elementId => document.getElementById(elementId);

    // ========== BACK BUTTON ==========
    function setBackLink() {
        const discoverSearch = sessionStorage.getItem('discoverSearch');
        const places = {
            home: ['index.html', 'Back to Home'],
            pantry: ['index.html?results=1', 'Back to Results'],
            discovery: [`discovery.html${discoverSearch ? `?${discoverSearch}` : ''}`, 'Back to Discover'],
            import: ['import.html', 'Back to Import'],
            mine: ['createedit.html', 'Back to My Meals']
        };
        const [href, text] = places[params.get('from')] || (fromApi ? places.discovery : places.mine);
        $('backBtn').href = href;
        $('backBtn').textContent = `← ${text}`;
    }

    // ========== LOADING ==========
    // Both kinds of recipe are turned into the same shape, so there is one way to show them
    async function loadApiMeal() {
        const recipe = await Recipes.byId(id);
        if (!recipe) return null;
        const steps = Recipes.toSteps(recipe.instructions);
        return {
            name: recipe.name,
            description: `${plural(recipe.ingredients.length, 'ingredient')}, ${plural(steps.length, 'step')}`,
            image: recipe.image,
            ingredients: recipe.ingredients.map(item => `${item.measure} ${item.name}`.trim()),
            steps,
            country: recipe.country,
            category: recipe.category,
            youtube: recipe.youtube,
            source: recipe.source,
            blocked: Ingredients.findBlocked(recipe)
        };
    }

    async function loadSavedMeal() {
        const meal = await db.meals.get(Number(id));
        if (!meal) return null;
        return {
            name: meal.name || meal.strMeal || 'Unnamed Meal',
            description: meal.description || '',
            image: meal.imageUrl || meal.image || '',
            ingredients: toLines(meal.ingredients),
            steps: toLines(meal.instructions),
            country: meal.cuisine || '',
            prepTime: meal.prepTime || '',
            servings: meal.servings || '',
            difficulty: meal.difficulty || '',
            nutrition: meal.nutrition || '',
            tips: toLines(meal.tips),
            equipment: toLines(meal.equipment),
            createdAt: meal.createdAt
        };
    }

    // ========== DISPLAY ==========
    function fillList(listId, items, emptyText) {
        $(listId).replaceChildren(...(items.length ? items : [emptyText]).map(text => {
            const item = document.createElement('li');
            // Saved recipes keep their video as a line of text, so make web links clickable
            text.split(/(https?:\/\/\S+)/).forEach(part => {
                if (/^https?:\/\//.test(part)) item.append(webLink(part, part));
                else item.append(part);
            });
            return item;
        }));
    }

    function webLink(url, text) {
        const link = document.createElement('a');
        link.href = url;
        link.textContent = text;
        link.target = '_blank';
        link.rel = 'noopener';
        return link;
    }

    function show(meal) {
        document.title = `${meal.name} - The Culinary Canvas`;
        $('mealName').textContent = meal.name;
        $('mealDescription').textContent = meal.description;
        $('mealImage').src = safeImageUrl(meal.image);
        $('mealImage').alt = meal.name;

        const levels = { Easy: '🟢', Medium: '🟡', Hard: '🔴' };
        const facts = [
            meal.country && `${Recipes.flag(meal.country)} ${escapeHtml(meal.country)}`,
            meal.category && `🏷️ ${escapeHtml(meal.category)}`,
            meal.prepTime && `⏱️ ${escapeHtml(meal.prepTime)}`,
            meal.servings && `🍽️ ${escapeHtml(meal.servings)}`,
            meal.difficulty && `${levels[meal.difficulty] || '⚪'} ${escapeHtml(meal.difficulty)}`
        ].filter(Boolean);
        $('mealMeta').innerHTML = facts.map(fact => `<div class="meta-item">${fact}</div>`).join('');

        if (meal.blocked) {
            $('blockedWarning').textContent = `Heads up: this recipe uses ${meal.blocked}, which is on your blocked list.`;
            $('blockedWarning').classList.remove('hidden');
        }

        fillList('ingredientsList', meal.ingredients, 'No ingredients listed');
        fillList('instructionsList', meal.steps, 'No instructions available');

        // Only show the extra cards that have something in them
        if (meal.nutrition) {
            $('nutritionTips').textContent = meal.nutrition;
            $('nutritionCard').classList.remove('hidden');
        }
        if (meal.tips?.length) {
            fillList('tipsList', meal.tips);
            $('tipsCard').classList.remove('hidden');
        }
        if (meal.equipment?.length) {
            fillList('equipmentList', meal.equipment);
            $('equipmentCard').classList.remove('hidden');
        }

        const links = [];
        if (/^https?:\/\//i.test(meal.youtube)) links.push(webLink(meal.youtube, 'Watch the video on YouTube'));
        if (/^https?:\/\//i.test(meal.source)) links.push(webLink(meal.source, 'See the original recipe'));
        if (links.length) {
            $('linksList').replaceChildren(...links.map(link => {
                const item = document.createElement('li');
                item.append(link);
                return item;
            }));
            $('linksCard').classList.remove('hidden');
        }

        $('mealContent').classList.remove('hidden');
    }

    function showError(title, message) {
        $('mealName').textContent = title;
        $('mealDescription').textContent = message;
    }

    // ========== BUTTONS ==========
    async function saveToMyMeals(meal) {
        const saveBtn = $('saveBtn');
        saveBtn.disabled = true;
        try {
            const already = await db.meals.where('name').equals(meal.name).first();
            if (!already) {
                await db.meals.add({
                    name: meal.name,
                    description: [meal.category, meal.country].filter(Boolean).join(' from '),
                    ingredients: meal.ingredients.map(item => `• ${item}`).join('\n'),
                    instructions: meal.steps.map((step, i) => `${i + 1}. ${step}`).join('\n'),
                    imageUrl: meal.image,
                    cuisine: meal.country,
                    prepTime: '',
                    servings: '',
                    difficulty: '',
                    nutrition: '',
                    tips: meal.youtube ? `Watch tutorial: ${meal.youtube}` : '',
                    equipment: '',
                    createdAt: new Date().toISOString(),
                    source: 'TheMealDB-saved'
                });
            }
            saveBtn.textContent = '✓ Saved';
            showToast(already ? 'This is already in your meals.' : 'Saved. Find it under Create/Edit Meals.', 'success');
        } catch (error) {
            console.error('Could not save the meal:', error);
            saveBtn.disabled = false;
            showToast('The meal could not be saved.', 'danger');
        }
    }

    async function shareLink(meal) {
        const url = `${location.origin}${location.pathname}?id=${encodeURIComponent(id)}&source=themealdb`;
        try {
            if (navigator.share && matchMedia('(pointer: coarse)').matches) {
                await navigator.share({ title: meal.name, url });
            } else {
                await navigator.clipboard.writeText(url);
                showToast('Link copied.', 'success');
            }
        } catch (error) {
            if (error.name !== 'AbortError') prompt('Copy this link:', url);
        }
    }

    function download(meal) {
        const filename = `${meal.name.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.json`;
        downloadJson(filename, {
            type: 'The Culinary Canvas Meal',
            name: meal.name,
            description: meal.description,
            ingredients: meal.ingredients,
            instructions: meal.steps,
            imageUrl: meal.image,
            prepTime: meal.prepTime || '',
            servings: meal.servings || '',
            difficulty: meal.difficulty || '',
            cuisine: meal.country,
            nutrition: meal.nutrition || '',
            tips: meal.tips || (meal.youtube ? [`Watch tutorial: ${meal.youtube}`] : []),
            equipment: meal.equipment || [],
            createdAt: meal.createdAt || new Date().toISOString()
        });
    }

    function setUpButtons(meal) {
        $('printBtn').addEventListener('click', () => print());
        $('downloadBtn').addEventListener('click', () => download(meal));

        if (fromApi) {
            $('saveBtn').classList.remove('hidden');
            $('shareBtn').classList.remove('hidden');
            $('saveBtn').addEventListener('click', () => saveToMyMeals(meal));
            $('shareBtn').addEventListener('click', () => shareLink(meal));
        } else {
            // Saved meals only exist in this browser, so a link to one wouldn't work for anyone else
            $('editBtn').classList.remove('hidden');
            $('editBtn').href = `createedit.html?edit=${encodeURIComponent(id)}`;
        }
    }

    // ========== START ==========
    setBackLink();
    if (!id) {
        showError('Meal not found', 'Go back and pick a meal.');
        return;
    }

    try {
        const meal = await (fromApi ? loadApiMeal() : loadSavedMeal());
        if (!meal) {
            showError('Meal not found', fromApi ? 'This recipe is no longer available.' : 'This meal isn\'t saved in this browser.');
            return;
        }
        show(meal);
        setUpButtons(meal);
    } catch (error) {
        console.error('Could not load the meal:', error);
        showError('Something went wrong', 'The recipe couldn\'t be loaded. Check your connection and refresh the page.');
    }
});
