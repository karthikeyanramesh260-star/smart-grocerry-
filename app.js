/**
 * FreshMart Grocery Store Front-End Logic
 * Implements client-side routing, state management, and dual-mode database operations:
 * - REST API Mode (if connected to Node.js backend)
 * - LocalStorage DB Mode (if running statically, e.g., on GitHub Pages)
 */

// --- GLOBAL STATE ---
const state = {
  theme: 'light',
  user: null, // Logged in user object
  cart: [], // Cart items with product details
  wishlist: [], // Array of product_ids
  categories: [],
  products: [],
  currentCategory: 'all',
  currentSort: 'default',
  searchQuery: '',
  activeView: 'catalog', // catalog, checkout, tracking, admin
  trackedOrderId: null,
  activeAdminTab: 'analytics',
  couponCode: null,
  deliveryFee: 5.0,
  // Review rating state for new review submission
  newReviewRating: 5
};

// Available coupons
const COUPONS = {
  'FRESH20': 0.20,     // 20% off
  'WELCOME10': 0.10,   // 10% off
  'FREESHIP': 'shipping' // Free shipping (delivery fee = 0)
};

// --- DUAL DB MODE DETECTION & WRAPPER ---
let USE_LOCAL_DB = false;
const API_BASE_URL = ''; // Relative path

// Initialize application
async function initApp() {
  // Load Theme
  const savedTheme = localStorage.getItem('freshmart-theme') || 'light';
  setTheme(savedTheme);

  // Load Wishlist
  state.wishlist = JSON.parse(localStorage.getItem('freshmart-wishlist')) || [];

  // Check if API is running, otherwise fall back to LocalStorage DB
  await checkBackendConnection();
  
  // Initialize Database state
  if (USE_LOCAL_DB) {
    initLocalDB();
    document.getElementById('db-indicator').className = 'db-indicator indicator-local';
    document.getElementById('db-indicator-text').innerText = 'Using Offline Browser Database (LocalStorage)';
  } else {
    document.getElementById('db-indicator').className = 'db-indicator indicator-server';
    document.getElementById('db-indicator-text').innerText = 'Connected to FreshMart Server Database';
  }

  // Load Categories and Products
  await fetchCatalogData();

  // Load logged in user
  const savedUser = localStorage.getItem('freshmart-user');
  const explicitLogout = localStorage.getItem('freshmart-explicit-logout') === 'true';
  
  if (!savedUser && !explicitLogout) {
    try {
      const user = await api.login('customer@freshmart.com', 'customer123');
      state.user = user;
      localStorage.setItem('freshmart-user', JSON.stringify(user));
    } catch (err) {
      console.warn('Auto-login default customer failed:', err);
    }
  } else if (savedUser) {
    state.user = JSON.parse(savedUser);
  }

  if (state.user) {
    updateUserUI();
    // Load customer cart
    await fetchCartData();
  }

  // Bind Event Listeners
  bindEvents();

  // Initial render
  renderCategorySidebar();
  renderProductGrid();
  updateHeaderBadges();
}

// Check if server is running
async function checkBackendConnection() {
  if (window.location.hostname.endsWith('github.io') || window.location.protocol === 'file:') {
    USE_LOCAL_DB = true;
    return;
  }
  try {
    const response = await fetch('/api/categories');
    if (!response.ok) throw new Error();
    USE_LOCAL_DB = false;
  } catch (err) {
    console.warn('Backend server not responding. Falling back to local browser database simulation.');
    USE_LOCAL_DB = true;
  }
}

// --- LOCAL DB FALLBACK SYSTEM (for static hosting like GitHub Pages) ---
// Mimics backend database.js data structures and seeding
const LOCAL_DB_DEFAULT_PRODUCTS = [
  { product_id: 101, product_name: 'Fresh Red Apples', category_id: 1, brand: 'Fresh Orchard', description: 'Crisp, sweet, and juicy red apples sourced from local farms. Rich in vitamins and fiber.', price: 2.99, stock_quantity: 100, weight: '1 kg', image_url: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&q=80', expiry_date: '2026-07-15', rating: 4.8, reviews: [{user:'Mark T.', comment:'Super fresh and sweet!', rating: 5}, {user:'Amy L.', comment:'Good quality, kids loved them.', rating: 4.5}] },
  { product_id: 102, product_name: 'Organic Bananas', category_id: 1, brand: 'Chiquita', description: 'Sweet and perfectly ripe organic bananas. Ideal for healthy snacking, smoothies, or baking.', price: 1.49, stock_quantity: 120, weight: '1 kg', image_url: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&q=80', expiry_date: '2026-06-25', rating: 4.5, reviews: [] },
  { product_id: 103, product_name: 'Roma Tomatoes', category_id: 1, brand: 'Garden Harvest', description: 'Bright red, plump Roma tomatoes, perfect for salads, sauces, and cooking.', price: 1.99, stock_quantity: 80, weight: '500 g', image_url: 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=400&q=80', expiry_date: '2026-06-30', rating: 4.3, reviews: [] },
  { product_id: 104, product_name: 'Russet Potatoes', category_id: 1, brand: 'Earth Farms', description: 'High-quality Russet potatoes, excellent for baking, mashing, or making crispy fries.', price: 3.49, stock_quantity: 150, weight: '2 kg', image_url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&q=80', expiry_date: '2026-08-30', rating: 4.6, reviews: [] },
  { product_id: 105, product_name: 'Yellow Onions', category_id: 1, brand: 'Earth Farms', description: 'Fresh yellow onions with a sweet yet tangy flavor. Essential for base gravies and sautés.', price: 1.29, stock_quantity: 200, weight: '1 kg', image_url: 'https://images.unsplash.com/photo-1508747703725-719777637510?w=400&q=80', expiry_date: '2026-09-15', rating: 4.4, reviews: [] },
  { product_id: 106, product_name: 'Sweet Orange Carrots', category_id: 1, brand: 'Fresh Orchard', description: 'Sweet, crisp, and nutrient-rich carrots. Great for salads, cooking, or healthy snacks.', price: 0.99, stock_quantity: 90, weight: '500 g', image_url: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400&q=80', expiry_date: '2026-07-10', rating: 4.7, reviews: [] },
  { product_id: 201, product_name: 'Whole Milk Gallon', category_id: 2, brand: 'Clover Valley', description: 'Grade A pasteurized whole milk. Fresh, creamy, and loaded with calcium and Vitamin D.', price: 3.29, stock_quantity: 60, weight: '1 Gallon', image_url: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=400&q=80', expiry_date: '2026-06-28', rating: 4.9, reviews: [] },
  { product_id: 202, product_name: 'Cheddar Cheese Block', category_id: 2, brand: 'Kraft', description: 'Classic, rich, and sharp yellow cheddar cheese block. Perfect for slicing, grating, and melting.', price: 4.49, stock_quantity: 40, weight: '250 g', image_url: 'https://images.unsplash.com/photo-1618164436241-4473940d1f5c?w=400&q=80', expiry_date: '2026-10-15', rating: 4.7, reviews: [] },
  { product_id: 203, product_name: 'Salted Creamery Butter', category_id: 2, brand: 'Land O\'Lakes', description: 'Made with high-quality sweet cream. Adds rich flavor to baking, cooking, or spreading.', price: 3.99, stock_quantity: 50, weight: '400 g', image_url: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=400&q=80', expiry_date: '2026-09-01', rating: 4.8, reviews: [] },
  { product_id: 204, product_name: 'Greek Yogurt Plain', category_id: 2, brand: 'Chobani', description: 'Thick, creamy, and protein-packed plain Greek yogurt. No artificial ingredients.', price: 2.79, stock_quantity: 75, weight: '450 g', image_url: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&q=80', expiry_date: '2026-07-05', rating: 4.6, reviews: [] },
  { product_id: 205, product_name: 'Fresh Paneer Block', category_id: 2, brand: 'Amul', description: 'Soft and premium quality cottage cheese block. Ideal for Indian curries and grilling.', price: 2.49, stock_quantity: 35, weight: '200 g', image_url: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&q=80', expiry_date: '2026-06-25', rating: 4.5, reviews: [] },
  { product_id: 301, product_name: 'Sliced White Bread', category_id: 3, brand: 'Wonder Bread', description: 'Classic soft and fluffy white sandwich bread. Baked fresh daily.', price: 1.89, stock_quantity: 45, weight: '500 g', image_url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&q=80', expiry_date: '2026-06-22', rating: 4.2, reviews: [] },
  { product_id: 302, product_name: 'Brioche Burger Buns', category_id: 3, brand: 'Bakery Fresh', description: 'Buttery, golden, and sweet brioche buns. Ideal for burgers or sandwiches.', price: 2.49, stock_quantity: 30, weight: '4-pack', image_url: 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=400&q=80', expiry_date: '2026-06-21', rating: 4.5, reviews: [] },
  { product_id: 303, product_name: 'Chocolate Lava Cake', category_id: 3, brand: 'Sweet Treats', description: 'Decadent chocolate cake with a warm, rich liquid chocolate center.', price: 5.99, stock_quantity: 15, weight: '300 g', image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80', expiry_date: '2026-06-20', rating: 4.9, reviews: [] },
  { product_id: 304, product_name: 'Chocolate Chip Cookies', category_id: 3, brand: 'Chips Ahoy', description: 'Crispy cookies loaded with real chocolate chips. Great with milk.', price: 3.19, stock_quantity: 40, weight: '300 g', image_url: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=400&q=80', expiry_date: '2026-11-20', rating: 4.4, reviews: [] },
  { product_id: 401, product_name: 'Premium Basmati Rice', category_id: 4, brand: 'Royal', description: 'Long grain, aromatic, and fluffy Basmati rice. Aged to perfection for cooking biryanis and pilafs.', price: 12.99, stock_quantity: 50, weight: '5 kg', image_url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&q=80', expiry_date: '2027-12-30', rating: 4.8, reviews: [] },
  { product_id: 402, product_name: 'Whole Wheat Flour (Atta)', category_id: 4, brand: 'Ashirvaad', description: '100% stone-ground whole wheat flour. Perfect for making soft, fluffy rotis and chapatis.', price: 7.99, stock_quantity: 40, weight: '5 kg', image_url: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=400&q=80', expiry_date: '2026-12-15', rating: 4.7, reviews: [] },
  { product_id: 403, product_name: 'Organic Red Lentils', category_id: 4, brand: 'Organic Grains', description: 'Nutrient-rich, split red lentils. Fast-cooking and excellent for soups, stews, and dals.', price: 2.49, stock_quantity: 60, weight: '1 kg', image_url: 'https://images.unsplash.com/photo-1515942400420-2b98fed1f515?w=400&q=80', expiry_date: '2027-05-10', rating: 4.6, reviews: [] },
  { product_id: 404, product_name: 'Organic Chickpeas', category_id: 4, brand: 'Organic Grains', description: 'Raw dried garbanzo beans. High in protein and fiber, great for curries, hummus, or salads.', price: 2.29, stock_quantity: 70, weight: '1 kg', image_url: 'https://images.unsplash.com/photo-1545152872-3c1032e5b72e?w=400&q=80', expiry_date: '2027-06-18', rating: 4.5, reviews: [] },
  { product_id: 501, product_name: 'Classic Potato Chips', category_id: 5, brand: 'Lays', description: 'Crispy, salty, and golden-baked classic potato chips. The ultimate party snack.', price: 1.99, stock_quantity: 110, weight: '150 g', image_url: 'https://images.unsplash.com/photo-1566478989037-eec170784d4b?w=400&q=80', expiry_date: '2026-12-05', rating: 4.4, reviews: [] },
  { product_id: 502, product_name: 'Cola Carbonated Drink', category_id: 5, brand: 'Coca-Cola', description: 'Refreshing carbonated soft drink with the classic original recipe cola flavor.', price: 2.29, stock_quantity: 100, weight: '2 L', image_url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&q=80', expiry_date: '2027-01-20', rating: 4.5, reviews: [] },
  { product_id: 503, product_name: '100% Pure Orange Juice', category_id: 5, brand: 'Tropicana', description: 'Never from concentrate. Squeezed from fresh oranges, rich in Vitamin C.', price: 3.99, stock_quantity: 50, weight: '1.5 L', image_url: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=400&q=80', expiry_date: '2026-08-10', rating: 4.7, reviews: [] },
  { product_id: 504, product_name: 'Original Digestive Biscuits', category_id: 5, brand: 'McVitie\'s', description: 'Semi-sweet wheat flour biscuits. Great companion for morning tea or coffee.', price: 1.79, stock_quantity: 80, weight: '250 g', image_url: 'https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?w=400&q=80', expiry_date: '2026-10-30', rating: 4.3, reviews: [] },
  { product_id: 601, product_name: 'Frozen Mixed Vegetables', category_id: 6, brand: 'Green Giant', description: 'Flash-frozen sweet corn, peas, carrots, and green beans. Locks in freshness and nutrients.', price: 2.99, stock_quantity: 60, weight: '1 kg', image_url: 'https://images.unsplash.com/photo-1587593810167-a84920ea0781?w=400&q=80', expiry_date: '2027-03-15', rating: 4.5, reviews: [] },
  { product_id: 602, product_name: 'Frozen Pepperoni Pizza', category_id: 6, brand: 'DiGiorno', description: 'Rising crust pizza loaded with signature pepperoni, real mozzarella cheese, and tomato sauce.', price: 6.99, stock_quantity: 30, weight: '800 g', image_url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80', expiry_date: '2026-12-10', rating: 4.6, reviews: [] },
  { product_id: 603, product_name: 'Vanilla Bean Ice Cream', category_id: 6, brand: 'Häagen-Dazs', description: 'Made with five simple ingredients: sweet cream, milk, sugar, egg yolks, and pure Madagascar vanilla.', price: 4.99, stock_quantity: 25, weight: '450 ml', image_url: 'https://images.unsplash.com/photo-1570197788417-0e82375c9371?w=400&q=80', expiry_date: '2026-09-30', rating: 4.8, reviews: [] },
  { product_id: 701, product_name: 'Boneless Chicken Breast', category_id: 7, brand: 'Tyson', description: 'Premium boneless, skinless chicken breast. Cleaned and ready for roasting, grilling, or frying.', price: 7.99, stock_quantity: 35, weight: '1 kg', image_url: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&q=80', expiry_date: '2026-06-20', rating: 4.7, reviews: [] },
  { product_id: 702, product_name: 'Wild Salmon Fillet', category_id: 7, brand: 'Sea Catch', description: 'Fresh wild-caught salmon fillet. High in Omega-3 fatty acids. Perfect for pan-searing.', price: 11.99, stock_quantity: 20, weight: '500 g', image_url: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=400&q=80', expiry_date: '2026-06-19', rating: 4.9, reviews: [] },
  { product_id: 703, product_name: 'Large Brown Eggs', category_id: 7, brand: 'Eggland\'s Best', description: 'Grade A large pasture-raised brown eggs. Excellent source of protein, vitamin E, and lutein.', price: 2.99, stock_quantity: 70, weight: '12-pack', image_url: 'https://images.unsplash.com/photo-1516448424440-9dbca97779c1?w=400&q=80', expiry_date: '2026-07-20', rating: 4.8, reviews: [] },
  { product_id: 801, product_name: 'Liquid Laundry Detergent', category_id: 8, brand: 'Tide', description: 'Cleans, brightens, and fights stains. Original scent, handles up to 64 loads.', price: 8.99, stock_quantity: 40, weight: '1.5 L', image_url: 'https://images.unsplash.com/photo-1610557892470-76d747eed2f1?w=400&q=80', expiry_date: '2028-06-15', rating: 4.8, reviews: [] },
  { product_id: 802, product_name: 'Lemon Dishwashing Liquid', category_id: 8, brand: 'Dawn', description: 'Dishwashing soap that cuts through grease easily. Gentle on hands, fresh lemon scent.', price: 2.49, stock_quantity: 60, weight: '500 ml', image_url: 'https://images.unsplash.com/photo-1585832770485-e28e329d554b?w=400&q=80', expiry_date: '2028-03-10', rating: 4.7, reviews: [] },
  { product_id: 803, product_name: 'Drawstring Garbage Bags', category_id: 8, brand: 'Glad', description: 'Strong, puncture-resistant 13-gallon kitchen garbage bags with secure drawstring closure.', price: 5.49, stock_quantity: 50, weight: '30-pack', image_url: 'https://images.unsplash.com/photo-1605600611283-cdeb9e8751e0?w=400&q=80', expiry_date: '2029-01-01', rating: 4.5, reviews: [] },
  { product_id: 901, product_name: 'Anti-Dandruff Shampoo', category_id: 9, brand: 'Head & Shoulders', description: 'Clinical strength, clean scent shampoo. Protects scalp and eliminates dandruff.', price: 5.99, stock_quantity: 45, weight: '400 ml', image_url: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=400&q=80', expiry_date: '2028-05-15', rating: 4.6, reviews: [] },
  { product_id: 902, product_name: 'Beauty Bath Bar Dove', category_id: 9, brand: 'Dove', description: 'Moisturizing beauty bar soap that doesn’t dry skin like ordinary soap can.', price: 4.49, stock_quantity: 55, weight: '4-pack', image_url: 'https://images.unsplash.com/photo-1607006342460-7a890e8f2085?w=400&q=80', expiry_date: '2027-10-10', rating: 4.7, reviews: [] },
  { product_id: 903, product_name: 'Total Whitening Toothpaste', category_id: 9, brand: 'Colgate', description: 'Fluoride toothpaste that fights cavities, plaque, and whitens teeth.', price: 2.99, stock_quantity: 80, weight: '150 g', image_url: 'https://images.unsplash.com/photo-1559599101-f09722fb4925?w=400&q=80', expiry_date: '2028-02-28', rating: 4.5, reviews: [] },
  { product_id: 904, product_name: 'Gentle Skin Cleanser', category_id: 9, brand: 'Cetaphil', description: 'Clinically proven to hydrate skin while cleansing. Fragrance-free and hypoallergenic.', price: 7.49, stock_quantity: 30, weight: '250 ml', image_url: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&q=80', expiry_date: '2028-09-30', rating: 4.8, reviews: [] },
  { product_id: 1001, product_name: 'Huggies Diapers Size 3', category_id: 10, brand: 'Huggies', description: 'Little Snugglers diapers. Hypoallergenic, breathable, with wetness indicator.', price: 14.99, stock_quantity: 40, weight: '40-pack', image_url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=400&q=80', expiry_date: '2029-06-30', rating: 4.8, reviews: [] },
  { product_id: 1002, product_name: 'Sensitive Baby Wipes', category_id: 10, brand: 'Pampers', description: 'Dermatologically tested perfume-free baby wipes. Thick and gentle for sensitive skin.', price: 3.29, stock_quantity: 60, weight: '64-pack', image_url: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=400&q=80', expiry_date: '2028-04-15', rating: 4.7, reviews: [] },
  { product_id: 1003, product_name: 'Organic Baby Food Puree', category_id: 10, brand: 'Gerber', description: 'Organic Pear, Peach, and Oatmeal puree pouch. 2nd Foods stage, USDA organic.', price: 1.49, stock_quantity: 100, weight: '100 g', image_url: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=400&q=80', expiry_date: '2027-01-10', rating: 4.6, reviews: [] }
];

const LOCAL_DB_DEFAULT_CATEGORIES = [
  { category_id: 1, category_name: 'Fruits & Vegetables' },
  { category_id: 2, category_name: 'Dairy Products' },
  { category_id: 3, category_name: 'Bakery' },
  { category_id: 4, category_name: 'Rice, Grains & Pulses' },
  { category_id: 5, category_name: 'Snacks & Beverages' },
  { category_id: 6, category_name: 'Frozen Foods' },
  { category_id: 7, category_name: 'Meat & Seafood' },
  { category_id: 8, category_name: 'Household Essentials' },
  { category_id: 9, category_name: 'Personal Care' },
  { category_id: 10, category_name: 'Baby Care' }
];

function initLocalDB() {
  if (!localStorage.getItem('fm_categories')) {
    localStorage.setItem('fm_categories', JSON.stringify(LOCAL_DB_DEFAULT_CATEGORIES));
  }
  if (!localStorage.getItem('fm_products')) {
    localStorage.setItem('fm_products', JSON.stringify(LOCAL_DB_DEFAULT_PRODUCTS));
  }
  if (!localStorage.getItem('fm_customers')) {
    // Seed default admin
    const defaultAdmin = {
      customer_id: 999,
      name: 'FreshMart Admin',
      phone_number: '1234567890',
      email: 'admin@freshmart.com',
      password: 'admin123', // matched to server password
      address: 'FreshMart HQ',
      city: 'Austin',
      state: 'TX',
      postal_code: '78701',
      created_at: new Date().toISOString()
    };
    // Seed default customer
    const defaultCustomer = {
      customer_id: 888,
      name: 'Jane Doe',
      phone_number: '9876543210',
      email: 'customer@freshmart.com',
      password: 'customer123',
      address: '123 Main Street',
      city: 'Austin',
      state: 'TX',
      postal_code: '78701',
      created_at: new Date().toISOString()
    };
    localStorage.setItem('fm_customers', JSON.stringify([defaultAdmin, defaultCustomer]));
  }
  if (!localStorage.getItem('fm_cart')) {
    localStorage.setItem('fm_cart', JSON.stringify([]));
  }
  if (!localStorage.getItem('fm_orders')) {
    localStorage.setItem('fm_orders', JSON.stringify([]));
  }
  if (!localStorage.getItem('fm_order_items')) {
    localStorage.setItem('fm_order_items', JSON.stringify([]));
  }
  if (!localStorage.getItem('fm_payments')) {
    localStorage.setItem('fm_payments', JSON.stringify([]));
  }
}

// Local Database Query engine
const localDB = {
  getCategories: () => JSON.parse(localStorage.getItem('fm_categories')),
  getProducts: () => JSON.parse(localStorage.getItem('fm_products')),
  getProductById: (id) => JSON.parse(localStorage.getItem('fm_products')).find(p => p.product_id === Number(id)),
  getCustomers: () => JSON.parse(localStorage.getItem('fm_customers')),
  getCustomerById: (id) => JSON.parse(localStorage.getItem('fm_customers')).find(c => c.customer_id === Number(id)),
  
  registerCustomer: (customerData) => {
    const list = JSON.parse(localStorage.getItem('fm_customers'));
    const customer_id = list.length > 0 ? Math.max(...list.map(c => c.customer_id)) + 1 : 1;
    const newCustomer = {
      customer_id,
      ...customerData,
      created_at: new Date().toISOString()
    };
    list.push(newCustomer);
    localStorage.setItem('fm_customers', JSON.stringify(list));
    return newCustomer;
  },

  updateCustomer: (id, updatedFields) => {
    const list = JSON.parse(localStorage.getItem('fm_customers'));
    const idx = list.findIndex(c => c.customer_id === Number(id));
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...updatedFields, customer_id: list[idx].customer_id };
    localStorage.setItem('fm_customers', JSON.stringify(list));
    return list[idx];
  },

  getCart: (customerId) => {
    const cart = JSON.parse(localStorage.getItem('fm_cart'));
    const products = JSON.parse(localStorage.getItem('fm_products'));
    return cart
      .filter(item => item.customer_id === Number(customerId))
      .map(item => {
        const prod = products.find(p => p.product_id === item.product_id);
        return {
          ...item,
          product_name: prod ? prod.product_name : 'Unknown',
          price: prod ? prod.price : 0,
          weight: prod ? prod.weight : '',
          image_url: prod ? prod.image_url : '',
          stock_quantity: prod ? prod.stock_quantity : 0,
          brand: prod ? prod.brand : ''
        };
      });
  },

  addToCart: (customerId, productId, quantity) => {
    const cart = JSON.parse(localStorage.getItem('fm_cart'));
    let item = cart.find(i => i.customer_id === Number(customerId) && i.product_id === Number(productId));
    if (item) {
      item.quantity += Number(quantity);
    } else {
      const cart_id = cart.length > 0 ? Math.max(...cart.map(c => c.cart_id)) + 1 : 1;
      item = { cart_id, customer_id: Number(customerId), product_id: Number(productId), quantity: Number(quantity) };
      cart.push(item);
    }
    localStorage.setItem('fm_cart', JSON.stringify(cart));
    return item;
  },

  updateCartQuantity: (customerId, productId, quantity) => {
    let cart = JSON.parse(localStorage.getItem('fm_cart'));
    const idx = cart.findIndex(i => i.customer_id === Number(customerId) && i.product_id === Number(productId));
    if (idx === -1) return null;
    if (quantity <= 0) {
      cart.splice(idx, 1);
      localStorage.setItem('fm_cart', JSON.stringify(cart));
      return { deleted: true };
    }
    cart[idx].quantity = Number(quantity);
    localStorage.setItem('fm_cart', JSON.stringify(cart));
    return cart[idx];
  },

  removeFromCart: (customerId, productId) => {
    let cart = JSON.parse(localStorage.getItem('fm_cart'));
    cart = cart.filter(i => !(i.customer_id === Number(customerId) && i.product_id === Number(productId)));
    localStorage.setItem('fm_cart', JSON.stringify(cart));
    return true;
  },

  clearCart: (customerId) => {
    let cart = JSON.parse(localStorage.getItem('fm_cart'));
    cart = cart.filter(i => i.customer_id !== Number(customerId));
    localStorage.setItem('fm_cart', JSON.stringify(cart));
  },

  createOrder: (customerId, deliveryDetails, paymentMethod) => {
    customerId = Number(customerId);
    const cart = localDB.getCart(customerId);
    if (cart.length === 0) throw new Error('Cart is empty');

    const products = JSON.parse(localStorage.getItem('fm_products'));
    const orders = JSON.parse(localStorage.getItem('fm_orders'));
    const orderItems = JSON.parse(localStorage.getItem('fm_order_items'));
    const payments = JSON.parse(localStorage.getItem('fm_payments'));

    // Check stock & calc total
    let total_amount = 0;
    cart.forEach(item => {
      const p = products.find(prod => prod.product_id === item.product_id);
      if (!p) throw new Error('Product not found');
      if (p.stock_quantity < item.quantity) {
        throw new Error(`Insufficient stock for ${p.product_name}`);
      }
      total_amount += p.price * item.quantity;
    });

    // 1. Create Order
    const order_id = orders.length > 0 ? Math.max(...orders.map(o => o.order_id)) + 1 : 10001;
    const newOrder = {
      order_id,
      customer_id: customerId,
      order_date: new Date().toISOString(),
      total_amount: parseFloat(total_amount.toFixed(2)),
      payment_status: paymentMethod === 'Cash on Delivery' ? 'Pending' : 'Paid',
      delivery_status: 'Placed',
      delivery_address: deliveryDetails.address,
      delivery_city: deliveryDetails.city,
      delivery_state: deliveryDetails.state,
      delivery_postal_code: deliveryDetails.postal_code,
      delivery_phone: deliveryDetails.phone_number
    };
    orders.push(newOrder);

    // 2. Create Order Items & Update stock
    cart.forEach(item => {
      const order_item_id = orderItems.length > 0 ? Math.max(...orderItems.map(o => o.order_item_id)) + 1 : 1;
      orderItems.push({
        order_item_id,
        order_id,
        product_id: item.product_id,
        quantity: item.quantity,
        item_price: item.price
      });

      // Update product stock
      const p = products.find(prod => prod.product_id === item.product_id);
      p.stock_quantity -= item.quantity;
    });

    // 3. Create Payment
    const payment_id = payments.length > 0 ? Math.max(...payments.map(o => o.payment_id)) + 1 : 1;
    const transaction_id = 'TXN-' + Math.random().toString(36).substr(2, 9).toUpperCase();
    const newPayment = {
      payment_id,
      order_id,
      payment_method: paymentMethod,
      payment_date: new Date().toISOString(),
      transaction_id,
      payment_status: paymentMethod === 'Cash on Delivery' ? 'Pending' : 'Completed'
    };
    payments.push(newPayment);

    // Commit changes
    localStorage.setItem('fm_products', JSON.stringify(products));
    localStorage.setItem('fm_orders', JSON.stringify(orders));
    localStorage.setItem('fm_order_items', JSON.stringify(orderItems));
    localStorage.setItem('fm_payments', JSON.stringify(payments));

    // Clear cart
    localDB.clearCart(customerId);

    return {
      order: newOrder,
      items: orderItems.filter(item => item.order_id === order_id).map(item => {
        const prod = products.find(p => p.product_id === item.product_id);
        return {
          ...item,
          product_name: prod ? prod.product_name : 'Unknown',
          image_url: prod ? prod.image_url : '',
          weight: prod ? prod.weight : '',
          brand: prod ? prod.brand : ''
        };
      }),
      payment: newPayment
    };
  },

  getOrders: () => JSON.parse(localStorage.getItem('fm_orders')),
  getOrdersByCustomerId: (cid) => JSON.parse(localStorage.getItem('fm_orders')).filter(o => o.customer_id === Number(cid)),
  
  getOrderDetails: (orderId) => {
    const orders = JSON.parse(localStorage.getItem('fm_orders'));
    const orderItems = JSON.parse(localStorage.getItem('fm_order_items'));
    const payments = JSON.parse(localStorage.getItem('fm_payments'));
    const products = JSON.parse(localStorage.getItem('fm_products'));
    const customers = JSON.parse(localStorage.getItem('fm_customers'));

    const order = orders.find(o => o.order_id === Number(orderId));
    if (!order) return null;

    const items = orderItems.filter(item => item.order_id === Number(orderId)).map(item => {
      const prod = products.find(p => p.product_id === item.product_id);
      return {
        ...item,
        product_name: prod ? prod.product_name : 'Unknown Product',
        image_url: prod ? prod.image_url : '',
        weight: prod ? prod.weight : '',
        brand: prod ? prod.brand : ''
      };
    });

    const payment = payments.find(p => p.order_id === Number(orderId));
    const customer = customers.find(c => c.customer_id === order.customer_id);

    return {
      order,
      items,
      payment,
      customer: customer ? { name: customer.name, email: customer.email, phone_number: customer.phone_number } : null
    };
  },

  updateOrderStatus: (orderId, statusFields) => {
    const orders = JSON.parse(localStorage.getItem('fm_orders'));
    const payments = JSON.parse(localStorage.getItem('fm_payments'));

    const order = orders.find(o => o.order_id === Number(orderId));
    if (!order) return null;

    if (statusFields.delivery_status) order.delivery_status = statusFields.delivery_status;
    if (statusFields.payment_status) {
      order.payment_status = statusFields.payment_status;
      const payment = payments.find(p => p.order_id === Number(orderId));
      if (payment) {
        payment.payment_status = statusFields.payment_status === 'Paid' ? 'Completed' : 'Pending';
      }
    }

    localStorage.setItem('fm_orders', JSON.stringify(orders));
    localStorage.setItem('fm_payments', JSON.stringify(payments));
    return order;
  },

  createProduct: (productData) => {
    const products = JSON.parse(localStorage.getItem('fm_products'));
    const product_id = products.length > 0 ? Math.max(...products.map(p => p.product_id)) + 1 : 101;
    const newProduct = {
      product_id,
      ...productData,
      price: parseFloat(productData.price),
      stock_quantity: parseInt(productData.stock_quantity),
      category_id: parseInt(productData.category_id),
      rating: 5.0,
      reviews: []
    };
    products.push(newProduct);
    localStorage.setItem('fm_products', JSON.stringify(products));
    return newProduct;
  },

  updateProduct: (id, updatedFields) => {
    const products = JSON.parse(localStorage.getItem('fm_products'));
    const idx = products.findIndex(p => p.product_id === Number(id));
    if (idx === -1) return null;
    products[idx] = { ...products[idx], ...updatedFields, product_id: Number(id) };
    if (updatedFields.price !== undefined) products[idx].price = parseFloat(updatedFields.price);
    if (updatedFields.stock_quantity !== undefined) products[idx].stock_quantity = parseInt(updatedFields.stock_quantity);
    if (updatedFields.category_id !== undefined) products[idx].category_id = parseInt(updatedFields.category_id);
    localStorage.setItem('fm_products', JSON.stringify(products));
    return products[idx];
  },

  deleteProduct: (id) => {
    let products = JSON.parse(localStorage.getItem('fm_products'));
    const idx = products.findIndex(p => p.product_id === Number(id));
    if (idx === -1) return false;
    products.splice(idx, 1);
    localStorage.setItem('fm_products', JSON.stringify(products));
    return true;
  },

  submitReview: (productId, reviewObj) => {
    const products = JSON.parse(localStorage.getItem('fm_products'));
    const idx = products.findIndex(p => p.product_id === Number(productId));
    if (idx === -1) return null;
    if (!products[idx].reviews) products[idx].reviews = [];
    products[idx].reviews.push(reviewObj);
    
    // Recalculate average rating
    const total = products[idx].reviews.reduce((sum, r) => sum + Number(r.rating), 0);
    products[idx].rating = parseFloat((total / products[idx].reviews.length).toFixed(1));

    localStorage.setItem('fm_products', JSON.stringify(products));
    return products[idx];
  },

  getDashboardAnalytics: () => {
    const orders = JSON.parse(localStorage.getItem('fm_orders'));
    const orderItems = JSON.parse(localStorage.getItem('fm_order_items'));
    const products = JSON.parse(localStorage.getItem('fm_products'));
    const customers = JSON.parse(localStorage.getItem('fm_customers'));
    const categories = JSON.parse(localStorage.getItem('fm_categories'));

    const totalOrders = orders.length;
    const validOrders = orders.filter(o => o.payment_status === 'Paid' || o.delivery_status === 'Delivered');
    const totalRevenue = validOrders.reduce((sum, o) => sum + o.total_amount, 0);
    const totalCustomers = customers.length;
    const lowStockProducts = products.filter(p => p.stock_quantity < 10).length;

    // Sales by Category
    const salesByCategory = {};
    orderItems.forEach(item => {
      const prod = products.find(p => p.product_id === item.product_id);
      if (prod) {
        const cat = categories.find(c => c.category_id === prod.category_id);
        const catName = cat ? cat.category_name : 'Unknown';
        salesByCategory[catName] = (salesByCategory[catName] || 0) + (item.quantity * item.item_price);
      }
    });

    const recentOrders = [...orders]
      .sort((a, b) => new Date(b.order_date) - new Date(a.order_date))
      .slice(0, 5)
      .map(o => {
        const cust = customers.find(c => c.customer_id === o.customer_id);
        return {
          ...o,
          customer_name: cust ? cust.name : 'Unknown'
        };
      });

    return {
      totalOrders,
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      totalCustomers,
      lowStockProducts,
      salesByCategory,
      recentOrders
    };
  }
};

// --- DUAL MODE API WRAPPER CLIENT ---
const api = {
  getCategories: async () => {
    if (USE_LOCAL_DB) return localDB.getCategories();
    return fetch('/api/categories').then(r => r.json());
  },
  
  getProducts: async (filters = {}) => {
    if (USE_LOCAL_DB) {
      let list = localDB.getProducts();
      if (filters.category && filters.category !== 'all') {
        list = list.filter(p => p.category_id === Number(filters.category));
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        list = list.filter(p => 
          p.product_name.toLowerCase().includes(q) || 
          p.brand.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return list;
    }
    const params = new URLSearchParams(filters).toString();
    return fetch(`/api/products?${params}`).then(r => r.json());
  },

  register: async (name, email, password, phone) => {
    if (USE_LOCAL_DB) {
      const list = localDB.getCustomers();
      if (list.some(c => c.email.toLowerCase() === email.toLowerCase())) {
        throw new Error('Email already registered');
      }
      return localDB.registerCustomer({ name, email, password, phone_number: phone });
    }
    return fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, phone_number: phone })
    }).then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Registration failed');
      return data;
    });
  },

  login: async (email, password) => {
    if (USE_LOCAL_DB) {
      const list = localDB.getCustomers();
      const customer = list.find(c => c.email.toLowerCase() === email.toLowerCase());
      if (!customer || customer.password !== password) {
        throw new Error('Invalid email or password');
      }
      const { password: _, ...responseUser } = customer;
      return responseUser;
    }
    return fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    }).then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Login failed');
      return data;
    });
  },

  updateCustomer: async (id, updatedFields) => {
    if (USE_LOCAL_DB) return localDB.updateCustomer(id, updatedFields);
    return fetch(`/api/customer/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedFields)
    }).then(r => r.json());
  },

  getCart: async (customerId) => {
    if (USE_LOCAL_DB) return localDB.getCart(customerId);
    return fetch(`/api/cart?customer_id=${customerId}`).then(r => r.json());
  },

  addToCart: async (customerId, productId, quantity) => {
    if (USE_LOCAL_DB) return localDB.addToCart(customerId, productId, quantity);
    return fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: customerId, product_id: productId, quantity })
    }).then(r => r.json());
  },

  updateCartQuantity: async (customerId, productId, quantity) => {
    if (USE_LOCAL_DB) return localDB.updateCartQuantity(customerId, productId, quantity);
    return fetch('/api/cart', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: customerId, product_id: productId, quantity })
    }).then(r => r.json());
  },

  removeFromCart: async (customerId, productId) => {
    if (USE_LOCAL_DB) return localDB.removeFromCart(customerId, productId);
    return fetch(`/api/cart?customer_id=${customerId}&product_id=${productId}`, {
      method: 'DELETE'
    }).then(r => r.json());
  },

  checkout: async (customerId, deliveryDetails, paymentMethod) => {
    if (USE_LOCAL_DB) return localDB.createOrder(customerId, deliveryDetails, paymentMethod);
    return fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: customerId, delivery_details: deliveryDetails, payment_method: paymentMethod })
    }).then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Checkout failed');
      return data;
    });
  },

  getOrders: async (customerId = null) => {
    if (USE_LOCAL_DB) {
      if (customerId) return localDB.getOrdersByCustomerId(customerId);
      return localDB.getOrders();
    }
    const urlStr = customerId ? `/api/orders?customer_id=${customerId}` : '/api/orders';
    return fetch(urlStr).then(r => r.json());
  },

  getOrderDetails: async (orderId) => {
    if (USE_LOCAL_DB) return localDB.getOrderDetails(orderId);
    return fetch(`/api/order/${orderId}`).then(r => r.json());
  },

  updateOrderStatus: async (orderId, deliveryStatus, paymentStatus) => {
    if (USE_LOCAL_DB) return localDB.updateOrderStatus(orderId, { delivery_status: deliveryStatus, payment_status: paymentStatus });
    return fetch(`/api/order/${orderId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delivery_status: deliveryStatus, payment_status: paymentStatus })
    }).then(r => r.json());
  },

  // Admin Product Operations
  adminAddProduct: async (productData) => {
    if (USE_LOCAL_DB) return localDB.createProduct(productData);
    return fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productData)
    }).then(r => r.json());
  },

  adminUpdateProduct: async (id, productData) => {
    if (USE_LOCAL_DB) return localDB.updateProduct(id, productData);
    return fetch(`/api/admin/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productData)
    }).then(r => r.json());
  },

  adminDeleteProduct: async (id) => {
    if (USE_LOCAL_DB) return localDB.deleteProduct(id);
    return fetch(`/api/admin/products/${id}`, {
      method: 'DELETE'
    }).then(r => r.json());
  },

  adminGetDashboard: async () => {
    if (USE_LOCAL_DB) return localDB.getDashboardAnalytics();
    return fetch('/api/admin/dashboard').then(r => r.json());
  },

  submitReview: async (productId, reviewObj) => {
    if (USE_LOCAL_DB) return localDB.submitReview(productId, reviewObj);
    // Note: If running on server mode, reviews are persisted to memory/JSON db via updateProduct or simulated
    // For simplicity, we will append it client-side/locally or update the products list
    const products = JSON.parse(localStorage.getItem('fm_products')) || [];
    const idx = products.findIndex(p => p.product_id === Number(productId));
    if (idx !== -1) {
      if (!products[idx].reviews) products[idx].reviews = [];
      products[idx].reviews.push(reviewObj);
      const total = products[idx].reviews.reduce((sum, r) => sum + Number(r.rating), 0);
      products[idx].rating = parseFloat((total / products[idx].reviews.length).toFixed(1));
      localStorage.setItem('fm_products', JSON.stringify(products));
    }
    return products[idx];
  }
};

// --- DATA FETCHING ---
async function fetchCatalogData() {
  try {
    state.categories = await api.getCategories();
    state.products = await api.getProducts();
  } catch (err) {
    console.error('Error fetching catalog data:', err);
  }
}

async function fetchCartData() {
  if (!state.user) return;
  try {
    state.cart = await api.getCart(state.user.customer_id);
    updateHeaderBadges();
    renderCartPanel();
  } catch (err) {
    console.error('Error fetching cart data:', err);
  }
}

// --- UI RENDERING & ROUTING ---
function setView(viewName) {
  state.activeView = viewName;
  
  // Hide all main views
  document.getElementById('hero-banner-section').style.display = 'none';
  document.getElementById('main-catalog-view').style.display = 'none';
  document.getElementById('checkout-view').style.display = 'none';
  document.getElementById('order-tracking-view').style.display = 'none';
  document.getElementById('admin-view').style.display = 'none';

  if (viewName === 'catalog') {
    document.getElementById('hero-banner-section').style.display = 'block';
    document.getElementById('main-catalog-view').style.display = 'grid';
    fetchCatalogData().then(() => renderProductGrid());
  } else if (viewName === 'checkout') {
    document.getElementById('checkout-view').style.display = 'block';
    renderCheckoutSummary();
    prefillCheckoutAddress();
  } else if (viewName === 'tracking') {
    document.getElementById('order-tracking-view').style.display = 'block';
    renderOrderTracking(state.trackedOrderId);
  } else if (viewName === 'admin') {
    document.getElementById('admin-view').style.display = 'block';
    renderAdminDashboard();
  }

  // Close overlays
  toggleOverlay('cart-panel', false);
  toggleOverlay('wishlist-panel', false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Render Category Sidebar
function renderCategorySidebar() {
  const sidebar = document.getElementById('category-sidebar-list');
  // Retain the 'All Products' item
  sidebar.innerHTML = `<li class="category-item ${state.currentCategory === 'all' ? 'active' : ''}"><button data-category="all">All Products</button></li>`;
  
  state.categories.forEach(cat => {
    const li = document.createElement('li');
    li.className = `category-item ${state.currentCategory === cat.category_id ? 'active' : ''}`;
    li.innerHTML = `<button data-category="${cat.category_id}">${cat.category_name}</button>`;
    sidebar.appendChild(li);
  });

  // Bind click events to sidebar buttons
  sidebar.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', (e) => {
      sidebar.querySelectorAll('.category-item').forEach(li => li.classList.remove('active'));
      btn.parentElement.classList.add('active');
      
      const catVal = btn.getAttribute('data-category');
      state.currentCategory = catVal === 'all' ? 'all' : Number(catVal);
      
      const catText = btn.innerText;
      document.getElementById('catalog-section-title').innerText = catText;
      
      renderProductGrid();
    });
  });
}

// Render Products Grid
function renderProductGrid() {
  const grid = document.getElementById('product-grid');
  grid.innerHTML = '';

  // Filter products by category
  let filtered = state.products;
  if (state.currentCategory !== 'all') {
    filtered = filtered.filter(p => p.category_id === state.currentCategory);
  }

  // Filter by search query
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    filtered = filtered.filter(p => 
      p.product_name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
    );
  }

  // Sort products
  if (state.currentSort === 'price-low') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (state.currentSort === 'price-high') {
    filtered.sort((a, b) => b.price - a.price);
  } else if (state.currentSort === 'rating') {
    filtered.sort((a, b) => b.rating - a.rating);
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">
        <h3>No products found</h3>
        <p>Try refining your search query or switching categories.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(p => {
    const isWishlisted = state.wishlist.includes(p.product_id);
    const card = document.createElement('div');
    card.className = 'product-card glass-panel';
    card.id = `prod-card-${p.product_id}`;

    // Badges
    let badgeHTML = '';
    if (p.stock_quantity <= 0) {
      badgeHTML = `<span class="card-badge badge-out-of-stock">Out of Stock</span>`;
    } else if (p.stock_quantity < 10) {
      badgeHTML = `<span class="card-badge badge-low-stock">Low Stock</span>`;
    }

    card.innerHTML = `
      ${badgeHTML}
      <button class="wishlist-btn ${isWishlisted ? 'active' : ''}" data-id="${p.product_id}" title="Add to Wishlist">
        <svg viewBox="0 0 24 24" fill="${isWishlisted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>
      </button>
      <div class="product-card-img-container" data-id="${p.product_id}">
        <img src="${p.image_url}" alt="${p.product_name}" loading="lazy">
      </div>
      <div class="product-card-info">
        <span class="product-brand">${p.brand}</span>
        <h3 class="product-name" data-id="${p.product_id}">${p.product_name}</h3>
        <div class="product-meta">
          <span class="product-weight">${p.weight}</span>
          <span class="product-rating">
            <svg viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
            ${p.rating || 5.0}
          </span>
        </div>
        <div class="product-card-footer">
          <span class="product-price">$${p.price.toFixed(2)}</span>
          <button class="btn-add-to-cart add-cart-trigger" data-id="${p.product_id}" ${p.stock_quantity <= 0 ? 'disabled' : ''}>
            ${p.stock_quantity <= 0 ? 'Sold Out' : 'Add to Cart'}
          </button>
        </div>
      </div>
    `;

    // Click events inside card
    card.querySelectorAll('[data-id]').forEach(elem => {
      elem.addEventListener('click', (e) => {
        const prodId = Number(elem.getAttribute('data-id'));
        if (elem.classList.contains('wishlist-btn')) {
          e.stopPropagation();
          toggleWishlist(prodId);
        } else if (elem.classList.contains('add-cart-trigger')) {
          e.stopPropagation();
          handleAddToCart(prodId, 1);
        } else {
          showProductDetailModal(prodId);
        }
      });
    });

    grid.appendChild(card);
  });
}

// --- CART MANAGEMENT ---
async function handleAddToCart(productId, qty) {
  if (!state.user) {
    // Show Login modal
    toggleOverlay('auth-modal', true);
    return;
  }
  try {
    await api.addToCart(state.user.customer_id, productId, qty);
    await fetchCartData();
    // Open cart side panel to show addition
    toggleOverlay('cart-panel', true);
  } catch (err) {
    alert(err.message || 'Error adding item to cart');
  }
}

async function handleUpdateCartQty(productId, newQty) {
  if (!state.user) return;
  try {
    await api.updateCartQuantity(state.user.customer_id, productId, newQty);
    await fetchCartData();
  } catch (err) {
    alert(err.message || 'Error updating cart quantity');
  }
}

async function handleRemoveFromCart(productId) {
  if (!state.user) return;
  try {
    await api.removeFromCart(state.user.customer_id, productId);
    await fetchCartData();
  } catch (err) {
    alert(err.message || 'Error removing item from cart');
  }
}

// Render Cart overlay panel content
function renderCartPanel() {
  const container = document.getElementById('cart-items-container');
  container.innerHTML = '';

  if (state.cart.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:40px 0; color:var(--text-muted);">
        <p>Your shopping cart is empty.</p>
      </div>
    `;
    document.getElementById('cart-panel-footer').style.display = 'none';
    return;
  }

  document.getElementById('cart-panel-footer').style.display = 'block';

  let subtotal = 0;
  state.cart.forEach(item => {
    subtotal += item.price * item.quantity;
    const div = document.createElement('div');
    div.className = 'cart-item';
    div.innerHTML = `
      <img src="${item.image_url}" alt="${item.product_name}" class="cart-item-img">
      <div class="cart-item-details">
        <h4 class="cart-item-name">${item.product_name}</h4>
        <div class="cart-item-brand">${item.brand}</div>
        <div class="cart-item-meta">
          <span class="cart-item-price">$${(item.price * item.quantity).toFixed(2)}</span>
          <div class="quantity-controller">
            <button class="quantity-btn minus-qty" data-id="${item.product_id}">-</button>
            <span class="quantity-val">${item.quantity}</span>
            <button class="quantity-btn plus-qty" data-id="${item.product_id}">+</button>
          </div>
        </div>
      </div>
    `;

    // Qty controller actions
    div.querySelector('.minus-qty').addEventListener('click', () => {
      handleUpdateCartQty(item.product_id, item.quantity - 1);
    });
    div.querySelector('.plus-qty').addEventListener('click', () => {
      handleUpdateCartQty(item.product_id, item.quantity + 1);
    });

    container.appendChild(div);
  });

  // Calculate pricing summary
  document.getElementById('cart-subtotal').innerText = `$${subtotal.toFixed(2)}`;
  
  let discount = 0;
  let delFee = state.deliveryFee;

  if (state.couponCode) {
    const codeVal = COUPONS[state.couponCode];
    if (codeVal === 'shipping') {
      delFee = 0;
      document.getElementById('cart-coupon-row').style.display = 'flex';
      document.getElementById('cart-coupon-label').innerText = 'FREESHIP';
      document.getElementById('cart-discount').innerText = 'Free Delivery';
    } else if (typeof codeVal === 'number') {
      discount = subtotal * codeVal;
      document.getElementById('cart-coupon-row').style.display = 'flex';
      document.getElementById('cart-coupon-label').innerText = `${state.couponCode} (${codeVal * 100}%)`;
      document.getElementById('cart-discount').innerText = `-$${discount.toFixed(2)}`;
    }
  } else {
    document.getElementById('cart-coupon-row').style.display = 'none';
  }

  const grandTotal = Math.max(0, subtotal - discount) + delFee;
  document.getElementById('cart-grand-total').innerText = `$${grandTotal.toFixed(2)}`;
}

// Update Badges in Navbar
function updateHeaderBadges() {
  // Cart Badge
  const cartBadge = document.getElementById('cart-badge');
  const cartCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById('cart-panel-count').innerText = cartCount;
  if (cartCount > 0) {
    cartBadge.innerText = cartCount;
    cartBadge.style.display = 'block';
  } else {
    cartBadge.style.display = 'none';
  }

  // Wishlist Badge
  const wlBadge = document.getElementById('wishlist-badge');
  if (state.wishlist.length > 0) {
    wlBadge.innerText = state.wishlist.length;
    wlBadge.style.display = 'block';
  } else {
    wlBadge.style.display = 'none';
  }
}

// --- WISHLIST MANAGEMENT ---
function toggleWishlist(productId) {
  const idx = state.wishlist.indexOf(productId);
  if (idx === -1) {
    state.wishlist.push(productId);
  } else {
    state.wishlist.splice(idx, 1);
  }
  localStorage.setItem('freshmart-wishlist', JSON.stringify(state.wishlist));
  
  // Re-render product grid card state
  renderProductGrid();
  updateHeaderBadges();
  renderWishlistPanel();
}

function renderWishlistPanel() {
  const container = document.getElementById('wishlist-items-container');
  container.innerHTML = '';

  if (state.wishlist.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:40px 0; color:var(--text-muted);">
        <p>Your wishlist is empty.</p>
      </div>
    `;
    return;
  }

  state.wishlist.forEach(pid => {
    const prod = state.products.find(p => p.product_id === pid);
    if (!prod) return;

    const div = document.createElement('div');
    div.className = 'cart-item';
    div.innerHTML = `
      <img src="${prod.image_url}" alt="${prod.product_name}" class="cart-item-img" style="cursor:pointer;">
      <div class="cart-item-details">
        <h4 class="cart-item-name" style="cursor:pointer;">${prod.product_name}</h4>
        <div class="cart-item-brand">${prod.brand}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
          <span class="cart-item-price">$${prod.price.toFixed(2)}</span>
          <div style="display:flex; gap:6px;">
            <button class="btn-icon danger remove-wl-item" data-id="${prod.product_id}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
            </button>
            <button class="btn-add-to-cart add-wl-to-cart" data-id="${prod.product_id}" style="padding:6px 12px; font-size:11px;" ${prod.stock_quantity <= 0 ? 'disabled' : ''}>
              Add to Cart
            </button>
          </div>
        </div>
      </div>
    `;

    // Click navigation
    const navigate = () => {
      toggleOverlay('wishlist-panel', false);
      showProductDetailModal(prod.product_id);
    };
    div.querySelector('.cart-item-img').addEventListener('click', navigate);
    div.querySelector('.cart-item-name').addEventListener('click', navigate);

    // Actions
    div.querySelector('.remove-wl-item').addEventListener('click', () => toggleWishlist(prod.product_id));
    div.querySelector('.add-wl-to-cart').addEventListener('click', () => {
      handleAddToCart(prod.product_id, 1);
      toggleOverlay('wishlist-panel', false);
    });

    container.appendChild(div);
  });
}

// --- CHECKOUT & PLACING ORDER ---
function prefillCheckoutAddress() {
  if (!state.user) return;
  document.getElementById('checkout-name').value = state.user.name || '';
  document.getElementById('checkout-phone').value = state.user.phone_number || '';
  document.getElementById('checkout-email').value = state.user.email || '';
  document.getElementById('checkout-address').value = state.user.address || '';
  document.getElementById('checkout-city').value = state.user.city || '';
  document.getElementById('checkout-state').value = state.user.state || '';
  document.getElementById('checkout-postal').value = state.user.postal_code || '';
}

function renderCheckoutSummary() {
  const container = document.getElementById('checkout-items-summary');
  container.innerHTML = '';

  let subtotal = 0;
  state.cart.forEach(item => {
    subtotal += item.price * item.quantity;
    const div = document.createElement('div');
    div.style = 'display:flex; justify-content:space-between; align-items:center; font-size:14px; border-bottom:1px dashed var(--glass-border); padding-bottom:8px;';
    div.innerHTML = `
      <div>
        <strong>${item.product_name}</strong>
        <div style="color:var(--text-muted); font-size:12px;">Qty: ${item.quantity} x $${item.price.toFixed(2)}</div>
      </div>
      <span style="font-weight:600;">$${(item.price * item.quantity).toFixed(2)}</span>
    `;
    container.appendChild(div);
  });

  document.getElementById('checkout-subtotal').innerText = `$${subtotal.toFixed(2)}`;

  let discount = 0;
  let delFee = state.deliveryFee;

  if (state.couponCode) {
    const codeVal = COUPONS[state.couponCode];
    if (codeVal === 'shipping') {
      delFee = 0;
      document.getElementById('checkout-discount-row').style.display = 'flex';
      document.getElementById('checkout-discount').innerText = 'Free Delivery';
    } else if (typeof codeVal === 'number') {
      discount = subtotal * codeVal;
      document.getElementById('checkout-discount-row').style.display = 'flex';
      document.getElementById('checkout-discount').innerText = `-$${discount.toFixed(2)}`;
    }
  } else {
    document.getElementById('checkout-discount-row').style.display = 'none';
  }

  document.getElementById('checkout-delivery').innerText = `$${delFee.toFixed(2)}`;
  const grandTotal = Math.max(0, subtotal - discount) + delFee;
  document.getElementById('checkout-grand-total').innerText = `$${grandTotal.toFixed(2)}`;
}

// Handle Order Placement
async function handlePlaceOrder() {
  if (!state.user) return;
  if (state.cart.length === 0) {
    alert('Your cart is empty.');
    return;
  }

  const addressForm = document.getElementById('checkout-address-form');
  if (!addressForm.reportValidity()) {
    return;
  }

  const deliveryDetails = {
    address: document.getElementById('checkout-address').value,
    city: document.getElementById('checkout-city').value,
    state: document.getElementById('checkout-state').value,
    postal_code: document.getElementById('checkout-postal').value,
    phone_number: document.getElementById('checkout-phone').value
  };

  const activePaymentOption = document.querySelector('.payment-option.active');
  const paymentMethod = activePaymentOption ? activePaymentOption.getAttribute('data-method') : 'Credit Card';

  try {
    // Trigger order placement on backend/localDB
    const result = await api.checkout(state.user.customer_id, deliveryDetails, paymentMethod);
    
    // Save address changes back to customer profile
    await api.updateCustomer(state.user.customer_id, deliveryDetails);
    
    // Retrieve updated customer info and refresh locally
    state.user = { ...state.user, ...deliveryDetails };
    localStorage.setItem('freshmart-user', JSON.stringify(state.user));

    // Reset checkout/cart state
    state.cart = [];
    state.couponCode = null;
    document.getElementById('coupon-input').value = '';
    updateHeaderBadges();

    // Show Order Success Modal popup
    state.trackedOrderId = result.order.order_id;
    document.getElementById('success-order-id').innerText = result.order.order_id;
    toggleOverlay('success-modal', true);

  } catch (err) {
    alert(err.message || 'Error placing order');
  }
}

// --- ORDER TRACKING PAGE ---
async function renderOrderTracking(orderId) {
  try {
    const details = await api.getOrderDetails(orderId);
    if (!details) {
      document.getElementById('order-tracking-view').innerHTML = `
        <div class="tracking-wrapper glass-panel" style="text-align:center;">
          <h2>Order Not Found</h2>
          <p>We couldn't retrieve the details for Order ID: ${orderId}</p>
          <button onclick="setView('catalog')" class="btn-primary" style="margin-top:20px;">Back to Shop</button>
        </div>
      `;
      return;
    }

    const { order, items, payment } = details;

    // Header Details
    document.getElementById('track-order-id').innerText = order.order_id;
    document.getElementById('track-order-date').innerText = new Date(order.order_date).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    document.getElementById('track-order-total').innerText = `$${order.total_amount.toFixed(2)}`;
    document.getElementById('track-payment-method').innerText = payment.payment_method;
    document.getElementById('track-payment-status').innerText = order.payment_status;
    document.getElementById('track-txn-id').innerText = payment.transaction_id;

    // Delivery details
    document.getElementById('track-delivery-name').innerText = details.customer ? details.customer.name : state.user.name;
    document.getElementById('track-delivery-phone').innerText = order.delivery_phone || '';
    document.getElementById('track-delivery-address').innerText = order.delivery_address;
    document.getElementById('track-delivery-city-state').innerText = `${order.delivery_city}, ${order.delivery_state}`;
    document.getElementById('track-delivery-postal').innerText = order.delivery_postal_code;

    // Render Items List
    const itemsContainer = document.getElementById('track-order-items');
    itemsContainer.innerHTML = '';
    items.forEach(item => {
      const div = document.createElement('div');
      div.style = 'display:flex; gap:16px; align-items:center; padding-bottom:12px; border-bottom:1px solid var(--bg-tertiary);';
      div.innerHTML = `
        <img src="${item.image_url}" alt="${item.product_name}" style="width:50px; height:50px; border-radius:var(--radius-sm); object-fit:cover;">
        <div style="flex:1;">
          <h4 style="font-size:14px; font-weight:600;">${item.product_name}</h4>
          <div style="font-size:12px; color:var(--text-muted);">${item.brand} | ${item.weight}</div>
        </div>
        <div style="text-align:right;">
          <span style="font-weight:600; font-size:14px;">$${(item.item_price * item.quantity).toFixed(2)}</span>
          <div style="font-size:12px; color:var(--text-secondary);">Qty: ${item.quantity}</div>
        </div>
      `;
      itemsContainer.appendChild(div);
    });

    // Setup delivery timeline step highlights
    const steps = ['Placed', 'Packed', 'Shipped', 'Delivered'];
    const currentIdx = steps.findIndex(s => s === order.delivery_status);

    // Reset steps
    const stepIds = ['step-placed', 'step-packed', 'step-shipped', 'step-delivered'];
    stepIds.forEach(id => {
      const el = document.getElementById(id);
      el.classList.remove('completed', 'active');
    });

    // Set highlights
    for (let i = 0; i <= currentIdx; i++) {
      const el = document.getElementById(stepIds[i]);
      if (i < currentIdx) {
        el.classList.add('completed');
      } else {
        el.classList.add('active');
      }
    }

  } catch (err) {
    console.error('Error rendering order tracking:', err);
  }
}

// --- PRODUCT DETAIL POPUP & SUGGESTIONS ---
let currentModalProductId = null;

async function showProductDetailModal(productId) {
  currentModalProductId = productId;
  const product = state.products.find(p => p.product_id === productId);
  if (!product) return;

  // Set general details
  document.getElementById('detail-product-img').src = product.image_url;
  document.getElementById('detail-product-brand').innerText = product.brand;
  document.getElementById('detail-product-name').innerText = product.product_name;
  document.getElementById('detail-product-desc').innerText = product.description;
  document.getElementById('detail-product-weight').innerText = product.weight;
  document.getElementById('detail-product-expiry').innerText = product.expiry_date || 'N/A';
  document.getElementById('detail-product-id').innerText = product.product_id;
  document.getElementById('detail-product-price').innerText = `$${product.price.toFixed(2)}`;
  
  // Stock availability text
  const stockEl = document.getElementById('detail-product-stock');
  if (product.stock_quantity <= 0) {
    stockEl.innerText = 'Sold Out';
    stockEl.style.color = 'var(--danger)';
    document.getElementById('modal-add-to-cart-btn').disabled = true;
  } else {
    stockEl.innerText = `${product.stock_quantity} available`;
    stockEl.style.color = 'var(--success)';
    document.getElementById('modal-add-to-cart-btn').disabled = false;
  }

  // Reset modal Qty counter
  document.getElementById('modal-qty-val').innerText = '1';

  // Render Stars
  const ratingStars = document.getElementById('detail-product-rating');
  ratingStars.innerHTML = '';
  const starsCount = Math.round(product.rating || 5.0);
  for (let i = 1; i <= 5; i++) {
    const star = document.createElement('span');
    star.innerHTML = i <= starsCount ? '★' : '☆';
    ratingStars.appendChild(star);
  }
  document.getElementById('detail-product-rating-val').innerText = `${product.rating || 5.0} / 5.0`;

  // Render suggested items (Frequently Purchased Together)
  renderProductSuggestions(product);

  // Render Reviews List
  renderReviewsList(product);

  toggleOverlay('product-detail-modal', true);
}

// Smart recommended / frequently purchased suggestions engine
function renderProductSuggestions(activeProduct) {
  const container = document.getElementById('detail-product-suggestions');
  container.innerHTML = '';

  // Recommendations: complementary category items OR same category items
  // Define custom pairings
  const complements = {
    1: [201, 503], // Fruits -> Milk, Juice
    2: [301, 304], // Dairy -> Bread, Cookies
    3: [201, 203], // Bakery -> Milk, Butter
    4: [205, 403], // Grains -> Paneer, Lentils
    5: [502, 304], // Snacks -> Cola, Cookies
    6: [502, 603], // Frozen -> Cola, Ice Cream
    7: [703, 103], // Meat -> Eggs, Tomatoes
    8: [802, 803], // Household -> Dish soap, Trash bags
    9: [902, 903], // Personal -> Soap, Toothpaste
    10: [1002, 1003] // Baby -> Wipes, Puree
  };

  const pairIds = complements[activeProduct.category_id] || [];
  let suggestedProds = state.products.filter(p => pairIds.includes(p.product_id) && p.product_id !== activeProduct.product_id);

  // If we don't have enough, pull items from the same category
  if (suggestedProds.length < 3) {
    const sameCat = state.products.filter(p => p.category_id === activeProduct.category_id && p.product_id !== activeProduct.product_id);
    suggestedProds = [...suggestedProds, ...sameCat].slice(0, 3);
  }

  if (suggestedProds.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted); font-size:13px;">No suggestions available</p>';
    return;
  }

  suggestedProds.forEach(p => {
    const card = document.createElement('div');
    card.className = 'suggestion-card glass-panel';
    card.innerHTML = `
      <img src="${p.image_url}" alt="${p.product_name}" class="suggestion-img">
      <div class="suggestion-details">
        <h5 class="suggestion-name">${p.product_name}</h5>
        <span class="suggestion-price">$${p.price.toFixed(2)}</span>
      </div>
    `;

    card.addEventListener('click', () => {
      // Switch detail modal to selected suggestion
      showProductDetailModal(p.product_id);
    });

    container.appendChild(card);
  });
}

// Render Review system in product modal
function renderReviewsList(product) {
  const container = document.getElementById('detail-reviews-list');
  container.innerHTML = '';

  const reviews = product.reviews || [];

  if (reviews.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted); font-size:14px; text-align:center; padding:16px 0;">No reviews yet. Be the first to review this product!</p>';
    document.getElementById('reviews-avg-rating').innerText = `No ratings`;
    return;
  }

  document.getElementById('reviews-avg-rating').innerText = `★ ${product.rating} (${reviews.length} ${reviews.length === 1 ? 'Review' : 'Reviews'})`;

  reviews.forEach(r => {
    const item = document.createElement('div');
    item.className = 'review-item';
    
    let stars = '';
    for (let i = 1; i <= 5; i++) {
      stars += i <= Math.round(r.rating) ? '★' : '☆';
    }

    item.innerHTML = `
      <div class="review-user-row">
        <span class="review-user">${r.user}</span>
        <span style="color:var(--accent); font-weight:700;">${stars}</span>
      </div>
      <p class="review-comment">${r.comment}</p>
    `;
    container.appendChild(item);
  });
}

// Handle Review Submission
async function handleSubmitReview() {
  if (!state.user) {
    alert('Please log in to submit a review.');
    return;
  }
  const commentText = document.getElementById('new-review-text').value.trim();
  if (!commentText) {
    alert('Please write a review comment.');
    return;
  }

  const reviewObj = {
    user: state.user.name,
    comment: commentText,
    rating: state.newReviewRating
  };

  try {
    const updatedProd = await api.submitReview(currentModalProductId, reviewObj);
    
    // Refresh product details modal
    // Update local state products list first
    const idx = state.products.findIndex(p => p.product_id === currentModalProductId);
    if (idx !== -1) {
      state.products[idx] = updatedProd;
    }

    // Clear textarea
    document.getElementById('new-review-text').value = '';
    
    // Refresh UI
    showProductDetailModal(currentModalProductId);
    renderProductGrid();

  } catch (err) {
    alert('Error submitting review');
  }
}

// --- ADMIN DASHBOARD ---
async function renderAdminDashboard() {
  try {
    const stats = await api.adminGetDashboard();

    // Set stat values
    document.getElementById('stat-total-orders').innerText = stats.totalOrders;
    document.getElementById('stat-total-revenue').innerText = `$${stats.totalRevenue.toFixed(2)}`;
    document.getElementById('stat-total-customers').innerText = stats.totalCustomers;
    document.getElementById('stat-low-stock').innerText = stats.lowStockProducts;

    // Render SVG Charts & Table data based on active tab
    renderAdminTabContent(stats);

  } catch (err) {
    console.error('Error fetching admin dashboard stats:', err);
  }
}

function renderAdminTabContent(stats) {
  const analyticsTab = document.getElementById('admin-tab-analytics');
  const inventoryTab = document.getElementById('admin-tab-inventory');
  const ordersTab = document.getElementById('admin-tab-orders');
  const customersTab = document.getElementById('admin-tab-customers');

  // Hide all admin tabs
  analyticsTab.style.display = 'none';
  inventoryTab.style.display = 'none';
  ordersTab.style.display = 'none';
  customersTab.style.display = 'none';

  // Show active tab
  if (state.activeAdminTab === 'analytics') {
    analyticsTab.style.display = 'block';
    renderCategorySalesChart(stats.salesByCategory);
    renderRecentOrdersList(stats.recentOrders);
  } else if (state.activeAdminTab === 'inventory') {
    inventoryTab.style.display = 'block';
    renderAdminInventoryTable();
  } else if (state.activeAdminTab === 'orders') {
    ordersTab.style.display = 'block';
    renderAdminOrdersTable();
  } else if (state.activeAdminTab === 'customers') {
    customersTab.style.display = 'block';
    renderAdminCustomersTable();
  }
}

// Render Category Sales SVG Chart
function renderCategorySalesChart(salesData) {
  const container = document.getElementById('category-chart-container');
  container.innerHTML = '';

  const categories = Object.keys(salesData);
  const salesValues = Object.values(salesData);

  if (categories.length === 0) {
    container.innerHTML = '<span style="color:var(--text-muted);">No sales data available yet.</span>';
    return;
  }

  const maxVal = Math.max(...salesValues, 10); // Avoid dividing by 0

  // Draw a clean SVG Bar Chart
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "svg-chart");
  svg.setAttribute("viewBox", "0 0 500 220");

  // Draw axis lines
  const axisX = document.createElementNS(svgNS, "line");
  axisX.setAttribute("x1", "50");
  axisX.setAttribute("y1", "180");
  axisX.setAttribute("x2", "480");
  axisX.setAttribute("y2", "180");
  axisX.setAttribute("class", "chart-axis");
  axisX.setAttribute("stroke", "var(--glass-border)");
  svg.appendChild(axisX);

  const axisY = document.createElementNS(svgNS, "line");
  axisY.setAttribute("x1", "50");
  axisY.setAttribute("y1", "20");
  axisY.setAttribute("x2", "50");
  axisY.setAttribute("y2", "180");
  axisY.setAttribute("class", "chart-axis");
  axisY.setAttribute("stroke", "var(--glass-border)");
  svg.appendChild(axisY);

  // Render 5 labels on Y Axis
  for (let i = 0; i <= 4; i++) {
    const yVal = (maxVal * i / 4).toFixed(0);
    const yPos = 180 - (160 * i / 4);
    
    const text = document.createElementNS(svgNS, "text");
    text.setAttribute("x", "15");
    text.setAttribute("y", yPos + 4);
    text.setAttribute("class", "chart-text");
    text.style.textAnchor = "start";
    text.textContent = `$${yVal}`;
    svg.appendChild(text);
  }

  // Draw bars
  const widthPerBar = 380 / categories.length;
  categories.forEach((cat, idx) => {
    const salesAmt = salesData[cat];
    const barHeight = (salesAmt / maxVal) * 150;
    const xPos = 65 + (idx * widthPerBar);
    const yPos = 180 - barHeight;

    // Bar
    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", xPos);
    rect.setAttribute("y", yPos);
    rect.setAttribute("width", widthPerBar * 0.6);
    rect.setAttribute("height", barHeight);
    rect.setAttribute("rx", "4");
    rect.setAttribute("class", "chart-bar");
    
    // Tooltip title
    const title = document.createElementNS(svgNS, "title");
    title.textContent = `${cat}: $${salesAmt.toFixed(2)}`;
    rect.appendChild(title);
    
    svg.appendChild(rect);

    // Label on X axis
    const text = document.createElementNS(svgNS, "text");
    text.setAttribute("x", xPos + (widthPerBar * 0.3));
    text.setAttribute("y", "195");
    text.setAttribute("class", "chart-text");
    text.style.textAnchor = "middle";
    text.style.fontSize = "8px";
    // Shorten category label if too long
    const shortLabel = cat.length > 8 ? cat.substring(0, 7) + '..' : cat;
    text.textContent = shortLabel;
    
    // Add title on text label too
    const textTitle = document.createElementNS(svgNS, "title");
    textTitle.textContent = cat;
    text.appendChild(textTitle);

    svg.appendChild(text);
  });

  container.appendChild(svg);
}

// Render Recent Orders list in Analytics
function renderRecentOrdersList(recentOrders) {
  const container = document.getElementById('recent-orders-list-container');
  container.innerHTML = '';

  if (recentOrders.length === 0) {
    container.innerHTML = '<span style="color:var(--text-muted); font-size:14px; text-align:center; padding:30px;">No orders placed yet.</span>';
    return;
  }

  recentOrders.forEach(o => {
    const div = document.createElement('div');
    div.style = 'display:flex; justify-content:space-between; align-items:center; padding:12px; border:1px solid var(--glass-border); border-radius:var(--radius-md); background:var(--bg-secondary); font-size:13px;';
    div.innerHTML = `
      <div>
        <strong>Order #${o.order_id}</strong>
        <div style="color:var(--text-muted); font-size:11px;">Customer: ${o.customer_name}</div>
      </div>
      <div style="text-align:right;">
        <span style="font-weight:700; color:var(--primary);">$${o.total_amount.toFixed(2)}</span>
        <div style="font-size:11px; color:var(--text-secondary);">${o.delivery_status}</div>
      </div>
    `;
    container.appendChild(div);
  });
}

// Render Admin Inventory Table
function renderAdminInventoryTable() {
  const tbody = document.getElementById('admin-inventory-table-body');
  tbody.innerHTML = '';

  state.products.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.product_id}</td>
      <td><strong>${p.product_name}</strong></td>
      <td>${p.brand}</td>
      <td>$${p.price.toFixed(2)}</td>
      <td>
        <span style="font-weight:600; color:${p.stock_quantity < 10 ? 'var(--danger)' : 'inherit'}">
          ${p.stock_quantity}
        </span>
      </td>
      <td>${p.weight}</td>
      <td>
        <div class="table-actions">
          <button class="btn-icon edit-prod-trigger" data-id="${p.product_id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
          </button>
          <button class="btn-icon danger delete-prod-trigger" data-id="${p.product_id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
          </button>
        </div>
      </td>
    `;

    tr.querySelector('.edit-prod-trigger').addEventListener('click', () => showAdminProductModal(p.product_id));
    tr.querySelector('.delete-prod-trigger').addEventListener('click', () => handleDeleteProduct(p.product_id));

    tbody.appendChild(tr);
  });
}

// Render Admin Orders Table
async function renderAdminOrdersTable() {
  const tbody = document.getElementById('admin-orders-table-body');
  tbody.innerHTML = '';

  try {
    const orders = await api.getOrders(); // Fetch all orders
    orders.forEach(o => {
      const dateStr = new Date(o.order_date).toLocaleDateString();
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>#${o.order_id}</td>
        <td><strong>${o.customer_name || 'Guest'}</strong></td>
        <td>${dateStr}</td>
        <td>$${o.total_amount.toFixed(2)}</td>
        <td>
          <select class="filter-select pay-status-select" data-id="${o.order_id}">
            <option value="Paid" ${o.payment_status === 'Paid' ? 'selected' : ''}>Paid</option>
            <option value="Pending" ${o.payment_status === 'Pending' ? 'selected' : ''}>Pending</option>
          </select>
        </td>
        <td>
          <select class="filter-select del-status-select" data-id="${o.order_id}">
            <option value="Placed" ${o.delivery_status === 'Placed' ? 'selected' : ''}>Placed</option>
            <option value="Packed" ${o.delivery_status === 'Packed' ? 'selected' : ''}>Packed</option>
            <option value="Shipped" ${o.delivery_status === 'Shipped' ? 'selected' : ''}>Out for Delivery</option>
            <option value="Delivered" ${o.delivery_status === 'Delivered' ? 'selected' : ''}>Delivered</option>
          </select>
        </td>
        <td>
          <button class="btn-primary view-details-trigger" data-id="${o.order_id}" style="padding:6px 12px; font-size:11px;">View Details</button>
        </td>
      `;

      // Status change listeners
      tr.querySelector('.pay-status-select').addEventListener('change', (e) => {
        handleUpdateOrderStatus(o.order_id, null, e.target.value);
      });
      tr.querySelector('.del-status-select').addEventListener('change', (e) => {
        handleUpdateOrderStatus(o.order_id, e.target.value, null);
      });
      tr.querySelector('.view-details-trigger').addEventListener('click', () => {
        state.trackedOrderId = o.order_id;
        setView('tracking');
      });

      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error('Error fetching admin orders list:', err);
  }
}

// Update Order status in table
async function handleUpdateOrderStatus(orderId, delStatus, payStatus) {
  try {
    const details = await api.getOrderDetails(orderId);
    const updatedDel = delStatus || details.order.delivery_status;
    const updatedPay = payStatus || details.order.payment_status;
    
    await api.updateOrderStatus(orderId, updatedDel, updatedPay);
    renderAdminDashboard(); // Refresh metrics
  } catch (err) {
    alert('Error updating order status');
  }
}

// Render Admin Customers Table
async function renderAdminCustomersTable() {
  const tbody = document.getElementById('admin-customers-table-body');
  tbody.innerHTML = '';

  try {
    // In server mode, we don't have a direct /api/customers endpoint.
    // For simplicity, we query local database or render seeded lists.
    let customersList = [];
    if (USE_LOCAL_DB) {
      customersList = localDB.getCustomers();
    } else {
      // Fetch users from server (we fetch database customer records if mock has it)
      const res = await fetch('/api/orders'); // Fetching order histories contains some customer data
      // For server mode, we will fall back to local storage list since it is client demo, or query if available.
      customersList = JSON.parse(localStorage.getItem('fm_customers')) || [];
    }

    customersList.forEach(c => {
      const regDate = new Date(c.created_at || new Date()).toLocaleDateString();
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${c.customer_id}</td>
        <td><strong>${c.name}</strong></td>
        <td>${c.email}</td>
        <td>${c.phone_number}</td>
        <td>${c.city || '-'}${c.state ? ', ' + c.state : ''}</td>
        <td>${regDate}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error('Error rendering admin customers:', err);
  }
}

// Show modal to add or edit product
function showAdminProductModal(productId = null) {
  const categorySelect = document.getElementById('admin-prod-category');
  categorySelect.innerHTML = '';
  state.categories.forEach(cat => {
    categorySelect.innerHTML += `<option value="${cat.category_id}">${cat.category_name}</option>`;
  });

  if (productId) {
    // Edit Mode
    const product = state.products.find(p => p.product_id === productId);
    if (!product) return;
    document.getElementById('admin-product-modal-title').innerText = 'Edit Product';
    document.getElementById('admin-prod-id').value = product.product_id;
    document.getElementById('admin-prod-name').value = product.product_name;
    document.getElementById('admin-prod-category').value = product.category_id;
    document.getElementById('admin-prod-brand').value = product.brand;
    document.getElementById('admin-prod-price').value = product.price;
    document.getElementById('admin-prod-stock').value = product.stock_quantity;
    document.getElementById('admin-prod-weight').value = product.weight;
    document.getElementById('admin-prod-expiry').value = product.expiry_date || '';
    document.getElementById('admin-prod-image').value = product.image_url;
    document.getElementById('admin-prod-desc').value = product.description;
  } else {
    // Add Mode
    document.getElementById('admin-product-modal-title').innerText = 'Add New Product';
    document.getElementById('admin-product-form').reset();
    document.getElementById('admin-prod-id').value = '';
  }

  toggleOverlay('admin-product-modal', true);
}

// Handle Add/Edit Form Submit
async function handleAdminProductSubmit(e) {
  e.preventDefault();
  const prodId = document.getElementById('admin-prod-id').value;
  const productData = {
    product_name: document.getElementById('admin-prod-name').value,
    category_id: Number(document.getElementById('admin-prod-category').value),
    brand: document.getElementById('admin-prod-brand').value,
    price: parseFloat(document.getElementById('admin-prod-price').value),
    stock_quantity: parseInt(document.getElementById('admin-prod-stock').value),
    weight: document.getElementById('admin-prod-weight').value,
    expiry_date: document.getElementById('admin-prod-expiry').value,
    image_url: document.getElementById('admin-prod-image').value,
    description: document.getElementById('admin-prod-desc').value
  };

  try {
    if (prodId) {
      // Edit
      await api.adminUpdateProduct(prodId, productData);
    } else {
      // Add
      await api.adminAddProduct(productData);
    }
    
    // Close & Refresh
    toggleOverlay('admin-product-modal', false);
    await fetchCatalogData();
    renderAdminDashboard();
  } catch (err) {
    alert('Error saving product: ' + err.message);
  }
}

// Delete product
async function handleDeleteProduct(productId) {
  if (!confirm('Are you sure you want to delete this product from inventory?')) return;
  try {
    await api.adminDeleteProduct(productId);
    await fetchCatalogData();
    renderAdminDashboard();
  } catch (err) {
    alert('Error deleting product');
  }
}

// --- USER AUTHENTICATION HANDLERS ---
// Sign in Form submit
async function handleLoginSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  try {
    const user = await api.login(email, password);
    state.user = user;
    localStorage.setItem('freshmart-user', JSON.stringify(user));
    localStorage.removeItem('freshmart-explicit-logout');
    
    toggleOverlay('auth-modal', false);
    updateUserUI();
    await fetchCartData();
    renderProductGrid();

  } catch (err) {
    alert(err.message || 'Login failed');
  }
}

// Register Form submit
async function handleRegisterSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('register-name').value.trim();
  const phone = document.getElementById('register-phone').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;

  try {
    const user = await api.register(name, email, password, phone);
    state.user = user;
    localStorage.setItem('freshmart-user', JSON.stringify(user));
    localStorage.removeItem('freshmart-explicit-logout');

    // Save customer locally to facilitate login Offline
    if (USE_LOCAL_DB) {
      // Already handled inside localDB.registerCustomer
    } else {
      const offlineList = JSON.parse(localStorage.getItem('fm_customers')) || [];
      offlineList.push({ ...user, password });
      localStorage.setItem('fm_customers', JSON.stringify(offlineList));
    }
    
    toggleOverlay('auth-modal', false);
    updateUserUI();
    await fetchCartData();
    renderProductGrid();

  } catch (err) {
    alert(err.message || 'Registration failed');
  }
}

// Logout user
function handleLogout() {
  state.user = null;
  state.cart = [];
  localStorage.removeItem('freshmart-user');
  localStorage.setItem('freshmart-explicit-logout', 'true');
  updateUserUI();
  updateHeaderBadges();
  setView('catalog');
}

// Refresh Profile details in UI header
function updateUserUI() {
  const authBtn = document.getElementById('auth-btn');
  const userTrigger = document.getElementById('user-profile-trigger');
  const displayName = document.getElementById('user-display-name');
  const avatar = document.getElementById('user-avatar');

  if (state.user) {
    authBtn.style.display = 'none';
    userTrigger.style.display = 'flex';
    displayName.innerText = state.user.name;
    avatar.innerText = state.user.name.charAt(0).toUpperCase();

    // Check if user is Admin, add Admin Mode option to User Menu Dropdown
    addAdminMenuOption();
  } else {
    authBtn.style.display = 'block';
    userTrigger.style.display = 'none';
    removeAdminMenuOption();
  }
}

// Admin Panel Toggle Menu
function addAdminMenuOption() {
  let dropdown = document.getElementById('user-dropdown-menu');
  if (!dropdown) {
    dropdown = document.createElement('div');
    dropdown.id = 'user-dropdown-menu';
    dropdown.style = 'position:absolute; top:90px; right:24px; padding:12px; width:200px; display:none; flex-direction:column; gap:8px; z-index:101; border-radius:var(--radius-md); box-shadow:var(--shadow-md);';
    dropdown.className = 'glass-panel';
    
    const isAdmin = state.user && state.user.email === 'admin@freshmart.com';
    let adminBtnHTML = '';
    if (isAdmin) {
      adminBtnHTML = `<button id="dropdown-admin-btn" style="text-align:left; padding:8px 12px; border-radius:var(--radius-sm); font-weight:600; color:var(--primary);">Admin Panel</button>`;
    }

    dropdown.innerHTML = `
      ${adminBtnHTML}
      <button id="dropdown-orders-btn" style="text-align:left; padding:8px 12px; border-radius:var(--radius-sm); font-weight:500;">My Orders</button>
      <button id="dropdown-logout-btn" style="text-align:left; padding:8px 12px; border-radius:var(--radius-sm); color:var(--danger); font-weight:600;">Sign Out</button>
    `;

    document.body.appendChild(dropdown);

    // Bind dropdown click handlers
    if (isAdmin) {
      document.getElementById('dropdown-admin-btn').addEventListener('click', () => {
        dropdown.style.display = 'none';
        setView('admin');
      });
    }

    document.getElementById('dropdown-orders-btn').addEventListener('click', async () => {
      dropdown.style.display = 'none';
      // If client has order, show the most recent order or detail catalog
      const orders = await api.getOrders(state.user.customer_id);
      if (orders.length > 0) {
        state.trackedOrderId = orders[orders.length - 1].order_id;
        setView('tracking');
      } else {
        alert('You have no order history yet.');
      }
    });

    document.getElementById('dropdown-logout-btn').addEventListener('click', () => {
      dropdown.style.display = 'none';
      handleLogout();
    });
  }

  // Toggle dropdown on profile click
  document.getElementById('user-profile-trigger').onclick = (e) => {
    e.stopPropagation();
    const isShowing = dropdown.style.display === 'flex';
    dropdown.style.display = isShowing ? 'none' : 'flex';
  };

  // Close dropdown on body click
  document.addEventListener('click', () => {
    dropdown.style.display = 'none';
  });
}

function removeAdminMenuOption() {
  const dropdown = document.getElementById('user-dropdown-menu');
  if (dropdown) {
    dropdown.remove();
  }
  document.getElementById('user-profile-trigger').onclick = null;
}

// --- COUPON CODES MANAGER ---
function handleApplyCoupon() {
  const code = document.getElementById('coupon-input').value.trim().toUpperCase();
  if (!code) {
    alert('Please enter a coupon code.');
    return;
  }

  if (COUPONS[code] !== undefined) {
    state.couponCode = code;
    alert(`Coupon code "${code}" applied successfully!`);
    renderCartPanel();
    renderCheckoutSummary();
  } else {
    alert('Invalid coupon code.');
    state.couponCode = null;
    renderCartPanel();
    renderCheckoutSummary();
  }
}

// --- SYSTEM UTILITY & EVENT BINDINGS ---
function setTheme(themeName) {
  state.theme = themeName;
  document.documentElement.setAttribute('data-theme', themeName);
  localStorage.setItem('freshmart-theme', themeName);

  // Update theme icons toggle
  const sunIcon = document.getElementById('theme-sun');
  const moonIcon = document.getElementById('theme-moon');
  if (themeName === 'dark') {
    sunIcon.style.display = 'block';
    moonIcon.style.display = 'none';
  } else {
    sunIcon.style.display = 'none';
    moonIcon.style.display = 'block';
  }
}

function toggleOverlay(id, show) {
  const panel = document.getElementById(id);
  const backdrop = document.getElementById(id.replace('-panel', '-backdrop').replace('-modal', '-backdrop'));
  if (show) {
    panel.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
  } else {
    panel.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
  }
}

function bindEvents() {
  // Theme Toggle
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    setTheme(state.theme === 'light' ? 'dark' : 'light');
  });

  // Logo navigation home
  document.getElementById('nav-logo').addEventListener('click', (e) => {
    e.preventDefault();
    state.currentCategory = 'all';
    state.searchQuery = '';
    document.getElementById('search-input').value = '';
    document.getElementById('catalog-section-title').innerText = 'All Products';
    document.querySelectorAll('#category-sidebar-list .category-item').forEach(li => {
      li.classList.remove('active');
      if (li.firstChild.getAttribute('data-category') === 'all') li.classList.add('active');
    });
    setView('catalog');
  });

  // Hero Shop CTA
  document.getElementById('hero-cta-btn').addEventListener('click', () => {
    const mainCatalog = document.getElementById('main-catalog-view');
    mainCatalog.scrollIntoView({ behavior: 'smooth' });
  });

  // Cart Side Panel Toggle
  document.getElementById('cart-toggle-btn').addEventListener('click', () => toggleOverlay('cart-panel', true));
  document.getElementById('cart-close-btn').addEventListener('click', () => toggleOverlay('cart-panel', false));
  document.getElementById('cart-backdrop').addEventListener('click', () => toggleOverlay('cart-panel', false));

  // Wishlist Side Panel Toggle
  document.getElementById('wishlist-toggle-btn').addEventListener('click', () => {
    renderWishlistPanel();
    toggleOverlay('wishlist-panel', true);
  });
  document.getElementById('wishlist-close-btn').addEventListener('click', () => toggleOverlay('wishlist-panel', false));
  document.getElementById('wishlist-backdrop').addEventListener('click', () => toggleOverlay('wishlist-panel', false));

  // Auth Modal Toggle
  document.getElementById('auth-btn').addEventListener('click', () => toggleOverlay('auth-modal', true));
  document.getElementById('auth-close-btn').addEventListener('click', () => toggleOverlay('auth-modal', false));
  document.getElementById('auth-backdrop').addEventListener('click', () => toggleOverlay('auth-modal', false));

  // Product Detail Close
  document.getElementById('product-detail-close-btn').addEventListener('click', () => toggleOverlay('product-detail-modal', false));
  document.getElementById('product-detail-backdrop').addEventListener('click', () => toggleOverlay('product-detail-modal', false));

  // Live Search Bar
  document.getElementById('search-input').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    // Debounce product rendering for performance
    renderProductGrid();
  });

  // Sorting Catalog Selector
  document.getElementById('sort-select').addEventListener('change', (e) => {
    state.currentSort = e.target.value;
    renderProductGrid();
  });

  // Coupon Apply
  document.getElementById('apply-coupon-btn').addEventListener('click', handleApplyCoupon);

  // Cart Checkout Proceed Action
  document.getElementById('cart-proceed-btn').addEventListener('click', () => {
    if (state.cart.length === 0) return;
    if (!state.user) {
      toggleOverlay('cart-panel', false);
      toggleOverlay('auth-modal', true);
      return;
    }
    setView('checkout');
  });

  // Toggle between Login/Registration fields
  document.getElementById('toggle-to-register').addEventListener('click', () => {
    document.getElementById('auth-modal-title').innerText = 'Register Account';
    document.getElementById('login-form-container').style.display = 'none';
    document.getElementById('register-form-container').style.display = 'block';
  });

  document.getElementById('toggle-to-login').addEventListener('click', () => {
    document.getElementById('auth-modal-title').innerText = 'Sign In';
    document.getElementById('login-form-container').style.display = 'block';
    document.getElementById('register-form-container').style.display = 'none';
  });

  // Auth Form submissions
  document.getElementById('login-form').addEventListener('submit', handleLoginSubmit);
  document.getElementById('register-form').addEventListener('submit', handleRegisterSubmit);

  // Detail Modal Add To Cart Actions
  document.getElementById('modal-qty-minus').addEventListener('click', () => {
    const valEl = document.getElementById('modal-qty-val');
    let qty = Number(valEl.innerText);
    if (qty > 1) valEl.innerText = qty - 1;
  });
  document.getElementById('modal-qty-plus').addEventListener('click', () => {
    const valEl = document.getElementById('modal-qty-val');
    const product = state.products.find(p => p.product_id === currentModalProductId);
    let qty = Number(valEl.innerText);
    if (product && qty < product.stock_quantity) valEl.innerText = qty + 1;
  });
  document.getElementById('modal-add-to-cart-btn').addEventListener('click', () => {
    const qty = Number(document.getElementById('modal-qty-val').innerText);
    handleAddToCart(currentModalProductId, qty);
    toggleOverlay('product-detail-modal', false);
  });

  // Review Stars Rating Selector
  document.querySelectorAll('#new-review-rating-stars .rating-star-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const selectedRating = Number(btn.getAttribute('data-rating'));
      state.newReviewRating = selectedRating;
      
      // Update star classes
      document.querySelectorAll('#new-review-rating-stars .rating-star-btn').forEach(star => {
        const starRating = Number(star.getAttribute('data-rating'));
        if (starRating <= selectedRating) {
          star.classList.add('active');
        } else {
          star.classList.remove('active');
        }
      });
    });
  });

  // Submit Review Action
  document.getElementById('submit-review-btn').addEventListener('click', handleSubmitReview);

  // Payment method selection cards
  document.querySelectorAll('.payment-option').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.payment-option').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
    });
  });

  // Place Order CTA
  document.getElementById('place-order-btn').addEventListener('click', handlePlaceOrder);

  // Success Modal track order CTA
  document.getElementById('success-track-btn').addEventListener('click', () => {
    toggleOverlay('success-modal', false);
    setView('tracking');
  });

  // Tracking page "Continue Shopping" CTA
  document.getElementById('track-back-to-catalog').addEventListener('click', () => {
    setView('catalog');
  });

  // Admin Sidebar Nav Toggles
  const adminTabs = ['analytics', 'inventory', 'orders', 'customers'];
  adminTabs.forEach(tab => {
    document.getElementById(`admin-nav-${tab}`).addEventListener('click', () => {
      adminTabs.forEach(t => document.getElementById(`admin-nav-${t}`).classList.remove('active'));
      document.getElementById(`admin-nav-${tab}`).classList.add('active');
      state.activeAdminTab = tab;
      renderAdminDashboard();
    });
  });

  // Admin Exit
  document.getElementById('admin-exit-btn').addEventListener('click', () => setView('catalog'));

  // Admin inventory Add Product Modal button
  document.getElementById('admin-add-product-btn').addEventListener('click', () => showAdminProductModal(null));
  document.getElementById('admin-product-close-btn').addEventListener('click', () => toggleOverlay('admin-product-modal', false));

  // Admin Add/Edit Form submit
  document.getElementById('admin-product-form').addEventListener('submit', handleAdminProductSubmit);
}

// Start application on load
window.addEventListener('DOMContentLoaded', initApp);
