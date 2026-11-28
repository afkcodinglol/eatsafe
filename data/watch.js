/* ===========================================================
   O Canada — Ingredient watch
   -----------------------------------------------------------
   Ingredients that often come from the United States, even in
   food made in Canada. Each one shows on its own card on the
   Ingredient watch page, and in the details of products it's
   likely to be in.

   names:   what it's called on the ingredient list
   iowa:    true = Iowa is one of the biggest US sources
   watchIn: which products to flag. Use a category id ("snacks")
            or a category and group ("snacks/Cookies & crackers").
   =========================================================== */

window.WATCH_ALERT = {
  title: "The Iowa lead azide detonation",
  date: "November 2026",
  happened: "The US Army blew up about 5 tons of old, unstable lead azide explosive at the Iowa Army Ammunition Plant near Middletown, in southeast Iowa. About 350 farms were downwind of the blast.",
  known: [
    "Right after the blast, the US EPA said its air tests found no toxic airborne lead over nearby farms and homes.",
    "Soil and water samples are still being tested. No contamination of crops or food has been confirmed so far.",
    "The corn and soybean harvest was already finished, so this year's crop wasn't in the field.",
    "Soil scientists say it's unlikely crops would take up lead from soil, but final results could take months.",
    "The USDA asked farmers to test livestock for lead before slaughter, and is testing more meat, poultry and egg products from the area."
  ],
  why: "Iowa is the biggest US producer of corn, pork and eggs, and a top soybean state. All four end up as ingredients in food sold in Canada. The cards below marked 🌽 Iowa crop are the ones to watch most.",
  sources: [
    ["PBS NewsHour", "https://www.pbs.org/newshour/nation/live-updates-army-expected-to-detonate-stockpile-of-lead-azide-in-iowa"],
    ["AgDaily", "https://www.agdaily.com/news/350-farms-face-potential-lead-exposure-iowa-army-blast/"],
    ["Bulletin of the Atomic Scientists", "https://thebulletin.org/2026/11/what-are-the-health-risks-of-the-army-lead-plume-over-iowa-farm-country/"],
    ["Newsweek", "https://www.newsweek.com/iowa-lead-detonation-america-food-supply-12767064"]
  ]
};

window.WATCH = [
  { id: "corn", emoji: "🌽", name: "Corn sweeteners and corn starch", iowa: true,
    names: ["Glucose-fructose", "Corn syrup", "Dextrose", "Maltodextrin", "Corn starch", "Modified corn starch", "Corn oil", "Corn meal"],
    why: "The US grows about a third of the world's corn, and Iowa grows more than any other state. Canada grows lots of corn in Ontario and Quebec, but also imports US corn. Most corn sweeteners and starches in Canada are made by American-owned companies.",
    instead: "Look for \"Product of Canada\", or sweeteners like Canadian beet sugar, maple syrup or honey. Fewer processed snacks means less hidden corn.",
    watchIn: ["drinks/Pop & sparkling", "snacks", "pantry/Condiments", "pantry/Breakfast", "bakery/Sweet baked goods", "frozen/Ice cream & desserts", "frozen/Meals & pizza"] },

  { id: "soy", emoji: "🌱", name: "Soybean oil, soy lecithin and soy protein", iowa: true,
    names: ["Soybean oil", "Vegetable oil", "Soy lecithin", "Soy protein isolate", "Hydrolyzed soy protein", "Textured soy protein"],
    why: "Iowa and Illinois grow more soybeans than anywhere else in the US. Canada grows soybeans too (mostly Ontario and Manitoba), but soy ingredients in packaged food are often imported. \"Vegetable oil\" on a label is often soybean oil.",
    instead: "Canola oil is a Canadian crop, so look for products made with it. Choose chocolate and baked goods that list sunflower lecithin or no lecithin.",
    watchIn: ["snacks", "bakery", "pantry/Condiments", "frozen/Meals & pizza", "deli"] },

  { id: "pork", emoji: "🐖", name: "Pork", iowa: true,
    names: ["Pork", "Bacon", "Ham", "Mechanically separated pork", "Pork fat", "Gelatin"],
    why: "Iowa raises about a third of all US pigs. Canada exports much more pork than it imports, but some bacon, ham, sausages and deli meats are made from imported pork.",
    instead: "Fresh pork in Canadian stores is usually Canadian. For processed pork, look for \"Product of Canada\", not just \"Made in Canada\" or \"Prepared in Canada\". Or buy from a local farm butcher (see the Local tab).",
    watchIn: ["deli", "meat/Sausages & hot dogs", "meat/Beef & pork", "frozen/Meals & pizza"] },

  { id: "eggs", emoji: "🥚", name: "Egg ingredients", iowa: true,
    names: ["Liquid whole egg", "Dried egg", "Egg yolk", "Egg white", "Egg powder"],
    why: "Iowa is the top egg-laying state in the US. Fresh eggs in Canadian stores are Canadian (egg farming is supply-managed here). But liquid, frozen and dried egg used in packaged foods can be imported.",
    instead: "Fresh shell eggs are a safe Canadian buy. For baked goods, mayonnaise and pasta, look for \"Product of Canada\", or bake at home with Canadian eggs.",
    watchIn: ["bakery", "snacks/Cookies & crackers", "pantry/Condiments", "frozen/Ice cream & desserts", "frozen/Meals & pizza", "pantry/Pasta & grains"] },

  { id: "beef", emoji: "🐄", name: "Beef", iowa: false,
    names: ["Beef", "Beef fat", "Beef broth", "Beef extract"],
    why: "Canada imports a fair amount of US beef, much of it used in ground beef, burgers and processed foods. The biggest beef packers in Canada are owned by Cargill (American) and JBS (Brazilian).",
    instead: "Look for \"Product of Canada\" on fresh beef and burgers, or buy from a local farm (see the Local tab).",
    watchIn: ["meat/Beef & pork", "frozen/Meals & pizza", "deli"] },

  { id: "milk-ingredients", emoji: "🥛", name: "Milk protein concentrate and whey", iowa: false,
    names: ["Milk protein concentrate", "Modified milk ingredients", "Whey", "Whey protein", "Milk solids"],
    why: "Dried milk ingredients from the US (mostly Wisconsin and California) are used in some cheese, yogurt, ice cream, protein bars and baked goods. \"Modified milk ingredients\" can be imported.",
    instead: "The blue cow logo (Dairy Farmers of Canada) means 100% Canadian milk.",
    watchIn: ["dairy/Cheese", "dairy/Yogurt & cottage cheese", "frozen/Ice cream & desserts", "snacks/Chocolate & candy"] },

  { id: "peanuts", emoji: "🥜", name: "Peanuts", iowa: false,
    names: ["Peanuts", "Peanut butter", "Peanut oil", "Peanut flour"],
    why: "Canada grows almost no peanuts. Most peanuts here come from the US (Georgia and the southern states), with some from Argentina and China.",
    instead: "Try sunflower seed butter or pumpkin seed butter, which can be made from Canadian seeds. If you buy peanut butter, choose one that names a non-US source.",
    watchIn: ["pantry/Condiments", "snacks/Chocolate & candy", "snacks/Cookies & crackers"] },

  { id: "almonds", emoji: "🌰", name: "Almonds", iowa: false,
    names: ["Almonds", "Almond flour", "Almond butter", "Almond milk", "Almond paste"],
    why: "California grows about 80% of the world's almonds.",
    instead: "Hazelnuts are grown in BC and Ontario. Sunflower and pumpkin seeds are good Canadian swaps in baking and snacks. Oat milk can be made from Canadian oats.",
    watchIn: ["snacks/Chocolate & candy", "bakery/Sweet baked goods", "pantry/Breakfast"] },

  { id: "tomato-paste", emoji: "🍅", name: "Tomato paste", iowa: false,
    names: ["Tomato paste", "Tomato concentrate", "Tomato purée"],
    why: "Most processing tomatoes in North America are grown in California, and many sauces, ketchups and frozen pizzas use imported tomato paste.",
    instead: "Leamington, near Windsor, still grows and processes tomatoes. Look for \"made with Ontario tomatoes\" or \"Product of Canada\" on ketchup and canned tomatoes.",
    watchIn: ["pantry/Condiments", "frozen/Meals & pizza"] },

  { id: "citrus", emoji: "🍊", name: "Orange, grapefruit and lemon", iowa: false,
    names: ["Orange juice", "Orange juice concentrate", "Grapefruit juice", "Lemon juice"],
    why: "Canada can't grow citrus. Much of it comes from Florida and California, and the rest from Brazil, Mexico, Spain and South Africa.",
    instead: "Drink Canadian apple, cranberry or blueberry juice. For fresh citrus, the label or sign has to show the country, so pick a non-US one.",
    watchIn: ["drinks/Juice"] },

  { id: "winter-produce", emoji: "🥬", name: "Winter salad greens and vegetables", iowa: false,
    names: ["Lettuce", "Spring mix", "Spinach", "Broccoli", "Cauliflower", "Celery"],
    why: "From November to April, most leafy greens and many vegetables in Canadian stores come from California and Arizona.",
    instead: "Choose Canadian greenhouse lettuce, tomatoes, cucumbers and peppers (lots of them come from Leamington and Kingsville), and storage crops like carrots, cabbage, potatoes and squash.",
    watchIn: ["produce/Vegetables", "produce/Greenhouse"] },

  { id: "rice", emoji: "🍚", name: "Rice", iowa: false,
    names: ["Rice", "Rice flour", "Rice starch", "Brown rice syrup"],
    why: "Canada grows no rice except wild rice. A lot of the rice sold here comes from the US (Arkansas and California), with the rest mostly from Asia.",
    instead: "Choose rice from Thailand, India, Italy or elsewhere (the bag shows the country). Canadian wild rice, barley and lentils are good swaps.",
    watchIn: ["pantry/Pasta & grains", "snacks/Chips & salty"] },

  { id: "dried-fruit", emoji: "🍇", name: "Raisins and dried fruit", iowa: false,
    names: ["Raisins", "Prunes", "Dried apricots", "Dates", "Dried cranberries"],
    why: "Most raisins and prunes come from California. Dried cranberries can be American or Canadian.",
    instead: "Canadian dried blueberries, cranberries (BC and Quebec grow lots) and apple chips.",
    watchIn: ["pantry/Breakfast", "bakery/Sweet baked goods", "snacks/Cookies & crackers"] }
];
