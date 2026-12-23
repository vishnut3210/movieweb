const User = require('../models/User');
const Movie = require('../models/Movie');
const Theatre = require('../models/Theatre');
const Show = require('../models/Show');
const SnackItem = require('../models/SnackItem');
const Review = require('../models/Review');

// Real 2026 Telugu theatrical releases & official posters downloaded locally to client/public/posters/
const SEED_MOVIES = [
  // =============================================
  // 8 REAL TELUGU MOVIES — NOW SHOWING (Dec 2026)
  // =============================================
  {
    title: 'Dada',
    titleTelugu: 'దాదా',
    slug: 'dada',
    tagline: 'The King of Chaos returns',
    description:
      'Set against the backdrop of 1980s Mumbai, Deva—feared as "Dada"—resurfaces to reclaim his territory and protect his family from a ruthless corporate criminal syndicate. Starring Nandamuri Balakrishna, Manchu Manoj, and Kajal Aggarwal, directed by Gopichand Malineni with music by S. Thaman.',
    genre: ['Action', 'Drama'],
    language: 'Telugu',
    durationMinutes: 158,
    certificate: 'UA',
    formats: ['IMAX 3D', '2D'],
    rating: 9.1,
    releaseDate: new Date('2026-12-24'),
    status: 'now_showing',
    posterUrl: '/posters/dada.jpg',
    director: 'Gopichand Malineni',
    cast: [
      { name: 'Nandamuri Balakrishna', role: 'Deva / Dada' },
      { name: 'Manchu Manoj', role: 'Ajay Vardhan Kalinga' },
      { name: 'Kajal Aggarwal', role: 'Suryadevara Nandini Varma' },
      { name: 'P. Samuthirakani', role: 'Supporting Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Dada+2026+Balakrishna+official+trailer',
    motif: 'waves',
    accentColor: '#FF2A1A',
  },
  {
    title: 'Vrushakarma',
    titleTelugu: 'వృషకర్మ',
    slug: 'vrushakarma',
    tagline: 'Where myth meets supernatural mystery',
    description:
      'A gripping supernatural mystery thriller directed by Karthik Varma Dandu from a story penned by Sukumar. Produced by Sri Venkateswara Cine Chitra and Sukumar Writings, blending folklore, suspense, and breathtaking visuals.',
    genre: ['Thriller', 'Mystery'],
    language: 'Telugu',
    durationMinutes: 146,
    certificate: 'UA',
    formats: ['IMAX 3D', '3D', '2D'],
    rating: 8.9,
    releaseDate: new Date('2026-12-11'),
    status: 'now_showing',
    posterUrl: '/posters/vrushakarma.jpg',
    director: 'Karthik Varma Dandu',
    cast: [
      { name: 'Naga Chaitanya', role: 'Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Vrushakarma+Telugu+official+trailer',
    motif: 'beam',
    accentColor: '#FF2A1A',
  },
  {
    title: 'Peddi',
    titleTelugu: 'పెద్ది',
    slug: 'peddi',
    tagline: 'One village. One legend. Unstoppable fire.',
    description:
      'An electrifying Telugu sports action drama written and directed by Buchi Babu Sana, starring Ram Charan in the titular role alongside Shiva Rajkumar, Janhvi Kapoor, and Jagapathi Babu. Presented by Mythri Movie Makers and Sukumar Writings.',
    genre: ['Action', 'Drama'],
    language: 'Telugu',
    durationMinutes: 164,
    certificate: 'UA',
    formats: ['IMAX 3D', '2D'],
    rating: 9.2,
    releaseDate: new Date('2026-03-27'),
    status: 'now_showing',
    posterUrl: '/posters/peddi.jpg',
    director: 'Buchi Babu Sana',
    cast: [
      { name: 'Ram Charan', role: 'Peddi' },
      { name: 'Shiva Rajkumar', role: 'Key Role' },
      { name: 'Janhvi Kapoor', role: 'Female Lead' },
      { name: 'Jagapathi Babu', role: 'Supporting Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Peddi+Ram+Charan+official+trailer',
    motif: 'diamond',
    accentColor: '#FFB347',
  },
  {
    title: 'Irumudi',
    titleTelugu: 'ఇరుముడి',
    slug: 'irumudi',
    tagline: 'A sacred journey. A deadly reckoning.',
    description:
      'A high-tension Telugu action thriller written and directed by Shiva Nirvana and produced by Mythri Movie Makers, starring Ravi Teja, Priya Bhavani Shankar, Sai Kumar, and Baby Nakshathra.',
    genre: ['Action', 'Thriller'],
    language: 'Telugu',
    durationMinutes: 149,
    certificate: 'UA',
    formats: ['2D', 'IMAX 3D'],
    rating: 8.8,
    releaseDate: new Date('2026-08-14'),
    status: 'now_showing',
    posterUrl: '/posters/irumudi.jpg',
    director: 'Shiva Nirvana',
    cast: [
      { name: 'Ravi Teja', role: 'Lead' },
      { name: 'Priya Bhavani Shankar', role: 'Female Lead' },
      { name: 'Sai Kumar', role: 'Supporting Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Irumudi+Ravi+Teja+official+trailer',
    motif: 'horizon',
    accentColor: '#FF3D2E',
  },
  {
    title: 'The Paradise',
    titleTelugu: 'ది ప్యారడైజ్',
    slug: 'the-paradise',
    tagline: 'No mercy. Only survival.',
    description:
      'A raw, visceral Telugu action film directed by Srikanth Odela and produced by SLV Cinemas and IVY Entertainment, starring Nani, Mohan Babu, and Kayadu Lohar.',
    genre: ['Action', 'Crime'],
    language: 'Telugu',
    durationMinutes: 156,
    certificate: 'A',
    formats: ['IMAX 3D', '2D'],
    rating: 8.9,
    releaseDate: new Date('2026-09-25'),
    status: 'now_showing',
    posterUrl: '/posters/the-paradise.jpg',
    director: 'Srikanth Odela',
    cast: [
      { name: 'Nani', role: 'Lead' },
      { name: 'Mohan Babu', role: 'Key Role' },
      { name: 'Kayadu Lohar', role: 'Female Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=The+Paradise+Nani+Srikanth+Odela+trailer',
    motif: 'lines',
    accentColor: '#FF2A1A',
  },
  {
    title: 'The RajaSaab',
    titleTelugu: 'ది రాజాసాబ్',
    slug: 'the-rajasaab',
    tagline: 'Royal mischief meets supernatural chaos',
    description:
      'A grand fantasy horror-comedy written and directed by Maruthi, starring Prabhas alongside Sanjay Dutt, Nidhhi Agerwal, Malavika Mohanan, Riddhi Kumar, and Zarina Wahab under People Media Factory.',
    genre: ['Fantasy', 'Comedy'],
    language: 'Telugu',
    durationMinutes: 152,
    certificate: 'UA',
    formats: ['IMAX 3D', '3D', '2D'],
    rating: 8.5,
    releaseDate: new Date('2026-01-09'),
    status: 'now_showing',
    posterUrl: '/posters/the-rajasaab.jpg',
    director: 'Maruthi',
    cast: [
      { name: 'Prabhas', role: 'Raja Saab' },
      { name: 'Sanjay Dutt', role: 'Key Role' },
      { name: 'Nidhhi Agerwal', role: 'Female Lead' },
      { name: 'Malavika Mohanan', role: 'Female Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=The+RajaSaab+Prabhas+official+trailer',
    motif: 'eclipse',
    accentColor: '#FFB347',
  },
  {
    title: 'Ustaad Bhagat Singh',
    titleTelugu: 'ఉస్తాద్ భగత్ సింగ్',
    slug: 'ustaad-bhagat-singh',
    tagline: 'When style meets thunder',
    description:
      'A mass Telugu action-comedy directed by Harish Shankar and produced by Mythri Movie Makers, featuring Pawan Kalyan in the titular role with Raashii Khanna, Sreeleela, R. Parthiban, and K. S. Ravikumar.',
    genre: ['Action', 'Comedy'],
    language: 'Telugu',
    durationMinutes: 154,
    certificate: 'UA',
    formats: ['2D', 'IMAX 3D'],
    rating: 8.4,
    releaseDate: new Date('2026-03-19'),
    status: 'now_showing',
    posterUrl: '/posters/ustaad-bhagat-singh.jpg',
    director: 'Harish Shankar',
    cast: [
      { name: 'Pawan Kalyan', role: 'Bhagat Singh' },
      { name: 'Raashii Khanna', role: 'Female Lead' },
      { name: 'Sreeleela', role: 'Female Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Ustaad+Bhagat+Singh+official+trailer',
    motif: 'rings',
    accentColor: '#FF2A1A',
  },
  {
    title: 'Mana Shankara Vara Prasad Garu',
    titleTelugu: 'మన శంకర వరప్రసాద్ గారు',
    slug: 'mana-shankara-vara-prasad-garu',
    tagline: 'Family, duty, and unstoppable laughs',
    description:
      'Written and directed by Anil Ravipudi, this festive Telugu action-comedy stars Chiranjeevi as a national security officer protecting his estranged wife and children—co-starring Venkatesh, Nayanthara, and Catherine Tresa.',
    genre: ['Action', 'Comedy'],
    language: 'Telugu',
    durationMinutes: 151,
    certificate: 'UA',
    formats: ['2D'],
    rating: 8.7,
    releaseDate: new Date('2026-01-12'),
    status: 'now_showing',
    posterUrl: '/posters/mana-shankara-vara-prasad-garu.jpg',
    director: 'Anil Ravipudi',
    cast: [
      { name: 'Chiranjeevi', role: 'Shankara Vara Prasad' },
      { name: 'Venkatesh', role: 'Key Role' },
      { name: 'Nayanthara', role: 'Female Lead' },
      { name: 'Catherine Tresa', role: 'Supporting Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Mana+Shankara+Vara+Prasad+Garu+trailer',
    motif: 'pillars',
    accentColor: '#FFB347',
  },

  // =============================================
  // 4 REAL TELUGU COMING SOON / SPECIAL SPOTLIGHT RELEASES
  // =============================================
  {
    title: 'Maa Inti Bangaaram',
    titleTelugu: 'మా ఇంటి బంగారం',
    slug: 'maa-inti-bangaaram',
    tagline: 'Our home’s dearest firecracker',
    description:
      'Created by Raj Nidimoru, directed by B. V. Nandini Reddy, and produced under Tralala Moving Pictures. Starring Samantha Ruth Prabhu alongside Gulshan Devaiah and Diganth Manchale, with music by Santhosh Narayanan.',
    genre: ['Action', 'Comedy', 'Drama'],
    language: 'Telugu',
    durationMinutes: 138,
    certificate: 'UA',
    formats: ['2D'],
    rating: 8.6,
    releaseDate: new Date('2027-01-10'),
    status: 'coming_soon',
    posterUrl: '/posters/maa-inti-bangaaram.jpg',
    director: 'B. V. Nandini Reddy',
    cast: [
      { name: 'Samantha Ruth Prabhu', role: 'Lead' },
      { name: 'Gulshan Devaiah', role: 'Key Role' },
      { name: 'Diganth Manchale', role: 'Key Role' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Maa+Inti+Bangaaram+Samantha+trailer',
    motif: 'rings',
    accentColor: '#FFB347',
  },
  {
    title: 'Aakasamlo Oka Tara',
    titleTelugu: 'ఆకాశంలో ఒక తార',
    slug: 'aakasamlo-oka-tara',
    tagline: 'A star that lights the sky',
    description:
      'A heartfelt Telugu drama directed by Pavan Sadineni, co-written with Gunnam Gangaraju and Vasanth Jurru, exploring dreams, ambition, and the quiet magic of ordinary lives.',
    genre: ['Drama'],
    language: 'Telugu',
    durationMinutes: 142,
    certificate: 'U',
    formats: ['2D'],
    rating: 8.5,
    releaseDate: new Date('2027-01-14'),
    status: 'coming_soon',
    posterUrl: '/posters/aakasamlo-oka-tara.jpg',
    director: 'Pavan Sadineni',
    cast: [
      { name: 'Dulquer Salmaan', role: 'Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Aakasamlo+Oka+Tara+official+teaser',
    motif: 'eclipse',
    accentColor: '#FFB347',
  },
  {
    title: 'Anaganaga Oka Raju',
    titleTelugu: 'అనగనగా ఒక రాజు',
    slug: 'anaganaga-oka-raju',
    tagline: 'Once upon a hilarious royal wedding',
    description:
      'Directed by Maari and produced under Sithara Entertainments and Fortune Four Cinemas, this laugh-out-loud Telugu romantic comedy stars Naveen Polishetty in a riotous festive entertainer.',
    genre: ['Comedy', 'Romance'],
    language: 'Telugu',
    durationMinutes: 136,
    certificate: 'U',
    formats: ['2D'],
    rating: 8.4,
    releaseDate: new Date('2027-01-12'),
    status: 'coming_soon',
    posterUrl: '/posters/anaganaga-oka-raju.jpg',
    director: 'Maari',
    cast: [
      { name: 'Naveen Polishetty', role: 'Raju' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Anaganaga+Oka+Raju+official+trailer',
    motif: 'pillars',
    accentColor: '#FF5A1F',
  },
  {
    title: 'Dacoit: A Love Story',
    titleTelugu: 'డకాయిట్: ఏ లవ్ స్టోరీ',
    slug: 'dacoit-a-love-story',
    tagline: 'Love, betrayal, and vengeance',
    description:
      'Directed by Shaneil Deo and co-written with Adivi Sesh, produced by Annapurna Studios, this intense romantic action drama follows two estranged lovers drawn back together in a high-stakes heist.',
    genre: ['Action', 'Romance', 'Drama'],
    language: 'Telugu',
    durationMinutes: 144,
    certificate: 'UA',
    formats: ['2D', 'IMAX 3D'],
    rating: 8.6,
    releaseDate: new Date('2027-01-15'),
    status: 'coming_soon',
    posterUrl: '/posters/dacoit.jpg',
    director: 'Shaneil Deo',
    cast: [
      { name: 'Adivi Sesh', role: 'Lead' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Dacoit+A+Love+Story+Adivi+Sesh+trailer',
    motif: 'diamond',
    accentColor: '#FF2A1A',
  },

  // =============================================
  // Additional Hindi, Tamil & English titles for multi-language discovery
  // =============================================
  {
    title: 'Crimson Frequency',
    titleTelugu: 'క్రిమ్సన్ ఫ్రీక్వెన్సీ',
    slug: 'crimson-frequency',
    tagline: 'Tune in to the dark',
    description:
      'A late-night radio archivist discovers an encrypted broadcast predicting blackouts across Mumbai—and every message is recorded in her own missing brother’s voice.',
    genre: ['Thriller', 'Mystery'],
    language: 'Hindi',
    durationMinutes: 132,
    certificate: 'UA',
    formats: ['IMAX 3D', '2D'],
    rating: 8.3,
    releaseDate: new Date('2026-12-05'),
    status: 'now_showing',
    director: 'Rhea Sengupta',
    cast: [
      { name: 'Ananya Nair', role: 'Tara Deshmukh' },
      { name: 'Kabir Mehta', role: 'Inspector Verma' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Crimson+Frequency+trailer',
    motif: 'waves',
    accentColor: '#FF2A1A',
    isFictional: true,
  },
  {
    title: 'Marina Thunderbolt',
    titleTelugu: 'మెరీనా థండర్‌బోల్ట్',
    slug: 'marina-thunderbolt',
    tagline: 'Justice hits like a cyclone',
    description:
      'An upright harbor officer in Chennai battles a high-stakes maritime smuggling ring along the Bay of Bengal in this pulse-pounding Tamil action thriller.',
    genre: ['Action', 'Crime'],
    language: 'Tamil',
    durationMinutes: 151,
    certificate: 'UA',
    formats: ['IMAX 3D', '2D'],
    rating: 8.5,
    releaseDate: new Date('2026-12-10'),
    status: 'now_showing',
    director: 'Vetri Selvam',
    cast: [
      { name: 'Kathiravan M', role: 'ACP Surya' },
      { name: 'Nandhini K', role: 'Anitha' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Marina+Thunderbolt+trailer',
    motif: 'horizon',
    accentColor: '#FF2A1A',
    isFictional: true,
  },
  {
    title: 'Solar Drift',
    titleTelugu: 'సోలార్ డ్రిఫ్ట్',
    slug: 'solar-drift',
    tagline: 'Beyond the last orbit',
    description:
      'When a deep-space navigation beacon goes silent around a dying star, a veteran pilot and a rogue astrophysicist must cross an unstable plasma belt to bring home Earth’s last colony ship.',
    genre: ['Sci-Fi', 'Adventure'],
    language: 'English',
    durationMinutes: 148,
    certificate: 'UA',
    formats: ['IMAX 3D', '3D', '2D'],
    rating: 8.6,
    releaseDate: new Date('2026-12-08'),
    status: 'now_showing',
    director: 'Arjun Menon',
    cast: [
      { name: 'Elena Vance', role: 'Cmdr. Mara Solis' },
      { name: 'Dev Kapoor', role: 'Dr. Vikram Rao' },
    ],
    trailerUrl: 'https://www.youtube.com/results?search_query=Solar+Drift+trailer',
    motif: 'eclipse',
    accentColor: '#FF2A1A',
    isFictional: true,
  },
];

const defaultScreens = (prefix, primaryFormat = 'IMAX 3D') => [
  {
    screenId: `${prefix}-s1`,
    name: `Audi 1 • ${primaryFormat}`,
    format: primaryFormat,
    seatsPerRow: 12,
    aisleAfterCols: [3, 9],
    categories: [
      { name: 'Recliner', rows: ['A'], price: 480 },
      { name: 'Gold', rows: ['B', 'C', 'D'], price: 295 },
      { name: 'Silver', rows: ['E', 'F', 'G'], price: 185 },
    ],
  },
  {
    screenId: `${prefix}-s2`,
    name: 'Audi 2 • Dolby Atmos',
    format: '2D',
    seatsPerRow: 10,
    aisleAfterCols: [2, 8],
    categories: [
      { name: 'Recliner', rows: ['A'], price: 420 },
      { name: 'Gold', rows: ['B', 'C', 'D'], price: 250 },
      { name: 'Silver', rows: ['E', 'F'], price: 150 },
    ],
  },
];

const SEED_THEATRES = [
  {
    name: 'IMovies Deccan Royale IMAX',
    city: 'Hyderabad',
    address: 'Road No. 36, Jubilee Hills, Hyderabad',
    amenities: ['Laser IMAX', 'Dolby Atmos', 'Recliners', 'Cafe Lounge'],
    location: { type: 'Point', coordinates: [78.4089, 17.4326] },
    screens: defaultScreens('hyd-dec', 'IMAX 3D'),
  },
  {
    name: 'IMovies Gachibowli Laserplex',
    city: 'Hyderabad',
    address: 'Financial District Boulevard, Gachibowli, Hyderabad',
    amenities: ['4K Laser', 'Dolby Atmos', 'VIP Recliners'],
    location: { type: 'Point', coordinates: [78.3489, 17.4401] },
    screens: defaultScreens('hyd-gac', '3D'),
  },
  {
    name: 'IMovies Bezawada Grand Cinemas',
    city: 'Vijayawada',
    address: 'MG Road, Benz Circle, Vijayawada',
    amenities: ['Laser IMAX', 'Dolby Atmos', 'Recliners', 'Food Court'],
    location: { type: 'Point', coordinates: [80.6542, 16.4971] },
    screens: defaultScreens('vja-bez', 'IMAX 3D'),
  },
  {
    name: 'IMovies Amaravati Silver Screen',
    city: 'Vijayawada',
    address: 'Eluru Road, Governorpet, Vijayawada',
    amenities: ['Dolby Atmos', '3D Projection', 'Family Lounge'],
    location: { type: 'Point', coordinates: [80.6305, 16.5122] },
    screens: defaultScreens('vja-ama', '3D'),
  },
  {
    name: 'IMovies Vizag Bayview IMAX',
    city: 'Visakhapatnam',
    address: 'Beach Road, RK Beach Front, Visakhapatnam',
    amenities: ['Laser IMAX', 'Dolby Atmos', 'Oceanview Lounge'],
    location: { type: 'Point', coordinates: [83.3185, 17.7143] },
    screens: defaultScreens('vzg-bay', 'IMAX 3D'),
  },
  {
    name: 'IMovies Dwaraka Cineplex',
    city: 'Visakhapatnam',
    address: 'Dwaraka Nagar Main Road, Visakhapatnam',
    amenities: ['4K Laser', 'Dolby Atmos', 'Recliners'],
    location: { type: 'Point', coordinates: [83.3065, 17.7282] },
    screens: defaultScreens('vzg-dwa', '3D'),
  },
  {
    name: 'IMovies Penna Star Multiplex',
    city: 'Nellore',
    address: 'Grand Trunk Road, Magunta Layout, Nellore',
    amenities: ['Dolby Atmos', '3D Projection', 'Recliners'],
    location: { type: 'Point', coordinates: [79.9865, 14.4426] },
    screens: defaultScreens('nlr-pen', '3D'),
  },
  {
    name: 'IMovies Sapthagiri Royale',
    city: 'Tirupati',
    address: 'AIR Bypass Road, Korlagunta, Tirupati',
    amenities: ['Laser IMAX', 'Dolby Atmos', 'Recliners', 'Express Snacks'],
    location: { type: 'Point', coordinates: [79.4234, 13.6288] },
    screens: defaultScreens('tpt-sap', 'IMAX 3D'),
  },
];

const SEED_SNACKS = [
  {
    name: 'Salted Butter Popcorn',
    slug: 'salted-butter-popcorn',
    category: 'popcorn',
    description: 'Freshly popped golden kernels drizzled with warm theatre butter.',
    artKey: 'popcorn',
    isVeg: true,
    sortOrder: 1,
    variants: [
      { size: 'Regular', price: 160, stock: 60 },
      { size: 'Large', price: 240, stock: 50 },
      { size: 'Jumbo', price: 320, stock: 35 },
    ],
  },
  {
    name: 'Caramel Cheese Popcorn',
    slug: 'caramel-cheese-popcorn',
    category: 'popcorn',
    description: 'Signature sweet-and-savoury theatre blend tossed in caramel & cheddar.',
    artKey: 'caramel',
    isVeg: true,
    sortOrder: 2,
    variants: [
      { size: 'Regular', price: 190, stock: 45 },
      { size: 'Large', price: 270, stock: 40 },
    ],
  },
  {
    name: 'Loaded Cheese Nachos',
    slug: 'loaded-cheese-nachos',
    category: 'snacks',
    description: 'Crisp tortilla chips served with warm jalapeño cheese sauce & salsa.',
    artKey: 'nachos',
    isVeg: true,
    sortOrder: 3,
    variants: [
      { size: 'Regular', price: 210, stock: 40 },
      { size: 'Large', price: 290, stock: 30 },
    ],
  },
  {
    name: 'Peri-Peri Crispy Fries',
    slug: 'peri-peri-crispy-fries',
    category: 'snacks',
    description: 'Golden crinkle fries dusted with fiery peri-peri seasoning.',
    artKey: 'fries',
    isVeg: true,
    sortOrder: 4,
    variants: [
      { size: 'Regular', price: 150, stock: 50 },
      { size: 'Large', price: 220, stock: 40 },
    ],
  },
  {
    name: 'Classic Punjabi Samosa (2 pcs)',
    slug: 'classic-punjabi-samosa',
    category: 'snacks',
    description: 'Crispy pastry stuffed with spiced potatoes, served with mint & tamarind dips.',
    artKey: 'samosa',
    isVeg: true,
    sortOrder: 5,
    variants: [
      { size: 'Standard', price: 110, stock: 60 },
    ],
  },
  {
    name: 'Chilled Cinema Cola',
    slug: 'chilled-cinema-cola',
    category: 'drinks',
    description: 'Ice-cold sparkling cola fountain pour.',
    artKey: 'cola',
    isVeg: true,
    sortOrder: 6,
    variants: [
      { size: 'Regular', price: 110, stock: 80 },
      { size: 'Large', price: 160, stock: 70 },
    ],
  },
  {
    name: 'Iced Caramel Cold Brew',
    slug: 'iced-caramel-cold-brew',
    category: 'drinks',
    description: 'Smooth roasted cold coffee swirled with caramel cream.',
    artKey: 'coffee',
    isVeg: true,
    sortOrder: 7,
    variants: [
      { size: 'Regular', price: 170, stock: 40 },
      { size: 'Large', price: 230, stock: 35 },
    ],
  },
  {
    name: 'Couple Blockbuster Combo',
    slug: 'couple-blockbuster-combo',
    category: 'combos',
    description: '1 Large Butter Popcorn + 2 Large Chilled Colas.',
    artKey: 'combo',
    isVeg: true,
    sortOrder: 8,
    variants: [
      { size: 'Combo', price: 460, stock: 30 },
    ],
  },
  {
    name: 'Family Interval Feast',
    slug: 'family-interval-feast',
    category: 'combos',
    description: '1 Jumbo Caramel-Cheese Tub + 1 Cheese Nachos + 4 Regular Colas.',
    artKey: 'combo',
    isVeg: true,
    sortOrder: 9,
    variants: [
      { size: 'Family', price: 780, stock: 25 },
    ],
  },
];

async function seedUsers() {
  const accounts = [
    {
      name: 'IMovies Admin',
      email: 'admin@imovies.dev',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@1234',
      phone: '9999900001',
      role: 'admin',
    },
    {
      name: 'Aarav Reddy',
      email: 'user@imovies.dev',
      password: process.env.SEED_USER_PASSWORD || 'User@1234',
      phone: '9876543210',
      role: 'user',
    },
  ];

  for (const acc of accounts) {
    const exists = await User.findOne({ email: acc.email });
    if (!exists) {
      await User.create(acc);
    }
  }
}

async function seedMovies() {
  const docs = [];
  for (const item of SEED_MOVIES) {
    const doc = await Movie.findOneAndUpdate(
      { slug: item.slug },
      { $set: item },
      { new: true, upsert: true }
    );
    docs.push(doc);
  }
  return docs;
}

async function seedTheatres() {
  const docs = [];
  for (const t of SEED_THEATRES) {
    const doc = await Theatre.findOneAndUpdate(
      { name: t.name, city: t.city },
      { $set: t },
      { new: true, upsert: true }
    );
    docs.push(doc);
  }
  return docs;
}

async function seedShows(movies, theatres) {
  const existingCount = await Show.countDocuments();
  if (existingCount > 0) return existingCount;

  const nowShowing = movies.filter((m) => m.status === 'now_showing');
  const teluguNow = nowShowing.filter((m) => m.language === 'Telugu');
  const otherNow = nowShowing.filter((m) => m.language !== 'Telugu');

  const rotation = [];
  teluguNow.forEach((m, i) => {
    rotation.push(m);
    if (otherNow[i]) rotation.push(otherNow[i]);
    if (i % 2 === 0) rotation.push(m);
  });
  otherNow.forEach((m) => {
    if (!rotation.includes(m)) rotation.push(m);
  });

  const timeSlots = [
    { hour: 10, minute: 30 },
    { hour: 14, minute: 15 },
    { hour: 18, minute: 0 },
    { hour: 21, minute: 30 },
  ];

  const showsToInsert = [];
  const baseDate = new Date();
  baseDate.setHours(0, 0, 0, 0);

  for (let day = 0; day < 7; day++) {
    const date = new Date(baseDate.getTime() + day * 86400000);

    for (let tIdx = 0; tIdx < theatres.length; tIdx++) {
      const theatre = theatres[tIdx];
      theatre.screens.forEach((screen, sIdx) => {
        timeSlots.forEach((slot, slotIdx) => {
          const start = new Date(date);
          start.setHours(slot.hour, slot.minute, 0, 0);
          if (start.getTime() < Date.now() + 20 * 60 * 1000) return;

          const movie =
            rotation[(tIdx * 3 + sIdx * 2 + slotIdx + day) % rotation.length];
          const end = new Date(start.getTime() + (movie.durationMinutes + 20) * 60 * 1000);
          const format =
            movie.formats.includes(screen.format) ? screen.format : movie.formats[0] || '2D';

          showsToInsert.push({
            movieId: movie._id,
            theatreId: theatre._id,
            screenId: screen.screenId,
            screenName: screen.name,
            city: theatre.city,
            format,
            language: movie.language,
            startTime: start,
            endTime: end,
            seatPricing: screen.categories.map((c) => ({
              category: c.name,
              price: c.price,
            })),
            status: 'scheduled',
          });
        });
      });
    }
  }

  if (showsToInsert.length > 0) {
    await Show.insertMany(showsToInsert);
  }
  return showsToInsert.length;
}

async function seedSnacks() {
  for (const item of SEED_SNACKS) {
    await SnackItem.findOneAndUpdate(
      { slug: item.slug },
      { $setOnInsert: item },
      { new: true, upsert: true }
    );
  }
}

async function seedSampleReviews(movies) {
  const existing = await Review.countDocuments({ isSample: true });
  if (existing > 0) return;

  const sampleUsers = [
    { name: 'Ramesh K. (Sample)', email: 'sample1@imovies.local' },
    { name: 'Priya Reddy (Sample)', email: 'sample2@imovies.local' },
    { name: 'Karthik N. (Sample)', email: 'sample3@imovies.local' },
  ];

  const userDocs = [];
  for (const su of sampleUsers) {
    let u = await User.findOne({ email: su.email });
    if (!u) {
      u = await User.create({
        name: su.name.replace(' (Sample)', ''),
        email: su.email,
        password: 'SampleReadOnly@999',
        role: 'user',
      });
    }
    userDocs.push(u);
  }

  const sampleQuotes = [
    { rating: 5, comment: 'Massive theatre experience! Sound design and visuals hit hard on the big screen.' },
    { rating: 4, comment: 'Loved the pacing, performances, and interval block. Totally worth watching in Laser IMAX.' },
    { rating: 5, comment: 'Crowd went wild during the climax! Crisp screenplay and great background score.' },
  ];

  const topTelugu = movies.filter((m) => m.language === 'Telugu' && m.status === 'now_showing').slice(0, 6);
  for (const movie of topTelugu) {
    for (let i = 0; i < sampleQuotes.length; i++) {
      await Review.findOneAndUpdate(
        { movieId: movie._id, userId: userDocs[i]._id },
        {
          $setOnInsert: {
            movieId: movie._id,
            userId: userDocs[i]._id,
            userName: userDocs[i].name,
            rating: sampleQuotes[i].rating,
            comment: sampleQuotes[i].comment,
            isSample: true,
          },
        },
        { upsert: true }
      );
    }
  }
}

async function seedDatabase({ log = true, resetShows = false } = {}) {
  await seedUsers();
  if (resetShows) {
    await Show.deleteMany({});
  }
  const movies = await seedMovies();
  const theatres = await seedTheatres();
  const showCount = await seedShows(movies, theatres);
  await seedSnacks();
  await seedSampleReviews(movies);

  if (log) {
    const teluguCount = movies.filter((m) => m.language === 'Telugu').length;
    console.log(
      `[seed] Ready: ${movies.length} movies (${teluguCount} real Telugu with official posters), ${theatres.length} theatres (geospatial), ${showCount} shows, ${SEED_SNACKS.length} snack items.`
    );
  }
}

module.exports = { seedDatabase, SEED_MOVIES, SEED_THEATRES };
