// db.js - The user's own meals, stored in this browser with Dexie (IndexedDB)
const db = new Dexie('MyMealDatabase');

db.version(3).stores({
    meals: '++id, name, description, ingredients, instructions, imageUrl, prepTime, servings, difficulty, cuisine, nutrition, tips, equipment, createdAt'
});

const isImported = meal => Boolean(meal.source) && meal.source !== 'user-created';

// Lists are stored as text with one item per line. Older imports saved arrays.
function toLines(value) {
    return (Array.isArray(value) ? value : String(value || '').split('\n'))
        .map(line => String(line).replace(/^\s*[•\-*]\s*/, '').replace(/^(\s*\d+[.)]\s+)+/, '').trim())
        .filter(Boolean);
}
