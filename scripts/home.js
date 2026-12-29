// javaScript/home.js - Home page functionality for TheMealDB API

// -------------------------------
// BANNED INGREDIENT UTILITIES
// -------------------------------
localStorage.setItem('mealReferrer', 'home');

function getBannedIngredients() {
    return JSON.parse(localStorage.getItem("bannedIngredients") || "[]");
}

function recipeUsesBannedIngredient(recipe) {
    const banned = getBannedIngredients();

    if (!recipe) return false;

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
// MAIN HOME PAGE FUNCTIONALITY
// -------------------------------
document.addEventListener('DOMContentLoaded', () => {
    console.log('Home page loaded, initializing API meals...');

    const API_KEY = '1';
    const API_BASE = 'https://www.themealdb.com/api/json/v2';

    // FLAG MAP (fallback = 🌍)
    const FLAG_MAP = {
        Algerian: "DZ",
        American: "US",
        Argentinian: "AR",
        Australian: "AU",
        British: "GB",
        Canadian: "CA",
        Chinese: "CN",
        Croatian: "HR",
        Dutch: "NL",
        Egyptian: "EG",
        Filipino: "PH",
        French: "FR",
        Greek: "GR",
        Indian: "IN",
        Irish: "IE",
        Italian: "IT",
        Jamaican: "JM",
        Japanese: "JP",
        Kenyan: "KE",
        Malaysian: "MY",
        Mexican: "MX",
        Moroccan: "MA",
        Norwegian: "NO",
        Polish: "PL",
        Portuguese: "PT",
        Russian: "RU",
        "Saudi Arabian": "SA",
        Slovakian: "SK",
        Spanish: "ES",
        Syrian: "SY",
        Thai: "TH",
        Tunisian: "TN",
        Turkish: "TR",
        Ukrainian: "UA",
        Uruguayan: "UY",
        Venezulan: "VE",
        Vietnamese: "VN"
    };

    // ------------------------------------------------
    // Render meal card
    // ------------------------------------------------
    function createMealCard(meal, showArea = true) {
        return `
            <div class="col-6 col-md-4 col-lg-3">
                <div class="card border-0 clickable-meal-card" 
                     data-meal-id="${meal.idMeal}"
                     data-meal-name="${meal.strMeal}"
                     data-meal-thumb="${meal.strMealThumb}"
                     data-meal-area="${meal.strArea}"
                     style="cursor: pointer;">
                    <img src="${meal.strMealThumb}" 
                         class="card-img-top rounded" 
                         alt="${meal.strMeal}"
                         style="height: 180px; object-fit: cover;">
                    <div class="card-body p-2">
                        <p class="card-text fw-semibold mb-0">${meal.strMeal}</p>
                        ${showArea && meal.strArea ? `<small class="text-muted">${meal.strArea}</small>` : ''}
                    </div>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------
    // SINGLE CLICK HANDLER - No duplicate listeners
    // ------------------------------------------------
    function setupMealCardListeners() {
        console.log('Setting up meal card listeners');

        // Remove any existing listeners first
        document.querySelectorAll('.clickable-meal-card').forEach(card => {
            const newCard = card.cloneNode(true);
            card.parentNode.replaceChild(newCard, card);
        });

        // Add fresh listeners
        document.addEventListener('click', function (event) {
            const card = event.target.closest('.clickable-meal-card');
            if (card) {
                event.preventDefault();
                event.stopPropagation();

                const mealId = card.getAttribute('data-meal-id');
                const mealName = card.getAttribute('data-meal-name');
                const mealThumb = card.getAttribute('data-meal-thumb');
                const mealArea = card.getAttribute('data-meal-area');

                console.log('Meal card clicked:', mealName, mealId);

                if (mealId) {
                    // Store meal data for detail page
                    localStorage.setItem('selectedMeal', JSON.stringify({
                        id: mealId,
                        name: mealName,
                        imageUrl: mealThumb,
                        area: mealArea,
                        source: 'themealdb'
                    }));

                    // Navigate with from parameter
                    window.location.href = `mealdetail.html?id=${mealId}&source=themealdb&from=home`;
                }
            }
        });
    }

    // ------------------------------------------------
    // FIXED — Filter meals by origin (AREA)
    // ------------------------------------------------
    async function filterByOrigin(areaName) {
        console.log("Filtering meals for area:", areaName);

        const trendingContainer = document.getElementById('trending-meals');

        // Show loading spinner
        showLoadingSpinner('trending-meals', `Loading ${areaName} meals...`);

        try {
            const res = await fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?a=${encodeURIComponent(areaName)}`);
            const data = await res.json();

            trendingContainer.innerHTML = "";

            if (!data.meals) {
                trendingContainer.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <div class="alert alert-warning">
                            <i class="bi bi-emoji-frown"></i>
                            <h5 class="mt-2">No meals found</h5>
                            <p>No ${areaName} meals available at the moment.</p>
                        </div>
                    </div>
                `;
                return;
            }

            // Get detailed info for each meal
            const detailedMeals = [];
            const maxMeals = Math.min(data.meals.length, 9); // Limit to 9 meals

            // Show progress indicator
            if (maxMeals > 0) {
                trendingContainer.innerHTML = `
                    <div class="col-12 text-center py-4">
                        <div class="spinner-border spinner-border-sm text-primary" role="status"></div>
                        <p class="text-muted mt-2">Loading ${maxMeals} ${areaName} meals...</p>
                        <div class="progress mt-2" style="height: 5px;">
                            <div class="progress-bar progress-bar-striped progress-bar-animated" 
                                style="width: 0%" id="loadingProgress"></div>
                        </div>
                    </div>
                `;
            }

            for (let i = 0; i < maxMeals; i++) {
                try {
                    // Update progress bar
                    const progress = Math.round((i + 1) / maxMeals * 100);
                    const progressBar = document.getElementById('loadingProgress');
                    if (progressBar) {
                        progressBar.style.width = `${progress}%`;
                    }

                    const detailRes = await fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${data.meals[i].idMeal}`);
                    const detailData = await detailRes.json();

                    if (detailData.meals && detailData.meals[0]) {
                        // Filter out banned ingredients
                        if (!recipeUsesBannedIngredient(detailData.meals[0])) {
                            detailedMeals.push(detailData.meals[0]);
                        }
                    }
                } catch (err) {
                    console.error('Error fetching meal details:', err);
                }

                // Add slight delay to avoid rate limiting
                if (i < maxMeals - 1) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            }

            // Clear container and display results
            trendingContainer.innerHTML = "";

            if (detailedMeals.length === 0) {
                trendingContainer.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <div class="alert alert-warning">
                            <i class="bi bi-shield-slash"></i>
                            <h5 class="mt-2">No meals available</h5>
                            <p>All ${areaName} meals contain ingredients you've banned.</p>
                            <button class="btn btn-sm btn-outline-warning mt-2" onclick="filterByOrigin('${areaName}')">
                                Try again
                            </button>
                        </div>
                    </div>
                `;
                return;
            }

            // Display filtered meals
            detailedMeals.forEach(meal => {
                trendingContainer.innerHTML += createMealCard(meal, false);
            });

            // Setup listeners after a short delay
            setTimeout(() => setupMealCardListeners(), 50);

        } catch (err) {
            console.error(err);
            trendingContainer.innerHTML = `
                <div class="col-12 text-center py-5">
                    <div class="alert alert-danger">
                        <i class="bi bi-exclamation-triangle"></i>
                        <h5 class="mt-2">Failed to load meals</h5>
                        <p>Error loading ${areaName} meals. Please try again.</p>
                        <button class="btn btn-sm btn-outline-danger mt-2" onclick="filterByOrigin('${areaName}')">
                            Retry
                        </button>
                    </div>
                </div>
            `;
        }
    }

    // ========== LOADING SPINNER FUNCTIONS ==========
    function showLoadingSpinner(containerId, message = 'Loading meals...') {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = `
            <div class="col-12 text-center py-5">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="text-muted mt-2">${message}</p>
            </div>
        `;
    }

    function hideLoadingSpinner(containerId) {
        const container = document.getElementById(containerId);
        // Just clear the container - the calling function will populate it
        container.innerHTML = '';
    }

    // ------------------------------------------------
    // FIXED — Load meal areas + make them clickable
    // ------------------------------------------------
    async function loadMealAreas() {
        const container = document.getElementById("meal-areas");
        if (!container) return;

        try {
            const res = await fetch("https://www.themealdb.com/api/json/v1/1/list.php?a=list");
            const data = await res.json();

            console.log("Loaded areas:", data.meals);

            container.innerHTML = "";

            data.meals.forEach(area => {
                const areaName = area.strArea;
                const flag = FLAG_MAP[areaName] || "🌍";

                const col = document.createElement("div");
                col.className = "col-6 col-md-4 col-lg-3";

                col.innerHTML = `
                    <div class="card border-0 p-3 text-center shadow-sm rounded clickable-area" 
                         data-area="${areaName}"
                         style="cursor: pointer;">
                        <div style="font-size: 32px;">${flag}</div>
                        <p class="fw-semibold mb-0">${areaName}</p>
                    </div>
                `;

                col.addEventListener("click", () => {
                    console.log("Clicked area:", areaName);
                    // Update the section title
                    const sectionTitle = document.querySelector('#trending-meals').previousElementSibling;
                    if (sectionTitle && sectionTitle.tagName === 'H3') {
                        sectionTitle.textContent = `Trending ${areaName} Meals`;
                    }
                    filterByOrigin(areaName);
                });

                container.appendChild(col);
            });

        } catch (err) {
            console.error("Area load failed:", err);

            container.innerHTML = `
                <div class="col-12 text-center text-danger">
                    <p>Failed to load meal origins.</p>
                </div>
            `;
        }
    }

    // ------------------------------------------------
    // Random meals (Trending)
    // ------------------------------------------------
    async function fetchRandomMeals(count = 10) {
        try {
            const meals = [];
            const uniqueIds = new Set();

            while (meals.length < count) {
                const response = await fetch(`${API_BASE}/${API_KEY}/random.php`);
                const data = await response.json();

                if (data.meals && data.meals[0]) {
                    const meal = data.meals[0];
                    if (!uniqueIds.has(meal.idMeal)) {
                        uniqueIds.add(meal.idMeal);
                        meals.push(meal);
                    }
                }

                if (uniqueIds.size > 20) break;
            }

            return meals.slice(0, count);
        } catch (error) {
            console.error('Error fetching random meals:', error);
            return [];
        }
    }

    async function fetchLatestMeals(count = 6) {
        try {
            const meals = [];
            const letters = ['a', 'b', 'c', 'd', 'e', 'f'];

            for (const letter of letters) {
                if (meals.length >= count) break;

                const response = await fetch(`${API_BASE}/${API_KEY}/search.php?f=${letter}`);
                const data = await response.json();

                if (data.meals) {
                    const newMeals = data.meals.slice(0, 2);
                    meals.push(...newMeals);
                }

                await new Promise(resolve => setTimeout(resolve, 300));
            }

            return shuffleArray(meals).slice(0, count);
        } catch (error) {
            console.error('Error fetching latest meals:', error);
            return [];
        }
    }

    function shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    // ------------------------------------------------
    // Load Trending + Recent
    // ------------------------------------------------
    async function loadAPIMeals() {
        const trendingContainer = document.getElementById('trending-meals');
        const recentContainer = document.getElementById('recent-meals');

        trendingContainer.innerHTML = `
            <div class="col-12 text-center py-4">
                <div class="spinner-border text-primary" role="status"></div>
                <p class="text-muted mt-2">Loading trending meals...</p>
            </div>
        `;

        recentContainer.innerHTML = `
            <div class="col-12 text-center py-4">
                <div class="spinner-border text-primary" role="status"></div>
                <p class="text-muted mt-2">Loading recent meals...</p>
            </div>
        `;

        try {
            const trendingMeals = await fetchRandomMeals(15);
            const filteredTrending = trendingMeals.filter(meal => !recipeUsesBannedIngredient(meal));

            trendingContainer.innerHTML = filteredTrending.slice(0, 9).map(meal =>
                createMealCard(meal, true)
            ).join('');

            const recentMeals = await fetchLatestMeals(15);
            const filteredRecent = recentMeals.filter(meal => !recipeUsesBannedIngredient(meal));

            recentContainer.innerHTML = filteredRecent.slice(0, 9).map(meal =>
                createMealCard(meal, true)
            ).join('');

            // Setup listeners once after everything is loaded
            setTimeout(() => setupMealCardListeners(), 100);

        } catch (error) {
            console.error('Error loading API meals:', error);
        }
    }

    // ------------------------------------------------
    // STARTUP
    // ------------------------------------------------
    loadMealAreas();
    loadAPIMeals();

    // Setup listeners for initial page load
    setTimeout(() => setupMealCardListeners(), 500);
});