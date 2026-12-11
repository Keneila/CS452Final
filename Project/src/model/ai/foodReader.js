/* Simulated "AI" that splits a food note into the foods eaten and sorts each into food groups.
   Output shape: [{ name: 'Turkey sandwich', cats: ['Protein', 'Grains'], user?: true }]

   Two kinds of groups:
   - FOOD_GROUP_WORDS: groups people see and can change in the habits survey ("Change group").
   - INSIGHT_GROUP_WORDS: hidden groups used only by predictions (habit patterns on Profile, Today and
     the Forecast). They mirror the app's tips (iron, calcium, magnesium...) and are worked out from
     food names whenever patterns are calculated, so they also apply to older entries.

   Words match whole words only, so "tea" doesn't match "steak" and "water" doesn't match "watermelon".
   Plurals are matched automatically: egg -> eggs, peach -> peaches, berry -> berries.
   Write each word in lowercase and singular (unless the food is always plural, like "fries").
   Avoid phrases containing "and", "with", "plus" or "then": the note is split into foods at those words. */

export const FOOD_GROUP_WORDS = {
  'Sweets': ['chocolate', 'dark chocolate', 'candy', 'cookie', 'oreo', 'sweets', 'dessert', 'ice cream', 'gelato', 'frozen yogurt', 'popsicle', 'cake', 'cupcake', 'cheesecake', 'donut', 'doughnut', 'brownie', 'pie', 'pastry', 'croissant', 'muffin', 'cinnamon roll', 'churro', 'macaron', 'tiramisu', 'gummy', 'gummies', 'licorice', 'lollipop', 'marshmallow', 'caramel', 'fudge', 'skittles', 'snickers', 'nutella', 'syrup', 'sugar', 'honey', 'jam', 'jelly', 'frosting', 'pudding', 'milkshake', 'hot chocolate'],
  'Dairy': ['dairy', 'milk', 'chocolate milk', 'cheese', 'cheddar', 'mozzarella', 'parmesan', 'feta', 'cottage cheese', 'cream cheese', 'yogurt', 'yoghurt', 'greek yogurt', 'frozen yogurt', 'kefir', 'butter', 'cream', 'sour cream', 'whipped cream', 'ice cream', 'gelato', 'milkshake', 'latte', 'cappuccino', 'frappuccino', 'hot chocolate', 'cheeseburger', 'quesadilla', 'pizza'],
  'Protein': ['turkey', 'chicken', 'beef', 'meat', 'steak', 'pork', 'ham', 'bacon', 'sausage', 'pepperoni', 'salami', 'pastrami', 'lamb', 'veal', 'venison', 'brisket', 'rib', 'burger', 'hamburger', 'cheeseburger', 'hot dog', 'corn dog', 'meatball', 'meatloaf', 'jerky', 'nugget', 'chicken tender', 'wing', 'taco', 'burrito', 'fish', 'salmon', 'tuna', 'cod', 'tilapia', 'sardine', 'mackerel', 'trout', 'shrimp', 'crab', 'lobster', 'scallop', 'oyster', 'sushi', 'egg', 'omelet', 'omelette', 'tofu', 'tempeh', 'seitan', 'edamame', 'bean', 'black bean', 'lentil', 'chickpea', 'hummus', 'falafel', 'protein shake', 'protein bar', 'greek yogurt', 'cottage cheese'],
  'Grains': ['sandwich', 'bread', 'toast', 'french toast', 'bagel', 'bun', 'croissant', 'biscuit', 'muffin', 'english muffin', 'pancake', 'waffle', 'crepe', 'tortilla', 'wrap', 'pita', 'naan', 'flatbread', 'burrito', 'taco', 'quesadilla', 'pasta', 'spaghetti', 'macaroni', 'mac', 'lasagna', 'noodle', 'ramen', 'udon', 'pho', 'rice', 'fried rice', 'risotto', 'sushi', 'dumpling', 'oat', 'oatmeal', 'porridge', 'granola', 'cereal', 'grits', 'couscous', 'quinoa', 'barley', 'farro', 'bulgur', 'cracker', 'pretzel', 'popcorn', 'pizza', 'rice cake', 'cornbread'],
  'Vegetables': ['salad', 'vegetable', 'veggie', 'greens', 'spinach', 'kale', 'lettuce', 'arugula', 'romaine', 'cabbage', 'coleslaw', 'collard greens', 'swiss chard', 'bok choy', 'broccoli', 'cauliflower', 'brussels sprout', 'carrot', 'celery', 'cucumber', 'tomato', 'bell pepper', 'zucchini', 'squash', 'pumpkin', 'eggplant', 'asparagus', 'green bean', 'pea', 'snap pea', 'corn', 'onion', 'mushroom', 'potato', 'sweet potato', 'yam', 'beet', 'radish', 'artichoke', 'okra', 'sprout', 'edamame', 'stir fry'],
  'Fruit': ['fruit', 'fruit salad', 'dried fruit', 'apple', 'applesauce', 'banana', 'berry', 'strawberry', 'blueberry', 'raspberry', 'blackberry', 'cranberry', 'cherry', 'grape', 'raisin', 'orange', 'clementine', 'mandarin', 'tangerine', 'grapefruit', 'mango', 'pineapple', 'papaya', 'peach', 'nectarine', 'plum', 'prune', 'apricot', 'pear', 'melon', 'watermelon', 'cantaloupe', 'honeydew', 'kiwi', 'pomegranate', 'fig', 'avocado', 'acai', 'smoothie'],
  'Nuts and seeds': ['nut', 'mixed nut', 'almond', 'peanut', 'peanut butter', 'almond butter', 'cashew', 'walnut', 'pecan', 'pistachio', 'hazelnut', 'macadamia', 'brazil nut', 'pine nut', 'nutella', 'trail mix', 'seed', 'sunflower seed', 'pumpkin seed', 'pepita', 'chia', 'flax', 'flaxseed', 'hemp seed', 'sesame', 'tahini'],
  'Caffeine': ['coffee', 'iced coffee', 'cold brew', 'espresso', 'americano', 'latte', 'cappuccino', 'macchiato', 'mocha', 'frappuccino', 'tea', 'black tea', 'green tea', 'iced tea', 'sweet tea', 'chai', 'matcha', 'yerba mate', 'soda', 'cola', 'coke', 'diet coke', 'pepsi', 'dr pepper', 'mountain dew', 'energy drink', 'red bull', 'pre-workout'],
  'Sugary drinks': ['soda', 'cola', 'coke', 'pepsi', 'dr pepper', 'mountain dew', 'sprite', 'root beer', 'ginger ale', 'juice', 'orange juice', 'apple juice', 'fruit punch', 'lemonade', 'sweet tea', 'energy drink', 'red bull', 'sports drink', 'gatorade', 'powerade', 'milkshake', 'slushie', 'frappuccino', 'bubble tea', 'boba', 'hot chocolate', 'chocolate milk'],
  'Alcohol': ['alcohol', 'beer', 'ipa', 'lager', 'wine', 'red wine', 'white wine', 'rosé', 'champagne', 'prosecco', 'cocktail', 'mixed drink', 'vodka', 'tequila', 'rum', 'whiskey', 'whisky', 'bourbon', 'gin', 'margarita', 'mimosa', 'sangria', 'martini', 'mojito', 'hard seltzer', 'white claw', 'hard cider', 'sake', 'soju'],
  'Salty or fried': ['chips', 'potato chip', 'tortilla chip', 'fries', 'french fries', 'tater tot', 'hash brown', 'onion ring', 'pizza', 'burger', 'cheeseburger', 'hot dog', 'corn dog', 'nugget', 'chicken tender', 'fried chicken', 'wing', 'fried', 'deep fried', 'fried rice', 'egg roll', 'spring roll', 'mozzarella stick', 'nachos', 'salty', 'pretzel', 'popcorn', 'bacon', 'jerky', 'pepperoni', 'salami', 'ramen', 'instant noodle', 'cheetos', 'doritos', 'pickle', 'soy sauce'],
  'Spicy': ['spicy', 'hot sauce', 'sriracha', 'buffalo', 'chili', 'chilli', 'chile', 'jalapeño', 'jalapeno', 'habanero', 'cayenne', 'chipotle', 'red pepper flake', 'curry', 'vindaloo', 'tikka masala', 'salsa', 'kimchi', 'wasabi', 'gochujang', 'harissa', 'szechuan', 'sichuan', 'hot cheetos', 'flamin hot'],
  'Water': ['water', 'sparkling water', 'mineral water', 'seltzer', 'la croix', 'coconut water']
};

// Hidden groups. Shown in habit patterns only, never offered as choices.
export const INSIGHT_GROUP_WORDS = {
  'Iron-rich': ['beef', 'steak', 'burger', 'hamburger', 'cheeseburger', 'lamb', 'venison', 'brisket', 'liver', 'oyster', 'clam', 'mussel', 'sardine', 'spinach', 'kale', 'swiss chard', 'collard greens', 'lentil', 'bean', 'black bean', 'chickpea', 'hummus', 'tofu', 'tempeh', 'edamame', 'quinoa', 'pumpkin seed', 'pepita', 'cashew', 'dark chocolate', 'raisin', 'prune', 'dried apricot', 'fortified cereal', 'cereal', 'cream of wheat', 'molasses'],
  'Calcium-rich': ['milk', 'chocolate milk', 'cheese', 'cheddar', 'mozzarella', 'parmesan', 'feta', 'cottage cheese', 'yogurt', 'yoghurt', 'greek yogurt', 'kefir', 'latte', 'cappuccino', 'almond milk', 'soy milk', 'oat milk', 'tofu', 'sardine', 'salmon', 'kale', 'collard greens', 'bok choy', 'broccoli', 'almond', 'chia', 'sesame', 'tahini', 'edamame', 'fig', 'quesadilla', 'pizza', 'mac'],
  'Magnesium-rich': ['nut', 'mixed nut', 'almond', 'almond butter', 'cashew', 'peanut', 'peanut butter', 'brazil nut', 'pumpkin seed', 'pepita', 'sunflower seed', 'chia', 'flax', 'flaxseed', 'hemp seed', 'dark chocolate', 'spinach', 'swiss chard', 'avocado', 'banana', 'black bean', 'bean', 'edamame', 'tofu', 'quinoa', 'brown rice', 'oatmeal', 'oat', 'whole wheat', 'whole grain', 'salmon'],
  'Whole grains': ['oat', 'oatmeal', 'porridge', 'steel cut oat', 'brown rice', 'wild rice', 'quinoa', 'barley', 'farro', 'bulgur', 'buckwheat', 'whole wheat', 'whole grain', 'multigrain', 'rye', 'bran', 'shredded wheat', 'popcorn'],
  'Refined grains': ['bread', 'white bread', 'toast', 'french toast', 'bagel', 'bun', 'croissant', 'biscuit', 'pastry', 'muffin', 'english muffin', 'pancake', 'waffle', 'crepe', 'tortilla', 'wrap', 'pita', 'naan', 'flatbread', 'pasta', 'spaghetti', 'macaroni', 'mac', 'lasagna', 'noodle', 'ramen', 'udon', 'rice', 'white rice', 'fried rice', 'sushi', 'dumpling', 'cracker', 'pretzel', 'pizza', 'donut', 'doughnut', 'cake', 'cookie', 'sandwich', 'burrito', 'quesadilla', 'cornbread'],
  'Ginger and herbal teas': ['ginger', 'ginger tea', 'herbal tea', 'chamomile', 'peppermint tea', 'mint tea', 'rooibos', 'hibiscus', 'raspberry leaf tea', 'turmeric', 'golden milk', 'lemon ginger'],
  'Omega-3 foods': ['salmon', 'sardine', 'mackerel', 'herring', 'trout', 'anchovy', 'tuna', 'oyster', 'walnut', 'flax', 'flaxseed', 'chia', 'hemp seed', 'fish oil', 'omega-3'],
  'Red meat': ['beef', 'steak', 'burger', 'hamburger', 'cheeseburger', 'meatball', 'meatloaf', 'brisket', 'rib', 'prime rib', 'lamb', 'veal', 'venison', 'pork', 'ham', 'bacon', 'sausage', 'pepperoni', 'salami', 'pastrami', 'hot dog', 'corn dog', 'jerky'],
  'Fast food': ['fast food', 'takeout', 'take out', 'drive thru', 'drive-thru', 'mcdonald\'s', 'mcdonalds', 'burger king', 'wendy\'s', 'wendys', 'taco bell', 'kfc', 'chick-fil-a', 'popeyes', 'five guys', 'in-n-out', 'jack in the box', 'sonic', 'arby\'s', 'dairy queen', 'panda express', 'domino\'s', 'dominos', 'pizza hut', 'little caesars', 'papa john\'s', 'burger', 'cheeseburger', 'hot dog', 'corn dog', 'nugget', 'chicken tender', 'fried chicken', 'french fries', 'fries', 'onion ring', 'pizza']
};

/* Phrases that contain a group's word but don't belong in that group ("peanut butter" isn't Dairy).
   Keyed by group name; works for visible and hidden groups. */
export const FOOD_GROUP_EXCEPTIONS = {
  'Sweets': ['rice cake', 'crab cake', 'fish cake', 'pot pie', 'shepherd\'s pie', 'sugar free', 'sugar-free', 'sugar snap pea', 'honey mustard'],
  'Dairy': ['peanut butter', 'almond butter', 'nut butter', 'apple butter', 'cocoa butter', 'almond milk', 'oat milk', 'soy milk', 'coconut milk', 'rice milk', 'cashew milk', 'coconut cream', 'cream soda', 'cream of wheat', 'dairy free', 'dairy-free', 'vegan cheese'],
  'Protein': ['jelly bean', 'coffee bean', 'vanilla bean', 'green bean', 'veggie burger'],
  'Grains': ['rice milk', 'cauliflower rice'],
  'Vegetables': ['corn dog', 'candy corn', 'corn chip', 'potato chip', 'pumpkin pie', 'pumpkin spice', 'carrot cake', 'pumpkin seed'],
  'Fruit': ['orange chicken', 'grape soda', 'orange soda', 'cherry coke'],
  'Caffeine': ['herbal tea', 'chamomile tea', 'peppermint tea', 'mint tea', 'ginger tea', 'rooibos', 'decaf', 'caffeine free', 'caffeine-free'],
  'Sugary drinks': ['diet coke', 'coke zero', 'diet soda', 'diet pepsi', 'zero sugar', 'sugar free', 'sugar-free'],
  'Alcohol': ['root beer', 'ginger beer', 'non-alcoholic', 'nonalcoholic'],
  'Water': ['hard seltzer'],
  'Iron-rich': ['jelly bean', 'coffee bean', 'vanilla bean', 'green bean', 'veggie burger', 'turkey burger', 'chicken burger'],
  'Refined grains': ['brown rice', 'wild rice', 'cauliflower rice', 'whole wheat bread', 'whole wheat toast', 'whole wheat pasta', 'whole wheat tortilla', 'whole wheat wrap', 'whole grain bread', 'whole grain pasta', 'multigrain bread', 'rye bread', 'rice milk', 'rice cake'],
  'Ginger and herbal teas': ['ginger ale', 'ginger snap', 'gingerbread'],
  'Red meat': ['turkey burger', 'chicken burger', 'veggie burger', 'beyond burger', 'impossible burger', 'turkey bacon', 'turkey sausage', 'chicken sausage', 'turkey jerky', 'turkey ham'],
  'Fast food': ['veggie burger']
};

/** "berry" -> matches berry/berries, "egg" -> egg/eggs, "peach" -> peach/peaches, as whole words only. */
function wordPattern(w) {
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stem = /[^aeiou]y$/.test(w) ? esc.slice(0, -1) + '(?:y|ies)' : esc + '(?:s|es)?';
  return '(?<![a-zà-ÿ])' + stem + '(?![a-zà-ÿ])';
}
const compile = (words) => Object.keys(words).map((g) => [g, new RegExp(words[g].map(wordPattern).join('|'))]);
const FOOD_MAP = compile(FOOD_GROUP_WORDS), INSIGHT_MAP = compile(INSIGHT_GROUP_WORDS);
const EXCEPTION_MAP = {};
Object.keys(FOOD_GROUP_EXCEPTIONS).forEach((g) => { EXCEPTION_MAP[g] = new RegExp(FOOD_GROUP_EXCEPTIONS[g].map(wordPattern).join('|'), 'g'); });

function matchGroups(map, name) {
  const n = String(name || '').toLowerCase();
  return map.filter((m) => m[1].test(EXCEPTION_MAP[m[0]] ? n.replace(EXCEPTION_MAP[m[0]], ' ') : n)).map((m) => m[0]);
}

/** The visible food groups one food belongs to. */
export function groupsOfFood(name) { return matchGroups(FOOD_MAP, name); }

/** The hidden groups (iron-rich, red meat...) one food belongs to. */
export function insightGroupsOfFood(name) { return matchGroups(INSIGHT_MAP, name); }

/** Every hidden group, in order. */
export const INSIGHT_GROUPS = INSIGHT_MAP.map((m) => m[0]);
const LEAD = /^(and|also|then|plus|i|i've|i had|i ate|i drank|i got|i made|had|ate|drank|some|a few|a couple of|a couple|a lot of|lots of|a bunch of|a decent amount of|a little|a bit of|a|an|the|my|for breakfast|for lunch|for dinner|for a snack|\d+)\s+/;
const TRAIL = /\s+(for breakfast|for lunch|for dinner|for a snack|today|yesterday|too|as well|at night|in the morning)$/;

/** Every food group, in display order. */
export const FOOD_GROUPS = FOOD_MAP.map((m) => m[0]);

function readFoodItemsAI(text) {
  const parts = (text || '').toLowerCase().replace(/[.;!?\n]/g, ',').split(/,|\band\b|\bwith\b|\bplus\b|&|\bthen\b/), out = [], seen = {};
  parts.forEach((raw) => {
    let x = raw.trim(), prev;
    do { prev = x; x = x.replace(LEAD, '').replace(TRAIL, '').trim(); } while (x !== prev);
    if (x.length < 2 || /^(i|it|that|stuff|food|things)$/.test(x)) return;
    const name = x.charAt(0).toUpperCase() + x.slice(1);
    if (seen[name]) return;
    seen[name] = 1;
    out.push({ name, cats: groupsOfFood(x) });
  });
  return out;
}

/** @param {object} [overrides] { 'lowercase food name': [groups] } set by the user when AI sorted a food wrong. */
export function readFoodItems(text, overrides) {
  const items = readFoodItemsAI(text);
  if (overrides) items.forEach((x) => { const o = overrides[x.name.toLowerCase()]; if (o) { x.cats = o.slice(); x.user = true; } });
  return items;
}

/** All food groups across a list of foods, without repeats. */
export function foodGroupsOf(items) {
  const c = [];
  items.forEach((i) => { i.cats.forEach((g) => { if (c.indexOf(g) < 0) c.push(g); }); });
  return c;
}
