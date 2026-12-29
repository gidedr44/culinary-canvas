// javaScript/db.js
const db = new Dexie('MyMealDatabase');

db.version(3).stores({
  meals: '++id, name, description, ingredients, instructions, imageUrl, prepTime, servings, difficulty, cuisine, nutrition, tips, equipment, createdAt'
});

db.meals = db.table('meals');