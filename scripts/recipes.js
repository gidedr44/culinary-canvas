// recipes.js - Loads the recipes from TheMealDB once and shares them with every page
//
// The free service can list recipes by first letter with all their details, so asking for each
// letter gives the whole collection. It is kept in the browser for a day, which makes the
// country list, search, filters and ingredient matching instant.

const Recipes = (() => {
    const API = 'https://www.themealdb.com/api/json/v1/1';
    const FIRST_LETTERS = 'abcdefghijklmnopqrstuvwxyz1'.split('');
    const CACHE_NAME = 'culinary-canvas-recipes-v1';
    const CACHE_KEY = 'recipes.json';
    const ONE_DAY = 24 * 60 * 60 * 1000;

    const COUNTRY_CODES = {
        'Afghanistan': 'af', 'Albania': 'al', 'Algeria': 'dz', 'Andorra': 'ad', 'Angola': 'ao',
        'Antigua and Barbuda': 'ag', 'Argentina': 'ar', 'Armenia': 'am', 'Aruba': 'aw', 'Australia': 'au',
        'Austria': 'at', 'Azerbaijan': 'az', 'Bahamas': 'bs', 'Bangladesh': 'bd', 'Barbados': 'bb',
        'Belgium': 'be', 'Botswana': 'bw', 'Brazil': 'br', 'Bulgaria': 'bg', 'Cambodia': 'kh', 'Canada': 'ca',
        'Cayman Islands': 'ky', 'Chile': 'cl', 'China': 'cn', 'Colombia': 'co', 'Costa Rica': 'cr',
        'Croatia': 'hr', 'Cuba': 'cu', 'Denmark': 'dk', 'Dominica': 'dm', 'Egypt': 'eg', 'Estonia': 'ee',
        'France': 'fr', 'Germany': 'de', 'Ghana': 'gh', 'Greece': 'gr', 'India': 'in', 'Ireland': 'ie',
        'Italy': 'it', 'Jamaica': 'jm', 'Japan': 'jp', 'Kenya': 'ke', 'Laos': 'la', 'Malaysia': 'my',
        'Mexico': 'mx', 'Morocco': 'ma', 'Netherlands': 'nl', 'Norway': 'no', 'Philippines': 'ph',
        'Poland': 'pl', 'Portugal': 'pt', 'Russia': 'ru', 'Saudi Arabia': 'sa', 'Slovakia': 'sk',
        'Spain': 'es', 'Syria': 'sy', 'Thailand': 'th', 'Tunisia': 'tn', 'Turkey': 'tr', 'Ukraine': 'ua',
        'United Kingdom': 'gb', 'United States': 'us', 'Uruguay': 'uy', 'Venezuela': 've', 'Vietnam': 'vn'
    };

    // Turn the service's format (strIngredient1, strMeasure1, ...) into something easier to use
    function fromApi(meal) {
        const ingredients = [];
        for (let i = 1; i <= 20; i++) {
            const name = (meal[`strIngredient${i}`] || '').trim();
            if (name) ingredients.push({ name, measure: (meal[`strMeasure${i}`] || '').trim() });
        }
        return {
            id: String(meal.idMeal),
            name: (meal.strMeal || '').trim(),
            category: meal.strCategory || '',
            country: meal.strCountry || meal.strArea || '',
            image: meal.strMealThumb || '',
            ingredients,
            instructions: meal.strInstructions || '',
            youtube: meal.strYoutube || '',
            source: meal.strSource || ''
        };
    }

    // Anyone can add to TheMealDB, so skip entries that aren't finished recipes
    const isComplete = recipe => recipe.name && recipe.image && recipe.ingredients.length && recipe.instructions;

    async function readCache() {
        try {
            const cache = await caches.open(CACHE_NAME);
            const saved = await cache.match(CACHE_KEY);
            return saved ? await saved.json() : null;
        } catch {
            return null; // Private windows may not allow a cache
        }
    }

    async function writeCache(recipes) {
        try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(CACHE_KEY, new Response(JSON.stringify({ savedAt: Date.now(), recipes })));
        } catch {
            // Not being able to save only means loading again next time
        }
    }

    async function clearCache() {
        try {
            await caches.delete(CACHE_NAME);
        } catch {
            // Nothing was saved
        }
    }

    async function fetchLetter(letter) {
        const response = await fetch(`${API}/search.php?f=${letter}`);
        if (!response.ok) throw new Error(`Recipe service answered ${response.status}`);
        const data = await response.json();
        return Array.isArray(data.meals) ? data.meals : [];
    }

    async function loadAll() {
        const saved = await readCache();
        if (saved && Date.now() - saved.savedAt < ONE_DAY) return saved.recipes;

        const results = await Promise.allSettled(FIRST_LETTERS.map(fetchLetter));
        const loaded = results.filter(result => result.status === 'fulfilled');
        const byId = new Map();
        loaded.flatMap(result => result.value).map(fromApi).filter(isComplete)
            .forEach(recipe => byId.set(recipe.id, recipe));
        const recipes = [...byId.values()];

        if (loaded.length === results.length && recipes.length) {
            await writeCache(recipes);
            return recipes;
        }
        // Some or all requests failed: an older saved copy is better than gaps
        if (saved) return saved.recipes;
        if (!recipes.length) throw new Error('Could not reach the recipe service');
        return recipes;
    }

    // Pages can call all() as often as they like; the work happens once
    let loading = null;
    function all() {
        if (!loading) {
            loading = loadAll().catch(error => {
                loading = null;
                throw error;
            });
        }
        return loading;
    }

    async function byId(id) {
        const saved = await readCache();
        const found = saved && saved.recipes.find(recipe => recipe.id === String(id));
        if (found) return found;

        const response = await fetch(`${API}/lookup.php?i=${encodeURIComponent(id)}`);
        if (!response.ok) throw new Error(`Recipe service answered ${response.status}`);
        const data = await response.json();
        return Array.isArray(data.meals) && data.meals[0] ? fromApi(data.meals[0]) : null;
    }

    // Counts recipes per country or category, so only ones that have recipes are ever listed
    function countBy(recipes, field) {
        const counts = new Map();
        recipes.forEach(recipe => {
            if (recipe[field]) counts.set(recipe[field], (counts.get(recipe[field]) || 0) + 1);
        });
        return [...counts].map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    }

    function flag(country) {
        const code = COUNTRY_CODES[country];
        return code
            ? `<img class="flag" src="https://cdn.jsdelivr.net/npm/flag-icons@7.10.0/flags/4x3/${code}.svg" alt="" loading="lazy">`
            : '<span class="flag flag-none" aria-hidden="true">🌍</span>';
    }

    // Recipes arrive as one block of text. Split it into steps without numbering them twice.
    function toSteps(text) {
        const lines = String(text || '').replace(/[\u200b\ufeff]/g, '').split(/[\r\n]+/)
            .map(line => line.replace(/^[\s▢•*\-–]+/, '').replace(/^(step\s*)?\d+\s*[.):\-]\s+/i, '').trim())
            .filter(line => line && !/^(step\s*)?\d*\s*[.):]?$/i.test(line) && /[\p{L}\d]/u.test(line));
        if (lines.length > 2) return lines;

        // One long paragraph: make each sentence a step
        return lines.flatMap(line => line.replace(/([.!?])\s+(?=[A-Z])/g, '$1\n').split('\n'));
    }

    return { all, byId, countBy, flag, toSteps, clearCache };
})();
