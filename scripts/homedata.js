// homedata.js - "Clear All Data" on the home page
document.addEventListener('DOMContentLoaded', () => {
    const clearBtn = document.getElementById('clearDataBtnHome');

    async function countSaved() {
        return { meals: await db.meals.count(), blocked: Ingredients.getBlocked().length };
    }

    async function updateButton() {
        try {
            const { meals, blocked } = await countSaved();
            clearBtn.classList.toggle('hidden', meals + blocked === 0);
        } catch (error) {
            console.error('Could not count saved data:', error);
        }
    }

    async function clearData() {
        try {
            const { meals, blocked } = await countSaved();
            const question = `This deletes ${plural(meals, 'saved meal')} and ${plural(blocked, 'blocked ingredient')} ` +
                'from this browser. It can\'t be undone.\n\nDelete everything?';
            if (!confirm(question)) return;

            await db.meals.clear();
            ['bannedIngredients', 'selectedMeal', 'mealReferrer', 'kitchenTimers'].forEach(key => localStorage.removeItem(key));
            sessionStorage.removeItem('pantrySearch');
            await Recipes.clearCache();
            location.href = 'index.html';
        } catch (error) {
            console.error('Could not clear data:', error);
            showToast('Something went wrong and your data was not cleared.', 'danger');
        }
    }

    clearBtn.addEventListener('click', clearData);
    updateButton();
});
