// Finer sub-categories inside the bigger aisle groups.
// For each group: a list of [label, pattern]. A product goes in the first sub-category whose
// pattern matches its id, name or brand. The last entry catches everything else.
window.SUBTYPES = {
  "Vegetables": [
    ["Mushrooms", /mushroom|shiitake/],
    ["Potatoes & root veg", /potato|carrot|beet|rutabaga|parsnip|turnip|radish|sunchoke|celeriac|kohlrabi/],
    ["Onions & garlic", /onion|garlic|leek|shallot/],
    ["Greens & cabbage", /cabbage|kale|spinach|chard|bok choy|rapini|dandelion|greens|brussels/],
    ["Squash & pumpkins", /squash|pumpkin|zucchini|gourd/],
    ["Tomatoes, peppers & cucumbers", /tomato|pepper|cucumber|cuke|eggplant/],
    ["Corn, beans & peas", /corn|bean|\bpeas?\b/],
    ["More vegetables", /./]
  ],
  "Imported fruit": [
    ["Bananas & tropical", /banana|pineapple|mango|papaya|coconut|lychee|rambutan|passion|dragon|guava|jackfruit|durian|persimmon/],
    ["Citrus", /orange|mandarin|lemon|lime|grapefruit|pomelo|kumquat|ugli/],
    ["Apples, pears & stone fruit", /apple|pear|cherr|peach|plum|apricot|nectarine/],
    ["Grapes, berries & melons", /grape|berr|melon|kiwi|pomegranate/],
    ["Avocados, dates & more", /./]
  ],
  "Imported vegetables": [
    ["Salad & greens", /lettuce|romaine|salad|spring mix|celery|broccoli/],
    ["Potatoes, onions & roots", /potato|onion|carrot|garlic|ginger|cassava|yam|taro|plantain|yuca/],
    ["Tomatoes & peppers", /tomato|pepper|tomatillo/],
    ["More vegetables", /./]
  ],
  "Bread": [
    ["Tortillas, pita & flatbread", /tortilla|pita|naan|flatbread|wrap|bannock|manakeesh|injera/],
    ["Rye & European", /rye|pumpernickel|german|european|dimpflmeier|rudolph/],
    ["Artisan & sourdough", /sourdough|artisan|baguette|ace bakery|stonemill|st-m.thode|challah|italian|villaggio|ditaliano/],
    ["Sliced bread & more", /./]
  ],
  "Sweet baked goods": [
    ["Snack cakes", /snack cake|twinkie|tastykake|little debbie|vachon|jos louis|two-bite|brownie|cupcake/],
    ["Pies & tarts", /\bpies?\b|tart/],
    ["Pastries & doughnuts", /croissant|pastr|danish|dough|pączki|babka|panettone|stollen|italian|polish/],
    ["Cookies, squares & muffins", /./]
  ],
  "Sliced meats": [
    ["Deli meats & smoked fish", /deli meat|smoked|bologna|donair|prosciutto|salami|chorizo|pâté|cretons|lunchables|natural selections|rotisserie|salmon|lox/],
    ["Hummus, dips & salads", /hummus|dip|salad|labneh|coleslaw/],
    ["Cheese & olives", /cheese|halloumi|olive|antipasto/],
    ["Fresh pasta, sushi & more", /./]
  ],
  "Fish & seafood": [
    ["Canned fish", /canned|sardine|kipper/],
    ["Shellfish", /lobster|mussel|prawn|shrimp|crab|oyster|scallop|clam|squid|calamari|octopus|crawfish|geoduck|urchin/],
    ["Salmon & trout", /salmon|trout|char\b/],
    ["Lake fish", /perch|pickerel|whitefish|smelt|catfish|sturgeon/],
    ["Ocean fish", /./]
  ],
  "Baking": [
    ["Sugar & sweeteners", /sugar|molasses|syrup|splenda|sweetener/],
    ["Flour & mixes", /flour|mix|bisquick|atta|masa|starch/],
    ["Chocolate & sweet stuff", /chocolate|chip|cocoa|marshmallow|jelly|pudding|cool whip|frosting/],
    ["Baking powder, yeast & more", /./]
  ],
  "Pasta & grains": [
    ["Pasta & noodles", /pasta|noodle|mac & cheese|kraft dinner|ramen|chef boyardee|catelli|italpasta|barilla|molisana|chickapea/],
    ["Rice", /rice/],
    ["Lentils, beans & peas", /lentil|bean|\bpeas?\b|chickpea|\bdal\b/],
    ["Grains & more", /./]
  ],
  "Breakfast": [
    ["Cereal & granola", /cereal|granola|weetabix|pop-tarts|crunch/],
    ["Oats & hot cereal", /oat|cream of wheat/],
    ["Syrup, drinks & more", /./]
  ],
  "Condiments": [
    ["Jam & spreads", /\bjam\b|jelly|spread|peanut butter|nut & seed|nutella|wowbutter|soy butter|biscoff|applesauce/],
    ["Asian & world foods", /soy sauce|asian|hoisin|curry|miso|gochujang|korean|filipino|caribbean|jerk|mango|indian|mexican|salsa|taco|goya|latin|middle eastern|cedar|clic|british|eastern.european|balkan|grace|coconut milk|maggi|ortega|krinos|borges/],
    ["Ketchup & mustard", /ketchup|mustard|dijon|kozlik/],
    ["Pasta sauce & tomatoes", /pasta sauce|tomato|\bra?g[uú]\b|prego|\brao|stefano|aylmer|hunt|pastene|aurora/],
    ["Hot sauce, BBQ & steak sauce", /hot sauce|sriracha|bbq|tabasco|frank|hp sauce|worcestershire/],
    ["Soups, broth & gravy", /soup|broth|bouillon|knorr|gravy|st-hubert/],
    ["Dressings, mayo, oils & margarine", /dressing|mayo|vinaigrette|vinegar|orph|\boil\b|becel|margarine/],
    ["Pickles & canned goods", /pickle|relish|canned|beans|antipasto|fruit cup|pineapple|lemon/],
    ["Salt, spices & more", /./]
  ],
  "Spices & seasonings": [
    ["Salt & pepper", /salt|pepper/],
    ["Blends & world spices", /blend|masala|curry|za'atar|middle eastern|indian|dip mix|sadaf|epicure/],
    ["Herbs & seeds", /herb|seed|oregano|mushroom/],
    ["Single spices", /./]
  ],
  "Seeds, nuts & oils": [
    ["Oils & shortening", /\boil\b|crisco|shortening|\bpam\b|spray/],
    ["Nuts & peanuts", /\bnuts?\b|almond|pecan|pistachio|cashew|hazelnut|chestnut|macadamia|peanut/],
    ["Seeds", /seed|flax|hemp|chia|sesame|pepita/],
    ["Dried fruit", /raisin|prune|dried|cranberr|mango/],
    ["Superfoods & more", /./]
  ],
  "Chips & salty": [
    ["Nuts, seeds & jerky", /\bnuts?\b|peanut|jerky|seeds|coconut cluster/],
    ["Popcorn & pretzels", /popcorn|pretzel|orville|skinnypop/],
    ["World snacks", /indian|asian|seaweed|plantain|takis|kurkure/],
    ["Chips & cheese puffs", /./]
  ],
  "Chocolate & candy": [
    ["Gum, mints & drops", /\bgum\b|cough|halls|ricola|herb drops/],
    ["Granola & energy bars", /fruit & nut bar|energy bite|larabar|rxbar|fibre 1/],
    ["Boxed chocolates", /chocolates|pot of gold|turtles|ferrero|merci|toffifee|lindt|ghirardelli/],
    ["Chocolate bars", /^mars|snickers|twix/],
    ["Candy & gummies", /gumm|candy|candies|maynards|swedish|haribo|skittles|starburst|twizzler|nibs|rockets|nerds|jelly belly|tootsie|werther|taffy|turkish|halva/],
    ["Chocolate bars", /./]
  ],
  "Cookies & crackers": [
    ["Cookies", /cookie|oreo|bear paws|viva puffs|wafer|fudgee|arrowroot|biscuit|stroopwafel|digestive|peek freans/],
    ["Crackers", /cracker|breton|ritz|triscuit|goldfish|cheez-it|crispbread|melba|vinta|crisps/],
    ["Bars, puddings & fruit snacks", /./]
  ],
  "Coffee & tea": [
    ["Tea", /\btea\b|matcha|yerba|tetley|twinings|salada|tazo|pukka|murchie|king cole/],
    ["Coffee", /coffee|espresso|k-cup|nescaf|nespresso|cold brew|roaster|starbucks|nabob|kicking horse|balzac|jj bean|decaf/],
    ["Creamers, hot chocolate & more", /./]
  ],
  "Pop & sparkling": [
    ["Kombucha & prebiotic soda", /kombucha|olipop|poppi|prebiotic/],
    ["Water & sparkling water", /water|eska|naya|perrier|evian|fiji|montellier|lacroix|ice river/],
    ["Energy & sports drinks", /^gatorade|energy|red bull|monster|guru|celsius/],
    ["Pop", /./]
  ],
  "Juice": [
    ["Apple juice & cider", /apple|cider|allen|sun-rype|rougemont/],
    ["Caesar & vegetable juice", /clamato|caesar|v8/],
    ["Orange & fruit juice", /orange|fruit|oasis|tropicana|minute maid|grape|cranberr|sunnyd|capri/],
    ["More drinks", /./]
  ],
  "Cheese": [
    ["Cheddar & curds", /cheddar|cheese strings|curds|black diamond|armstrong|balderson|perron|cracker barrel|bothwell/],
    ["Spreads, slices & snack cheese", /singles|whiz|philadelphia|cream cheese|velveeta|laughing cow|babybel/],
    ["Soft, Italian & specialty", /./]
  ],
  "Meals & pizza": [
    ["Meals & more", /helper/],
    ["Pizza & pizza snacks", /pizza|pops|pockets/],
    ["Perogies & dumplings", /perog|dumpling|egg roll/],
    ["Chicken, burgers & meatballs", /chicken|wing|nugget|burger|meatball|corn dog|halal/],
    ["Meals & more", /./]
  ],
  "Spirits": [
    ["Whisky & bourbon", /whisk|bourbon|wiser|crown royal|canadian club|rye/],
    ["Coolers & seltzers", /seltzer|claw|lemonade|smirnoff-ice|soda/],
    ["Vodka, gin & rum", /vodka|\bgin\b|\brum\b|tequila|sake|soju/],
    ["Liqueurs, brandy & more", /./]
  ],
  "Beer": [
    ["Windsor-Essex breweries", /walkerville|banded goose|windsor|craft-beer|local breweries/],
    ["Independent Canadian brewers", /muskoka|collective arts|beau|side launch|steam whistle|big rock|partake|moosehead|cider/],
    ["Big brewers & imports", /./]
  ],
  "Burgers & chicken": [
    ["Burgers", /burger|a&w|harvey|mcdonald|wendy|five guys|dairy queen|carl|arby/],
    ["Chicken & wings", /chicken|wing|kfc|popeyes|nando|jollibee|church/],
    ["Fries & poutine", /./]
  ],
  "Milk & cream": [
    ["Milk", /milk/],
    ["Cream & whipped toppings", /./]
  ]
};
