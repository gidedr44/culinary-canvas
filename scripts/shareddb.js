// javaScript/sharedDb.js - Shared database initialization for all pages
let db;

async function initializeDatabase() {
    if (db) return db;

    try {
        db = new Dexie('MyMealDatabase');
        db.version(3).stores({
            meals: '++id, name, description, ingredients, instructions, imageUrl, prepTime, servings, difficulty, cuisine, nutrition, tips, equipment, createdAt'
        });

        await db.open();
        console.log('Database initialized');

        // Make it available globally
        window.db = db;
        return db;

    } catch (error) {
        console.error('Failed to initialize database:', error);
        throw error;
    }
}

// Auto-initialize if on a page that needs it
if (document.querySelector('[data-needs-db]')) {
    initializeDatabase().catch(console.error);
}