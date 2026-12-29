// javaScript/generate.js - Generate meals based on ingredients
document.addEventListener('DOMContentLoaded', () => {
    // -------------------------------
    // API Configuration
    // -------------------------------
    const API_KEY = '1';
    const API_BASE = 'https://www.themealdb.com/api/json/v2';

    // -------------------------------
    // DOM Elements
    // -------------------------------
    const ingredientsInput = document.getElementById('ingredients-input');
    const generateButton = document.getElementById('generate-button');
    const generatedMealsContainer = document.getElementById('generated-meals');
    const resultsSubtitle = document.getElementById('results-subtitle');
    const visualIngredientsList = document.getElementById('visual-ingredients-list');

    // We'll inject a strict mode toggle into the page (if not present)
    let strictMode = true; // default ON
    const STRICT_TOGGLE_ID = 'strict-mode-toggle';

    // -------------------------------
    // SYNONYMS & NORMALIZATION
    // -------------------------------
    // A simple synonyms dictionary. Expand as needed.
    const SYNONYMS = {
        'chickpea': ['garbanzo', 'garbanzo bean', 'garbanzo beans', 'chickpeas'],
        'garlic': ['garlic clove', 'garlic cloves'],
        'green onion': ['scallion', 'spring onion', 'green onion', 'shallot (green)'],
        'scallion': ['green onion', 'spring onion'],
        'bell pepper': ['capsicum', 'sweet pepper'],
        'cilantro': ['coriander'],
        'coriander': ['cilantro'],
        'baking soda': ['sodium bicarbonate'],
        'baking powder': [],
        'olive oil': ['extra virgin olive oil', 'evoo'],
        'salt': ['kosher salt', 'sea salt', 'table salt'],
        'pepper': ['black pepper', 'ground pepper'],
        'tomato': ['tomatoes'],
        'onion': ['red onion', 'white onion', 'yellow onion'],
        'chicken': ['chicken breast', 'chicken thighs', 'chicken leg'],
        'beef': ['ground beef', 'beef mince'],
        'pork': ['pork chop', 'pork loin'],
        'rice': ['white rice', 'brown rice', 'basmati'],
        'sugar': ['brown sugar', 'white sugar'],
        'butter': ['unsalted butter', 'salted butter'],
        // add more as needed...
    };

    // Build reverse lookup map for quick normalization (maps variant -> canonical)
    const VARIANT_TO_CANONICAL = (() => {
        const map = new Map();
        for (const [canon, variants] of Object.entries(SYNONYMS)) {
            map.set(canon.toLowerCase(), canon.toLowerCase());
            variants.forEach(v => map.set(v.toLowerCase(), canon.toLowerCase()));
        }
        return map;
    })();

    function normalizeIngredientText(text) {
        if (!text) return '';
        let t = text.trim().toLowerCase();

        // remove common punctuation and parentheticals: e.g., "chicken (boneless)" -> "chicken"
        t = t.replace(/\(.*?\)/g, '').replace(/[,.;:]/g, '').trim();

        // singularize simple plurals (very naive): tomatoes -> tomato, potatoes -> potato
        t = t.replace(/oes$/, 'o').replace(/ies$/, 'y').replace(/s$/, '').trim();

        // map variants to canonical
        if (VARIANT_TO_CANONICAL.has(t)) return VARIANT_TO_CANONICAL.get(t);

        // If not found, return cleaned token (we'll try fuzzy matching later)
        return t;
    }

    // Simple Levenshtein distance for fuzzy fallback (small strings only)
    function levenshtein(a, b) {
        if (a === b) return 0;
        const al = a.length, bl = b.length;
        if (al === 0) return bl;
        if (bl === 0) return al;

        const v0 = new Array(bl + 1).fill(0);
        const v1 = new Array(bl + 1).fill(0);

        for (let j = 0; j <= bl; j++) v0[j] = j;

        for (let i = 0; i < al; i++) {
            v1[0] = i + 1;
            for (let j = 0; j < bl; j++) {
                const cost = a[i] === b[j] ? 0 : 1;
                v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
            }
            for (let j = 0; j <= bl; j++) v0[j] = v1[j];
        }
        return v1[bl];
    }

    // Try to match an arbitrary meal ingredient to one of the user's normalized ingredients.
    // Returns the canonical user ingredient string if match found, otherwise null.
    function matchMealIngredientToUser(mealIng, userCanonicalSet) {
        if (!mealIng) return null;
        const normalizedMeal = normalizeIngredientText(mealIng);

        // direct exact match
        if (userCanonicalSet.has(normalizedMeal)) return normalizedMeal;

        // try map variants -> canonical (if meal ingredient is a variant)
        if (VARIANT_TO_CANONICAL.has(normalizedMeal)) {
            const mapped = VARIANT_TO_CANONICAL.get(normalizedMeal);
            if (userCanonicalSet.has(mapped)) return mapped;
        }

        // fuzzy fallback: look for small distance to any user ingredient
        // threshold: allow 20% of length or at most 2 edits
        let best = { cand: null, dist: Infinity };
        for (const u of userCanonicalSet) {
            const d = levenshtein(normalizedMeal, u);
            if (d < best.dist) best = { cand: u, dist: d };
        }
        // Accept if reasonable: <=2 edits OR <=20% of longer length
        if (best.cand) {
            const allowedDist = Math.min(2, Math.max(1, Math.floor(Math.max(normalizedMeal.length, best.cand.length) * 0.2)));
            if (best.dist <= allowedDist) return best.cand;
        }

        // Not matched
        return null;
    }

    // -------------------------------
    // BANNED INGREDIENT CHECKING
    // -------------------------------
    function getBannedIngredients() {
        try {
            return JSON.parse(localStorage.getItem("bannedIngredients") || "[]");
        } catch (err) {
            return [];
        }
    }

    function recipeUsesBannedIngredient(recipe) {
        const banned = getBannedIngredients().map(b => b.trim().toLowerCase());
        if (!recipe) return false;

        for (let i = 1; i <= 20; i++) {
            const ingredient = recipe[`strIngredient${i}`];
            if (ingredient) {
                const norm = normalizeIngredientText(ingredient);
                if (banned.includes(norm)) return true;
                // check variant mapping too
                if (VARIANT_TO_CANONICAL.has(norm) && banned.includes(VARIANT_TO_CANONICAL.get(norm))) return true;
            }
        }
        return false;
    }

    // -------------------------------
    // PARSE INGREDIENTS INPUT
    // -------------------------------
    function parseIngredients(input) {
        return input.split(',')
            .map(ing => ing.trim())
            .filter(ing => ing.length > 0);
    }

    // Build canonical user ingredient set (normalized + mapped)
    function buildUserIngredientCanonicalSet(userIngredients) {
        const canonicalSet = new Set();
        for (const raw of userIngredients) {
            const norm = normalizeIngredientText(raw);
            // map variant to canonical if available
            if (VARIANT_TO_CANONICAL.has(norm)) canonicalSet.add(VARIANT_TO_CANONICAL.get(norm));
            else canonicalSet.add(norm);
        }
        return canonicalSet;
    }

    // -------------------------------
    // CREATE MEAL CARD
    // -------------------------------
    function createMealCard(meal, matchScore, matchedIngredients = []) {
        const matchBadge = (typeof matchScore === 'number') ? `<div class="mt-1"><span class="badge bg-success">${Math.round(matchScore * 100)}% match</span></div>` : '';
        const matchedText = matchedIngredients.length ? `<small class="text-muted">Matched: ${matchedIngredients.join(', ')}</small>` : '';
        return `
            <div class="col-6 col-md-4 col-lg-3">
                <div class="card border-0 clickable-meal-card"
                     data-meal-id="${meal.idMeal}"
                     data-meal-name="${meal.strMeal}"
                     style="cursor: pointer;">
                    <img src="${meal.strMealThumb}" 
                         class="card-img-top rounded" 
                         alt="${meal.strMeal}"
                         style="height: 180px; object-fit: cover;">
                    <div class="card-body p-2">
                        <p class="card-text fw-semibold mb-0">${meal.strMeal}</p>
                        <small class="text-muted">${meal.strArea || ''}</small>
                        ${matchBadge}
                        <div class="mt-1">${matchedText}</div>
                    </div>
                </div>
            </div>
        `;
    }

    // -------------------------------
    // SETUP CLICK LISTENERS
    // -------------------------------
    function setupGeneratedCardListeners() {
        document.querySelectorAll('#generated-meals .clickable-meal-card').forEach(card => {
            card.addEventListener('click', function () {
                const mealId = this.getAttribute('data-meal-id');
                const mealName = this.getAttribute('data-meal-name');

                if (mealId) {
                    window.location.href = `mealdetail.html?id=${mealId}&source=themealdb&name=${encodeURIComponent(mealName)}`;
                }
            });
        });
    }

    function ensureStrictModeToggle() {
        // if toggle already exists don't add
        if (document.getElementById(STRICT_TOGGLE_ID)) return;

        // try to insert next to the generate button
        const formArea = generateButton && generateButton.parentElement;
        if (!formArea) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'form-check form-switch mt-3';
        wrapper.style.display = 'flex';
        wrapper.style.alignItems = 'center';
        wrapper.style.gap = '0.5rem';

        const input = document.createElement('input');
        input.className = 'form-check-input';
        input.type = 'checkbox';
        input.id = STRICT_TOGGLE_ID;
        input.checked = strictMode;

        const label = document.createElement('label');
        label.className = 'form-check-label text-muted';
        label.htmlFor = STRICT_TOGGLE_ID;
        label.innerText = 'Strict Mode (no extra ingredients)';

        input.addEventListener('change', () => {
            strictMode = input.checked;
        });

        wrapper.appendChild(input);
        wrapper.appendChild(label);

        // insert after the generate button
        formArea.appendChild(wrapper);
    }

    // -------------------------------
    // CALCULATE INGREDIENT MATCH SCORE
    // -------------------------------
    function calculateMatchScore(meal, userCanonicalSet) {
        const mealIngredients = [];

        for (let i = 1; i <= 20; i++) {
            const ingredient = meal[`strIngredient${i}`];
            if (ingredient && ingredient.trim()) {
                mealIngredients.push(ingredient.trim());
            }
        }

        let usedCount = 0;
        const matchedSet = new Set();

        mealIngredients.forEach(mi => {
            const matched = matchMealIngredientToUser(mi, userCanonicalSet);
            if (matched) {
                usedCount++;
                matchedSet.add(matched);
            }
        });

        const score = userCanonicalSet.size > 0 ? (usedCount / userCanonicalSet.size) : 0;
        return { score, matched: Array.from(matchedSet) };
    }

    // -------------------------------
    // CHECK "ONLY USER INGREDIENTS" (STRICT MODE)
    // -------------------------------
    function mealHasOnlyUserIngredients(meal, userCanonicalSet) {
        for (let i = 1; i <= 20; i++) {
            const ing = meal[`strIngredient${i}`];
            if (ing && ing.trim()) {
                // If this meal ingredient can be matched to one of user's canonical ingredients -> okay
                const matched = matchMealIngredientToUser(ing, userCanonicalSet);
                if (!matched) {
                    // No match found -> meal uses ingredient not provided by user
                    return false;
                }
            }
        }
        return true;
    }

    // -------------------------------
    // FETCH MEALS BY INGREDIENT
    // -------------------------------
    async function fetchMealsByIngredient(ingredient) {
        try {
            const response = await fetch(`${API_BASE}/${API_KEY}/filter.php?i=${encodeURIComponent(ingredient)}`);
            const data = await response.json();
            return data && data.meals ? data.meals : [];
        } catch (error) {
            console.error(`Error fetching meals for ingredient ${ingredient}:`, error);
            return [];
        }
    }

    // -------------------------------
    // FETCH FULL MEAL DETAILS
    // -------------------------------
    async function fetchMealDetails(mealId) {
        try {
            const response = await fetch(`${API_BASE}/${API_KEY}/lookup.php?i=${encodeURIComponent(mealId)}`);
            const data = await response.json();
            return data && data.meals ? data.meals[0] : null;
        } catch (error) {
            console.error(`Error fetching meal details for ${mealId}:`, error);
            return null;
        }
    }

    // -------------------------------
    // MAIN: GENERATE MEALS FROM INGREDIENTS
    // -------------------------------
    async function generateMealsFromIngredients() {
        const userInput = ingredientsInput.value.trim();
        if (!userInput) {
            alert("Please enter some ingredients first!");
            ingredientsInput.focus();
            return;
        }

        // Parse user-provided ingredients and build canonical set
        const userIngredientsRaw = parseIngredients(userInput);
        if (userIngredientsRaw.length === 0) {
            alert("Please enter valid ingredients separated by commas!");
            ingredientsInput.focus();
            return;
        }
        const userCanonicalSet = buildUserIngredientCanonicalSet(userIngredientsRaw);

        // Update UI
        generatedMealsContainer.innerHTML = `
            <div class="col-12 text-center py-5">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Generating meals...</span>
                </div>
                <p class="text-muted mt-2">Finding recipes using: ${Array.from(userCanonicalSet).join(', ')}</p>
            </div>
        `;
        resultsSubtitle.textContent = `Based on: ${userIngredientsRaw.join(', ')}`;

        try {
            // collect candidate meals by searching for each user ingredient (limit first 6 to reduce calls)
            const mealMap = new Map();
            for (const ing of userIngredientsRaw.slice(0, 6)) {
                const meals = await fetchMealsByIngredient(ing);
                meals.forEach(m => {
                    if (!mealMap.has(m.idMeal)) mealMap.set(m.idMeal, m);
                });
                // small delay to avoid hitting API too hard
                await new Promise(r => setTimeout(r, 200));
            }

            const uniqueMeals = Array.from(mealMap.values());

            if (uniqueMeals.length === 0) {
                generatedMealsContainer.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <div class="alert alert-warning">
                            <i class="bi bi-emoji-frown"></i>
                            <h5 class="mt-2">No meals found</h5>
                            <p>No recipes found that match those ingredients. Try different ingredients!</p>
                        </div>
                    </div>
                `;
                return;
            }

            // Fetch full details and evaluate each meal
            const mealsWithDetails = [];
            for (const meal of uniqueMeals.slice(0, 24)) { // fetch up to 24 to have more to choose from
                const fullMeal = await fetchMealDetails(meal.idMeal);
                if (!fullMeal) continue;

                // ban check
                if (recipeUsesBannedIngredient(fullMeal)) continue;

                // strict-mode check: if strictMode is true, the meal must not have any ingredient outside user's canonical set
                if (strictMode && !mealHasOnlyUserIngredients(fullMeal, userCanonicalSet)) {
                    continue;
                }

                // calculate match score (and get matched ingredients list)
                const { score, matched } = calculateMatchScore(fullMeal, userCanonicalSet);

                // Only include if at least one of the user's ingredients appears in the meal
                if (matched.length === 0) continue;

                mealsWithDetails.push({
                    ...fullMeal,
                    matchScore: score,
                    matchedIngredients: matched
                });

                // small delay to be kind to the API
                await new Promise(r => setTimeout(r, 150));
            }

            // sort by matchScore desc then by number of matched ingredients desc
            mealsWithDetails.sort((a, b) => {
                if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
                return b.matchedIngredients.length - a.matchedIngredients.length;
            });

            // Render or show message if none
            if (mealsWithDetails.length > 0) {
                generatedMealsContainer.innerHTML = mealsWithDetails.slice(0, 12).map(m =>
                    createMealCard(m, m.matchScore, m.matchedIngredients)
                ).join('');
                setupGeneratedCardListeners();
            } else {
                // no meals matched under strictMode (or matched none of the user's ingredients)
                const hint = strictMode ? 'Try turning off Strict Mode to allow recipes that include additional pantry items.' : 'Try different ingredients or broaden your ingredient list.';
                generatedMealsContainer.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <div class="alert alert-warning">
                            <i class="bi bi-shield-slash"></i>
                            <h5 class="mt-2">No valid meals</h5>
                            <p>All candidate recipes either contain ingredients you didn't enter or don't use your ingredients. ${hint}</p>
                        </div>
                    </div>
                `;
            }
        } catch (err) {
            console.error('Error generating meals:', err);
            generatedMealsContainer.innerHTML = `
                <div class="col-12 text-center py-5">
                    <div class="alert alert-danger">
                        <i class="bi bi-exclamation-triangle"></i>
                        <h5 class="mt-2">Error generating meals</h5>
                        <p>There was an error connecting to the recipe database. Please try again.</p>
                    </div>
                </div>
            `;
        }
    }

    // -------------------------------
    // EVENT LISTENERS
    // -------------------------------
    // inject strict mode toggle on load
    ensureStrictModeToggle();

    generateButton.addEventListener('click', (e) => {
        e.preventDefault();
        generateMealsFromIngredients();
    });

    // Allow Enter key to trigger generation
    ingredientsInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            generateMealsFromIngredients();
        }
    });
});
