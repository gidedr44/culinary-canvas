// ingredients.js - Decides when two ingredient names mean the same thing
//
// There are two kinds of matching:
//   Pantry matching is careful. Having "chicken" covers "chicken breast" but not "chicken stock".
//   Block matching is broad. Blocking "chicken" hides anything with chicken in it, stock included.

const Ingredients = (() => {
    // Different names for the same thing. Every name on a line becomes the first one.
    const SAME_THING = [
        ['cilantro', 'coriander leaf', 'coriander'],
        ['spring onion', 'scallion', 'green onion'],
        ['chickpea', 'garbanzo bean', 'garbanzo', 'can of chickpea'],
        ['eggplant', 'aubergine', 'egg plant', 'baby aubergine'],
        ['zucchini', 'courgette'],
        ['shrimp', 'king prawn', 'tiger prawn', 'prawn'],
        ['ground beef', 'minced beef', 'beef mince', 'lean minced beef', 'lean minced steak'],
        ['ground pork', 'minced pork', 'pork mince'],
        ['ground lamb', 'lamb mince', 'minced lamb'],
        ['ground turkey', 'turkey mince', 'minced turkey'],
        ['cornstarch', 'corn flour', 'corn starch'],
        ['powdered sugar', 'icing sugar', 'confectioners sugar', 'ground sugar'],
        ['all purpose flour', 'all-purpose flour', 'plain flour', 'white flour'],
        ['heavy cream', 'double cream', 'whipping cream', 'heavy whipping cream'],
        ['baking soda', 'bicarbonate of soda', 'sodium bicarbonate'],
        ['bell pepper', 'capsicum', 'red pepper', 'green pepper', 'yellow pepper', 'orange pepper', 'sweet red pepper', 'mixed pepper', 'roasted pepper'],
        ['arugula', 'rocket'],
        ['beet', 'beetroot'],
        ['bok choy', 'pak choi', 'bok choi', 'baby pak koi'],
        ['yogurt', 'yoghurt'],
        ['chili', 'chilli', 'chile', 'red chilli', 'green chilli'],
        ['ketchup', 'tomato ketchup'],
        ['tomato paste', 'tomato puree', 'tomato purée'],
        ['canola oil', 'rapeseed oil'],
        ['corn', 'sweetcorn', 'corn on the cob'],
        ['rutabaga', 'swede'],
        ['hazelnut', 'hazlenut'],
        ['ground coriander'],
        ['ground ginger'],
        ['ground mustard'],
        ['fava bean', 'broad bean'],
        ['garlic', 'garlic clove', 'garlic bulb', 'minced garlic'],
        ['black pepper', 'ground black pepper', 'peppercorn', 'whole black peppercorn', 'pepper', 'ground pepper']
    ];

    // Words that describe an ingredient without changing what it is
    const DESCRIPTIONS = new Set(('fresh freshly chopped diced dried minced sliced ground grated shredded large small medium baby ' +
        'raw frozen canned tinned cooked cold warm boiling hot melted chilled softened unsalted salted lean free range ' +
        'boneless skinless extra virgin plum cherry vine grape red white yellow brown new ripe ready rolled full fat ' +
        'semi skimmed whole strained natural greek plain stale crusty light dark granulated caster golden soft basmati ' +
        'jasmine floury russet mature unwaxed toasted roasted all purpose of can').split(' '));

    // Parts and cuts: "chicken thighs" is still chicken
    const CUTS = new Set(('breast thigh leg wing drumstick mince fillet steak chop shoulder loin tenderloin belly slice rib ' +
        'brisket shin shank cutlet flank knuckle leaf clove bulb stalk stick floret juice zest piece ball beaten cheese').split(' '));

    // Cases where the last word misleads: coconut milk is not milk
    const NOT_THE_SAME = {
        milk: ['coconut', 'almond', 'soya', 'soy', 'condensed', 'evaporated', 'sour'],
        butter: ['peanut', 'almond', 'vegan'],
        cream: ['ice', 'coconut', 'sour', 'cheese'],
        potato: ['sweet'],
        ginger: ['ground'],
        cheese: ['cream', 'cottage'],
        noodle: ['rice'],
        egg: ['flax'],
        bean: ['green', 'vanilla'],
        onion: ['spring']
    };

    // Foods where any kind will do: "rice" covers basmati, "cheese" covers cheddar cheese
    const ANY_KIND = new Set(('milk butter cream potato cheese noodle bean onion egg ginger pasta rice bread mushroom ' +
        'cabbage lentil sugar sausage').split(' '));

    // People usually have these, so they never count as missing
    const STAPLES = ['salt', 'black pepper', 'water', 'oil', 'olive oil', 'vegetable oil', 'sunflower oil', 'canola oil'];

    // One word that blocks a whole family of ingredients
    const FAMILIES = {
        nuts: 'nut almond walnut cashew pecan hazelnut hazlenut pistachio peanut marzipan nougatine chestnut frangipane',
        dairy: 'milk millk butter buttermilk cheese cream creme yogurt ghee custard fromage quark paneer feta ricotta mozzarella mozarella ' +
            'parmesan parmigiano cheddar gruyere gruyère brie mascarpone pecorino manchego queso malai caramel toffee chocolate dulce',
        gluten: 'flour bread breadcrumb pasta spaghetti macaroni noodle couscous bulgur semolina barley rye wheat tortilla ' +
            'pastry phyllo filo baguette ciabatta naan pita bun toast muffin biscuit cookie cracker pretzel linguine fettuccine ' +
            'farfalle rigatoni penne paccheri lasagne vermicelli udon freekeh farine beer stout wonton pudding seitan sevaiiya soy',
        shellfish: 'shrimp prawn crab lobster clam mussel oyster squid conch scallop seafood crayfish',
        fish: 'fish salmon tuna cod codfish haddock hake herring mackerel anchovy sardine pilchard trout barramundi monkfish snapper bass prahok worcestershire',
        pork: 'pork bacon ham prosciutto chorizo sausage lard pancetta jamon jamón pig morcilla kielbasa kabano',
        eggs: 'egg mayonnaise meringue'
    };
    // Names that contain a family word but don't belong to that family
    const NOT_IN_FAMILY = {
        dairy: /\b(coconut|almond|soya|soy|vegan|peanut)\b.*\b(milk|cream|butter)\b|\bbutter bean\b|\bcream of tartar\b/,
        gluten: /\b(rice|corn|chickpea|almond|cassava)\b.*\b(noodle|flour|vermicelli|tortilla)\b|\bblack pudding\b/,
        nuts: /\bwater chestnut\b|\bchestnut mushroom\b/,
        shellfish: /\boyster mushroom\b/,
        eggs: /\begg plant\b|\bflax egg\b/
    };
    FAMILIES.seafood = `${FAMILIES.shellfish} ${FAMILIES.fish}`;
    const FAMILY_ALIASES = { nut: 'nuts', egg: 'eggs' };

    function singular(word) {
        if (word.length < 4 || /(ss|us|is)$/.test(word)) return word;
        if (word === 'leaves') return 'leaf';
        if (word === 'chillies') return 'chilli';
        if (/(cookies|brownies)$/.test(word)) return word.slice(0, -1);
        if (/ies$/.test(word)) return word.slice(0, -3) + 'y';
        if (/(oes|shes|ches|xes)$/.test(word)) return word.slice(0, -2);
        return word.replace(/s$/, '');
    }

    function clean(text) {
        return String(text || '')
            .toLowerCase()
            .replace(/\(.*?\)/g, ' ')
            .replace(/[^\p{L}\s]/gu, ' ')
            .split(/\s+/)
            .filter(Boolean)
            .map(singular)
            .join(' ');
    }

    const sameThing = new Map();
    SAME_THING.forEach(names => names.forEach(name => sameThing.set(clean(name), clean(names[0]))));

    const normalCache = new Map();
    function normalize(text) {
        if (!normalCache.has(text)) {
            const cleaned = clean(text);
            // "fresh coriander" becomes "coriander" before looking for other names
            const words = cleaned.split(' ');
            while (words.length > 1 && !sameThing.has(words.join(' ')) && DESCRIPTIONS.has(words[0])) words.shift();
            const short = words.join(' ');
            normalCache.set(text, sameThing.get(cleaned) || sameThing.get(short) || cleaned);
        }
        return normalCache.get(text);
    }

    // Does having `have` cover the recipe ingredient `needed`?
    function covers(have, needed) {
        const a = normalize(have);
        const b = normalize(needed);
        if (!a || !b) return false;
        if (a === b) return true;

        const haveWords = a.split(' ');
        const last = haveWords[haveWords.length - 1];
        const words = b.split(' ');

        while (words.length >= haveWords.length) {
            // What the user has must be the end of the name, and anything before it only a description
            const start = words.length - haveWords.length;
            if (haveWords.every((word, i) => word === words[start + i])) {
                const before = words.slice(0, start);
                if (before.some(word => (NOT_THE_SAME[last] || []).includes(word))) return false;
                return ANY_KIND.has(last) || before.every(word => DESCRIPTIONS.has(word));
            }
            // Drop cuts from the end of the recipe's name and look again: "chicken breast" to "chicken"
            if (!CUTS.has(words[words.length - 1]) || words.join(' ') === 'cream cheese') return false;
            words.pop();
        }
        return false;
    }

    function isStaple(ingredient) {
        return STAPLES.some(staple => normalize(staple) === normalize(ingredient)) ||
            /^((kosher|sea|coarse|table) salt|(cold|warm|hot|boiling) water|extra virgin olive oil)$/.test(clean(ingredient));
    }

    // ========== BLOCKED INGREDIENTS ==========
    function getBlocked() {
        try {
            const list = JSON.parse(localStorage.getItem('bannedIngredients') || '[]');
            return Array.isArray(list) ? list.filter(item => typeof item === 'string' && item.trim()) : [];
        } catch {
            return [];
        }
    }

    function saveBlocked(list) {
        localStorage.setItem('bannedIngredients', JSON.stringify(list));
    }

    const hasPhrase = (text, phrase) => phrase && ` ${text} `.includes(` ${phrase} `);

    function blocks(blockedTerm, ingredient) {
        const names = [clean(ingredient), normalize(ingredient)];
        const typed = String(blockedTerm).trim().toLowerCase();
        const familyName = FAMILY_ALIASES[typed] || typed;
        const family = Object.hasOwn(FAMILIES, familyName) && FAMILIES[familyName];
        if (family) {
            if (NOT_IN_FAMILY[familyName]?.test(names[0])) return false;
            return family.split(' ').some(word => names.some(name => hasPhrase(name, clean(word))));
        }
        const terms = [clean(blockedTerm), normalize(blockedTerm)];
        return terms.some(term => names.some(name => hasPhrase(name, term)));
    }

    // The first blocked ingredient found in a recipe, or null
    function findBlocked(recipe, blockedList = getBlocked()) {
        for (const item of recipe.ingredients) {
            if (blockedList.some(term => blocks(term, item.name))) return item.name;
        }
        return null;
    }

    function withoutBlocked(recipes) {
        const blockedList = getBlocked();
        return blockedList.length ? recipes.filter(recipe => !findBlocked(recipe, blockedList)) : recipes;
    }

    // ========== TYPING MISTAKES ==========
    function editDistance(a, b) {
        let beforePrevious = null;
        let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
        for (let i = 1; i <= a.length; i++) {
            const current = [i];
            for (let j = 1; j <= b.length; j++) {
                current[j] = Math.min(
                    previous[j] + 1,
                    current[j - 1] + 1,
                    previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
                );
                // Two letters swapped, like "galric", count as one mistake
                if (beforePrevious && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                    current[j] = Math.min(current[j], beforePrevious[j - 2] + 1);
                }
            }
            beforePrevious = previous;
            previous = current;
        }
        return previous[b.length];
    }

    // Closest known ingredient to a word nothing matched, or null
    function closest(term, knownNames) {
        const typed = clean(term);
        if (typed.length < 4) return null;
        const limit = typed.length > 6 ? 2 : 1;
        let best = null;
        let bestDistance = limit + 1;
        for (const name of knownNames) {
            const known = clean(name);
            if (Math.abs(known.length - typed.length) > limit) continue;
            const distance = editDistance(typed, known);
            if (distance < bestDistance) {
                best = name;
                bestDistance = distance;
            }
        }
        return best;
    }

    return { covers, isStaple, blocks, getBlocked, saveBlocked, findBlocked, withoutBlocked, closest };
})();
