// javaScript/discovery.js
let currentLetterIndex = 0;
const alphabet = "abcdefghijklmnopqrstuvwxyz".split("");
let loading = false;
let scrollThrottle = false;

// -------------------------------
// FETCH ALL MEALS BY LETTER
// -------------------------------
async function fetchMeals(letter) {
  try {
    const res = await fetch(`https://www.themealdb.com/api/json/v2/1/search.php?f=${letter}`);

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    return data.meals || [];
  } catch (error) {
    console.error(`Error fetching meals for letter ${letter}:`, error);
    return [];
  }
}

// -------------------------------
// BANNED INGREDIENT SYSTEM
// -------------------------------
function getBannedIngredients() {
  return JSON.parse(localStorage.getItem("bannedIngredients") || "[]");
}

function recipeUsesBannedIngredient(recipe) {
  const banned = getBannedIngredients();

  // Check if recipe object exists
  if (!recipe) return false;

  // For TheMealDB API meals
  if (recipe.idMeal || recipe.strMeal) {
    for (let i = 1; i <= 20; i++) {
      const ingredient = recipe[`strIngredient${i}`];
      if (ingredient && banned.includes(ingredient.trim().toLowerCase())) {
        console.log(`Blocked "${recipe.strMeal}" - contains banned ingredient: ${ingredient}`);
        return true;
      }
    }
  }

  return false;
}

// -------------------------------
// CREATE CARD HTML
// -------------------------------
function createCard(meal) {
  return `
    <div class="col-6 col-md-4 col-lg-3">
      <div class="card recipe-card border-0 shadow-sm h-100 clickable-meal-card"
           data-meal-id="${meal.idMeal}"
           data-meal-name="${meal.strMeal}"
           data-meal-thumb="${meal.strMealThumb}"
           data-meal-area="${meal.strArea}"
           data-meal-category="${meal.strCategory}">
        <img src="${meal.strMealThumb}" class="card-img-top rounded-top" alt="${meal.strMeal}"
             style="height: 180px; object-fit: cover;">
        <div class="card-body text-center d-flex flex-column">
          <h2 class="card-title fw-semibold">${meal.strMeal}</h2>
          <small class="text-muted mt-auto">${meal.strArea} • ${meal.strCategory}</small>
        </div>
      </div>
    </div>
  `;
}

// -------------------------------
// MEAL CARD CLICK HANDLER
// -------------------------------
function setupCardClickListeners() {
  document.querySelectorAll('.clickable-meal-card').forEach(card => {
    card.addEventListener('click', function () {
      const mealId = this.getAttribute('data-meal-id');
      const mealName = this.getAttribute('data-meal-name');
      const mealThumb = this.getAttribute('data-meal-thumb');
      const mealArea = this.getAttribute('data-meal-area');
      const mealCategory = this.getAttribute('data-meal-category');

      if (mealId) {
        const mealData = {
          id: mealId,
          name: mealName,
          imageUrl: mealThumb,
          area: mealArea,
          category: mealCategory,
          source: 'themealdb'
        };

        localStorage.setItem('selectedMeal', JSON.stringify(mealData));
        window.location.href = `mealdetail.html?id=${mealId}&source=themealdb&from=discovery`;
      }
    });
  });
}

// -------------------------------
// LOAD MORE MEALS WITH FILTERING
// -------------------------------
async function loadMoreMeals() {
  if (loading || currentLetterIndex >= alphabet.length) return;

  loading = true;

  document.getElementById("spinner")?.classList.remove("visually-hidden");
  document.getElementById("error-message")?.classList.add("visually-hidden");

  const letter = alphabet[currentLetterIndex];
  console.log(`Loading meals for letter: ${letter}`);

  try {
    const meals = await fetchMeals(letter);
    const container = document.getElementById("recipe-container");

    let displayedCount = 0;

    if (meals && meals.length > 0) {
      meals.forEach(meal => {
        // FILTER BANNED INGREDIENTS
        if (recipeUsesBannedIngredient(meal)) {
          console.log(`Filtered out: ${meal.strMeal} (contains banned ingredient)`);
          return; // skip this meal
        }

        container.innerHTML += createCard(meal);
        displayedCount++;
      });

      console.log(`Loaded ${displayedCount}/${meals.length} meals for letter ${letter} (${meals.length - displayedCount} filtered)`);

      if (displayedCount > 0) {
        setTimeout(() => setupCardClickListeners(), 100);
      }
    } else {
      console.log(`No meals found for letter: ${letter}`);
    }

    currentLetterIndex++;

    if (currentLetterIndex >= alphabet.length) {
      document.getElementById("end-message")?.classList.remove("visually-hidden");
      console.log("All letters processed");
    }

  } catch (error) {
    console.error("Error loading meals:", error);
    const errorEl = document.getElementById("error-message");
    if (errorEl) {
      errorEl.textContent = `Error: ${error.message}`;
      errorEl.classList.remove("visually-hidden");
    }
  }

  document.getElementById("spinner")?.classList.add("visually-hidden");

  setTimeout(() => {
    loading = false;
  }, 1000);
}

// -------------------------------
// INITIAL LOAD
// -------------------------------
document.addEventListener('DOMContentLoaded', () => {
  console.log("DOM loaded, starting meal loading...");
  loadMoreMeals();
  setTimeout(() => setupCardClickListeners(), 500);
});

// -------------------------------
// INFINITE SCROLL
// -------------------------------
window.addEventListener("scroll", () => {
  if (scrollThrottle) return;

  scrollThrottle = true;

  const scrollPosition = window.innerHeight + window.scrollY;
  const documentHeight = document.body.offsetHeight;

  if (scrollPosition >= documentHeight - 500) {
    console.log("Near bottom, loading more...");
    loadMoreMeals();
  }

  setTimeout(() => {
    scrollThrottle = false;
  }, 500);
});

// discovery.js - Add this function and update click handler
function setupCardClickListeners() {
  document.querySelectorAll('.clickable-meal-card').forEach(card => {
    card.addEventListener('click', function () {
      const mealId = this.getAttribute('data-meal-id');
      const mealName = this.getAttribute('data-meal-name');
      const mealThumb = this.getAttribute('data-meal-thumb');
      const mealArea = this.getAttribute('data-meal-area');
      const mealCategory = this.getAttribute('data-meal-category');

      if (mealId) {
        const mealData = {
          id: mealId,
          name: mealName,
          imageUrl: mealThumb,
          area: mealArea,
          category: mealCategory,
          source: 'themealdb'
        };

        // Save where we came from
        localStorage.setItem('selectedMeal', JSON.stringify(mealData));
        localStorage.setItem('mealReferrer', 'discovery');

        window.location.href = `mealdetail.html?id=${mealId}&source=themealdb`;
      }
    });
  });
}