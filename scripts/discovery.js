// discovery.js - Search, filter and browse every recipe
document.addEventListener('DOMContentLoaded', () => {
    const PAGE_SIZE = 24;

    const search = document.getElementById('search-input');
    const country = document.getElementById('country-filter');
    const category = document.getElementById('category-filter');
    const clearBtn = document.getElementById('clear-filters');
    const count = document.getElementById('result-count');
    const container = document.getElementById('recipe-container');
    const sentinel = document.getElementById('scroll-sentinel');

    let recipes = [];
    let results = [];
    let shown = 0;

    const plain = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    function fillSelect(select, field) {
        Recipes.countBy(recipes, field)
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach(({ name, count }) => select.add(new Option(`${name} (${count})`, name)));
    }

    function showMore() {
        if (shown >= results.length) return;
        container.insertAdjacentHTML('beforeend',
            results.slice(shown, shown + PAGE_SIZE).map(recipe => recipeCard(recipe, 'discovery')).join(''));
        shown = Math.min(shown + PAGE_SIZE, results.length);
        // The observer only reports changes, so check again while the end is still on screen
        requestAnimationFrame(() => {
            if (sentinel.getBoundingClientRect().top < innerHeight + 400) showMore();
        });
    }

    function applyFilters() {
        const words = plain(search.value).split(/\s+/).filter(Boolean);
        results = recipes.filter(recipe =>
            (!country.value || recipe.country === country.value) &&
            (!category.value || recipe.category === category.value) &&
            words.every(word => recipe.searchText.includes(word)));

        const filtering = Boolean(words.length || country.value || category.value);
        const blocked = Ingredients.getBlocked().length;
        clearBtn.classList.toggle('hidden', !filtering);
        count.textContent = plural(results.length, 'recipe') +
            (blocked ? `, leaving out ones with your ${plural(blocked, 'blocked ingredient')}` : '');

        // Keep the filters in the address so the back button and shared links work
        const params = new URLSearchParams();
        if (search.value.trim()) params.set('q', search.value.trim());
        if (country.value) params.set('country', country.value);
        if (category.value) params.set('category', category.value);
        history.replaceState(null, '', params.toString() ? `?${params}` : location.pathname);
        sessionStorage.setItem('discoverSearch', params.toString());

        shown = 0;
        container.innerHTML = results.length ? '' : statusMessage('<p class="mb-0">No recipes match. Try another word or clear the filters.</p>');
        showMore();
    }

    async function load() {
        container.innerHTML = loadingMessage('Loading recipes...');
        try {
            recipes = Ingredients.withoutBlocked(await Recipes.all())
                .map(recipe => ({
                    ...recipe,
                    searchText: plain([recipe.name, recipe.country, recipe.category, ...recipe.ingredients.map(item => item.name)].join(' '))
                }))
                .sort((a, b) => a.name.localeCompare(b.name));

            fillSelect(country, 'country');
            fillSelect(category, 'category');

            const params = new URLSearchParams(location.search);
            search.value = params.get('q') || '';
            country.value = params.get('country') || '';
            category.value = params.get('category') || '';
            // A country or category with no recipes isn't in the list, so show everything
            if (country.selectedIndex < 0) country.value = '';
            if (category.selectedIndex < 0) category.value = '';

            [search, country, category].forEach(control => { control.disabled = false; });
            applyFilters();
            new IntersectionObserver(entries => {
                if (entries[0].isIntersecting) showMore();
            }, { rootMargin: '400px' }).observe(sentinel);
        } catch (error) {
            console.error('Could not load recipes:', error);
            container.innerHTML = statusMessage(`
                <p>We couldn't load the recipes. Check your connection and try again.</p>
                <button type="button" class="btn btn-outline-danger btn-sm" id="retry-btn">Try again</button>
            `, 'warning');
            document.getElementById('retry-btn').addEventListener('click', load);
        }
    }

    let typing;
    search.addEventListener('input', () => {
        clearTimeout(typing);
        typing = setTimeout(applyFilters, 200);
    });
    country.addEventListener('change', applyFilters);
    category.addEventListener('change', applyFilters);
    document.getElementById('filters').addEventListener('submit', event => event.preventDefault());
    clearBtn.addEventListener('click', () => {
        search.value = country.value = category.value = '';
        applyFilters();
        search.focus();
    });

    load();
});
