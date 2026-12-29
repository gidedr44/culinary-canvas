// delete.js - The list of ingredients the user doesn't want to see
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('blockForm');
    const input = document.getElementById('ingredientInput');
    const list = document.getElementById('bannedList');
    const empty = document.getElementById('currentBanned');
    const clearBtn = document.getElementById('clearAllButton');
    const summary = document.getElementById('blockSummary');
    const quick = document.getElementById('quickBlock');

    let recipes = null;

    function render() {
        const blocked = Ingredients.getBlocked();
        empty.classList.toggle('hidden', blocked.length > 0);
        clearBtn.classList.toggle('hidden', blocked.length === 0);

        list.innerHTML = blocked.map(name => {
            const hidden = recipes && recipes.filter(recipe => Ingredients.findBlocked(recipe, [name])).length;
            return `
                <span class="ingredient-tag">${escapeHtml(name)}${hidden === null ? '' : ` <small>(${plural(hidden, 'recipe')})</small>`}
                    <button type="button" class="remove-tag" data-name="${escapeHtml(name)}"
                            aria-label="Stop blocking ${escapeHtml(name)}">&times;</button>
                </span>
            `;
        }).join('');

        quick.querySelectorAll('button').forEach(button => {
            button.disabled = blocked.includes(button.dataset.name);
        });

        summary.textContent = recipes && blocked.length
            ? `Hiding ${recipes.length - Ingredients.withoutBlocked(recipes).length} of ${recipes.length} recipes.`
            : '';
    }

    function add(names) {
        const blocked = Ingredients.getBlocked();
        const added = [...new Set(names.map(name => name.trim().toLowerCase()).filter(Boolean))]
            .filter(name => !blocked.includes(name));
        if (added.length) {
            Ingredients.saveBlocked([...blocked, ...added]);
            showToast(`Blocked ${added.join(', ')}.`, 'success');
        }
        render();
        return added.length;
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        const names = input.value.split(/[,\n]/).filter(name => name.trim());
        if (!names.length) {
            showToast('Type an ingredient first.', 'warning');
        } else if (!add(names)) {
            showToast('That is already on your list.', 'info');
        }
        input.value = '';
        input.focus();
    });

    quick.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button) add([button.dataset.name]);
    });

    list.addEventListener('click', event => {
        const button = event.target.closest('.remove-tag');
        if (!button) return;
        Ingredients.saveBlocked(Ingredients.getBlocked().filter(name => name !== button.dataset.name));
        render();
    });

    clearBtn.addEventListener('click', () => {
        if (!confirm('Remove every ingredient from your blocked list?')) return;
        Ingredients.saveBlocked([]);
        render();
    });

    render();
    Recipes.all().then(all => {
        recipes = all;
        render();
    }).catch(error => console.error('Could not count recipes:', error));
});
