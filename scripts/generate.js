// generate.js - Suggests recipes from the ingredients the user has
document.addEventListener('DOMContentLoaded', () => {
    const PAGE_SIZE = 12;

    const form = document.getElementById('ingredients-form');
    const input = document.getElementById('ingredients-input');
    const tags = document.getElementById('ingredient-tags');
    const strictToggle = document.getElementById('strict-mode-toggle');
    const section = document.getElementById('results-section');
    const subtitle = document.getElementById('results-subtitle');
    const container = document.getElementById('generated-meals');
    const moreBtn = document.getElementById('more-results-btn');

    let results = [];
    let shown = 0;

    function readIngredients() {
        const seen = new Set();
        return input.value.split(/[,\n]/)
            .map(text => text.trim())
            .filter(text => text && !seen.has(text.toLowerCase()) && seen.add(text.toLowerCase()));
    }

    // ========== INGREDIENT TAGS ==========
    function renderTags() {
        tags.innerHTML = readIngredients().map(name => `
            <span class="ingredient-tag">${escapeHtml(name)}
                <button type="button" class="remove-tag" data-name="${escapeHtml(name)}"
                        aria-label="Remove ${escapeHtml(name)}">&times;</button>
            </span>
        `).join('');
    }

    // ========== MATCHING ==========
    // Swap words no recipe uses for the closest real ingredient, and remember what changed
    function fixTypos(typed, recipes) {
        const known = [...new Set(recipes.flatMap(recipe => recipe.ingredients.map(item => item.name.toLowerCase())))];
        const used = [];
        const notes = [];
        typed.forEach(name => {
            if (Ingredients.isStaple(name) || known.some(other => Ingredients.covers(name, other))) {
                used.push(name);
                return;
            }
            const guess = Ingredients.closest(name, known);
            if (guess) {
                used.push(guess);
                notes.push(`Showing results for "${guess}" instead of "${name}".`);
            } else {
                notes.push(`No recipe uses "${name}".`);
            }
        });
        return { used, notes };
    }

    function scoreRecipe(recipe, have) {
        const matched = new Set();
        const missing = [];
        recipe.ingredients.forEach(item => {
            const owned = have.filter(name => Ingredients.covers(name, item.name));
            if (owned.length) owned.forEach(name => matched.add(name));
            else if (!Ingredients.isStaple(item.name)) missing.push(item.name);
        });
        return { recipe, matched: [...matched], missing: [...new Set(missing)] };
    }

    // ========== RESULTS ==========
    function resultCard({ recipe, matched, missing }) {
        const needs = missing.length
            ? `Also needs ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? ` and ${missing.length - 3} more` : ''}`
            : 'You have everything';
        return recipeCard(recipe, 'pantry', `
            <div class="mt-2">
                <span class="badge bg-success">Uses ${escapeHtml(matched.join(', '))}</span>
                <small class="d-block mt-1 ${missing.length ? 'text-muted' : 'text-success fw-semibold'}">${escapeHtml(needs)}</small>
            </div>
        `);
    }

    function showMore() {
        container.insertAdjacentHTML('beforeend', results.slice(shown, shown + PAGE_SIZE).map(resultCard).join(''));
        shown = Math.min(shown + PAGE_SIZE, results.length);
        moreBtn.classList.toggle('hidden', shown >= results.length);
    }

    async function generate({ scroll = true } = {}) {
        const typed = readIngredients();
        if (!typed.length) {
            showToast('Type at least one ingredient first.', 'warning');
            input.focus();
            return;
        }

        section.classList.remove('hidden');
        moreBtn.classList.add('hidden');
        subtitle.textContent = '';
        container.innerHTML = loadingMessage('Finding recipes...');
        if (scroll) section.scrollIntoView({ behavior: 'smooth', block: 'start' });

        try {
            const everything = await Recipes.all();
            const allowed = Ingredients.withoutBlocked(everything);
            const { used, notes } = fixTypos(typed, everything);
            const strict = strictToggle.checked;

            results = allowed.map(recipe => scoreRecipe(recipe, used))
                .filter(result => result.matched.length && (!strict || !result.missing.length))
                .sort((a, b) => b.matched.length - a.matched.length || a.missing.length - b.missing.length);

            // Remembered so the back button returns to the same results
            sessionStorage.setItem('pantrySearch', JSON.stringify({ text: input.value, strict }));

            shown = 0;
            container.innerHTML = '';
            if (results.length) {
                subtitle.textContent = [`${plural(results.length, 'recipe')} found, best matches first.`, ...notes].join(' ');
                showMore();
                return;
            }

            subtitle.textContent = notes.join(' ');
            container.innerHTML = statusMessage(strict
                ? `<p>No recipe can be made with only those ingredients.</p>
                   <button type="button" class="btn btn-outline-danger btn-sm" id="relax-btn">Show recipes that need a few more</button>`
                : '<p class="mb-0">No recipes found. Try a different ingredient, or check your <a href="delete.html">blocked list</a>.</p>');
            document.getElementById('relax-btn')?.addEventListener('click', () => {
                strictToggle.checked = false;
                generate();
            });
        } catch (error) {
            console.error('Could not generate meals:', error);
            container.innerHTML = statusMessage('<p class="mb-0">We couldn\'t load the recipes. Check your connection and try again.</p>', 'warning');
        }
    }

    // ========== EVENTS ==========
    form.addEventListener('submit', event => {
        event.preventDefault();
        generate();
    });

    input.addEventListener('input', renderTags);
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            generate();
        }
    });

    tags.addEventListener('click', event => {
        const button = event.target.closest('.remove-tag');
        if (!button) return;
        input.value = readIngredients().filter(name => name !== button.dataset.name).join(', ');
        renderTags();
        input.focus();
    });

    strictToggle.addEventListener('change', () => {
        if (!section.classList.contains('hidden') && readIngredients().length) generate({ scroll: false });
    });

    moreBtn.addEventListener('click', showMore);

    // Coming back from a recipe: show the same results again
    if (new URLSearchParams(location.search).has('results')) {
        try {
            const last = JSON.parse(sessionStorage.getItem('pantrySearch'));
            if (last?.text) {
                input.value = last.text;
                strictToggle.checked = Boolean(last.strict);
                renderTags();
                generate();
            }
        } catch {
            // Nothing to restore
        }
    }
});
