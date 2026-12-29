// home.js - Countries, random picks and newest recipes on the home page
document.addEventListener('DOMContentLoaded', () => {
    const COUNTRIES_SHOWN = 12;
    const CARDS_SHOWN = 8;

    const areas = document.getElementById('meal-areas');
    const allAreasBtn = document.getElementById('all-areas-btn');
    const countrySection = document.getElementById('country-section');
    const countryTitle = document.getElementById('country-title');
    const countryMeals = document.getElementById('country-meals');
    const countryLink = document.getElementById('country-link');
    const picks = document.getElementById('picked-meals');
    const recent = document.getElementById('recent-meals');
    const shuffleBtn = document.getElementById('shuffle-btn');

    let recipes = [];
    let countries = [];
    let showAllCountries = false;

    // ========== COUNTRIES ==========
    // Built from the recipes themselves, so a country only appears when it has something to show
    function renderCountries() {
        const visible = showAllCountries
            ? [...countries].sort((a, b) => a.name.localeCompare(b.name))
            : countries.slice(0, COUNTRIES_SHOWN);

        areas.innerHTML = visible.map(country => `
            <div class="col-6 col-md-4 col-lg-2">
                <button type="button" class="country-tile" data-country="${escapeHtml(country.name)}">
                    ${Recipes.flag(country.name)}
                    <span class="fw-semibold">${escapeHtml(country.name)}</span>
                    <small class="text-muted">${plural(country.count, 'recipe')}</small>
                </button>
            </div>
        `).join('') || statusMessage('Every recipe uses something on your blocked list.');

        allAreasBtn.classList.toggle('hidden', countries.length <= COUNTRIES_SHOWN);
        allAreasBtn.textContent = showAllCountries ? 'Show fewer countries' : `Show all ${countries.length} countries`;
        allAreasBtn.setAttribute('aria-expanded', String(showAllCountries));
    }

    function showCountry(name) {
        const meals = recipes.filter(recipe => recipe.country === name);
        areas.querySelectorAll('.country-tile').forEach(tile => {
            tile.setAttribute('aria-pressed', String(tile.dataset.country === name));
        });

        countryTitle.textContent = `Meals from ${name}`;
        countryMeals.innerHTML = meals.slice(0, CARDS_SHOWN).map(meal => recipeCard(meal, 'home')).join('');
        countryLink.href = `discovery.html?country=${encodeURIComponent(name)}`;
        countryLink.textContent = `See all ${meals.length} recipes`;
        countryLink.classList.toggle('hidden', meals.length <= CARDS_SHOWN);
        countrySection.classList.remove('hidden');
        countrySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        countryTitle.focus({ preventScroll: true });
    }

    // ========== PICKS AND NEWEST ==========
    function randomRecipes(count) {
        const pool = [...recipes];
        const chosen = [];
        while (pool.length && chosen.length < count) {
            chosen.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
        }
        return chosen;
    }

    function renderPicks() {
        picks.innerHTML = randomRecipes(CARDS_SHOWN).map(meal => recipeCard(meal, 'home')).join('');
    }

    function renderNewest() {
        // The service numbers recipes in the order they were added
        const newest = [...recipes].sort((a, b) => Number(b.id) - Number(a.id));
        recent.innerHTML = newest.slice(0, CARDS_SHOWN).map(meal => recipeCard(meal, 'home')).join('');
    }

    // ========== LOADING ==========
    async function load() {
        [areas, picks, recent].forEach(box => { box.innerHTML = loadingMessage('Loading recipes...'); });

        try {
            recipes = Ingredients.withoutBlocked(await Recipes.all());
            countries = Recipes.countBy(recipes, 'country');
            renderCountries();
            renderPicks();
            renderNewest();
            shuffleBtn.classList.toggle('hidden', recipes.length <= CARDS_SHOWN);
        } catch (error) {
            console.error('Could not load recipes:', error);
            areas.innerHTML = statusMessage(`
                <p>We couldn't load the recipes. Check your connection and try again.</p>
                <button type="button" class="btn btn-outline-danger btn-sm" id="retry-btn">Try again</button>
            `, 'warning');
            picks.innerHTML = '';
            recent.innerHTML = '';
            document.getElementById('retry-btn').addEventListener('click', load);
        }
    }

    areas.addEventListener('click', event => {
        const tile = event.target.closest('.country-tile');
        if (tile) showCountry(tile.dataset.country);
    });

    allAreasBtn.addEventListener('click', () => {
        showAllCountries = !showAllCountries;
        renderCountries();
    });

    document.getElementById('country-close').addEventListener('click', () => {
        countrySection.classList.add('hidden');
        areas.querySelectorAll('.country-tile').forEach(tile => tile.setAttribute('aria-pressed', 'false'));
        areas.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    shuffleBtn.addEventListener('click', renderPicks);

    load();
});
