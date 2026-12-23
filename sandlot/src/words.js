// Raw material for the made-up data. Every email is at example.com and every
// phone number uses the 555-01xx range set aside for fiction.
export const FIRST = 'Amara Liam Sofia Noah Mei Lucas Fatima Ethan Priya Mateo Olivia Kwame Hana Diego Chloe Omar Ingrid Ravi Zoe Tomás Aaliyah Finn Yuki Gabriel Leila Oscar Nia Hugo Anika Samuel Elena Jamal Freya Arjun Isla Pedro Naomi Viktor Camila Theo Ayesha Felix Linh Marcus Rosa Emil Thandi Jonas Beatriz Caleb Esra Dylan Sana Mikkel Grace Tariq Lucía Owen Kaya André Ruby Hiro Maya Stefan Imani Leo Paula Idris Clara Min-jun Alice Rafael Zainab Henrik Ada Kofi Wren Milan Adaeze Jack Marta Bilal Eva Santiago Nora Ishaan Lena Cyrus Tess Emeka Joy Pavel Simone Akira Daisy Malik Greta Nikhil Ana René Ivy Teodor'.split(' ');
export const LAST = 'Okafor Smith García Chen Patel Müller Nguyen Johnson Silva Kim Rossi Haddad Andersen Brown Khan Martínez Tanaka Williams Dubois Osei Kowalski Jones Reyes Singh Larsen Davis Moreau Ali Fernández Wright Yamamoto Mensah Novak Taylor Costa Ahmed Berg Wilson Santos Park Walker Ivanov Clarke Mbeki Lindqvist Hall Romano Rahman Evans Schneider Torres Adeyemi Murphy Sharma Baker Popescu Cruz Hughes Nakamura Diallo Ward Ortiz Hassan Fischer Bennett Sato Pereira Cooper Jensen Banerjee Reed Vargas Kaplan Morgan Eriksson Bello Bailey Ramos Lefebvre Foster Mwangi Perry Castillo Weber Gray Iyer Hansen Price Moreno Achebe Kelly Demir Long Herrera Fraser Tran'.split(' ');
// Names that break careless layouts, on purpose.
export const TRICKY_NAMES = ['Li', 'Wolfeschlegelsteinhausen-Bergerdorff Maximiliana', 'Nguyễn Thị Minh Khai', '山田 花子', 'محمد عبد الرحمن', 'Þórdís Guðmundsdóttir', 'O', 'Jean-Baptiste de la Fontaine-Rochefoucauld', "Siobhán O'Shaughnessy-McGillicuddy", 'Αλέξανδρος Παπαδόπουλος', 'Bo Xu', 'María de los Ángeles Fernández de Córdoba y Álvarez'];

// city, region, country, postcode pattern (# digit, @ letter), language, timezone, weight
export const CITIES = [
  ['New York', 'NY', 'United States', '100##', 'en', 'America/New_York', 9], ['Chicago', 'IL', 'United States', '606##', 'en', 'America/Chicago', 6],
  ['Atlanta', 'GA', 'United States', '303##', 'en', 'America/New_York', 5], ['Austin', 'TX', 'United States', '787##', 'en', 'America/Chicago', 5],
  ['Portland', 'OR', 'United States', '972##', 'en', 'America/Los_Angeles', 4], ['Denver', 'CO', 'United States', '802##', 'en', 'America/Denver', 4],
  ['Los Angeles', 'CA', 'United States', '900##', 'en', 'America/Los_Angeles', 7], ['Boston', 'MA', 'United States', '021##', 'en', 'America/New_York', 4],
  ['Miami', 'FL', 'United States', '331##', 'es', 'America/New_York', 3], ['Minneapolis', 'MN', 'United States', '554##', 'en', 'America/Chicago', 2],
  ['Toronto', 'ON', 'Canada', 'M#@ #@#', 'en', 'America/Toronto', 4], ['Montréal', 'QC', 'Canada', 'H#@ #@#', 'fr', 'America/Toronto', 2],
  ['Vancouver', 'BC', 'Canada', 'V#@ #@#', 'en', 'America/Vancouver', 2], ['Mexico City', 'CDMX', 'Mexico', '06###', 'es', 'America/Mexico_City', 3],
  ['São Paulo', 'SP', 'Brazil', '01###-###', 'pt', 'America/Sao_Paulo', 3], ['Bogotá', null, 'Colombia', '11####', 'es', 'America/Bogota', 1],
  ['London', null, 'United Kingdom', 'SW# #@@', 'en', 'Europe/London', 6], ['Manchester', null, 'United Kingdom', 'M# #@@', 'en', 'Europe/London', 3],
  ['Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch', 'Anglesey', 'United Kingdom', 'LL## #@@', 'cy', 'Europe/London', 0.05],
  ['Dublin', null, 'Ireland', 'D## @#@#', 'en', 'Europe/Dublin', 2], ['Paris', null, 'France', '750##', 'fr', 'Europe/Paris', 4],
  ['Berlin', null, 'Germany', '10###', 'de', 'Europe/Berlin', 4], ['Munich', 'Bavaria', 'Germany', '80###', 'de', 'Europe/Berlin', 2],
  ['Amsterdam', null, 'Netherlands', '10## @@', 'nl', 'Europe/Amsterdam', 2], ['Copenhagen', null, 'Denmark', '1###', 'da', 'Europe/Copenhagen', 2],
  ['Stockholm', null, 'Sweden', '11# ##', 'sv', 'Europe/Stockholm', 2], ['Madrid', null, 'Spain', '280##', 'es', 'Europe/Madrid', 2],
  ['Lisbon', null, 'Portugal', '1###-###', 'pt', 'Europe/Lisbon', 1], ['Warsaw', null, 'Poland', '00-###', 'pl', 'Europe/Warsaw', 1],
  ['Istanbul', null, 'Türkiye', '34###', 'tr', 'Europe/Istanbul', 2], ['Lagos', null, 'Nigeria', '10####', 'en', 'Africa/Lagos', 2],
  ['Nairobi', null, 'Kenya', '00###', 'en', 'Africa/Nairobi', 1], ['Cape Town', null, 'South Africa', '80##', 'en', 'Africa/Johannesburg', 1],
  ['Dubai', null, 'United Arab Emirates', null, 'ar', 'Asia/Dubai', 1], ['Mumbai', 'MH', 'India', '4000##', 'en', 'Asia/Kolkata', 3],
  ['Bengaluru', 'KA', 'India', '5600##', 'en', 'Asia/Kolkata', 2], ['Singapore', null, 'Singapore', '######', 'en', 'Asia/Singapore', 2],
  ['Tokyo', null, 'Japan', '1##-####', 'ja', 'Asia/Tokyo', 3], ['Seoul', null, 'South Korea', '0####', 'ko', 'Asia/Seoul', 2],
  ['Sydney', 'NSW', 'Australia', '20##', 'en', 'Australia/Sydney', 3], ['Melbourne', 'VIC', 'Australia', '30##', 'en', 'Australia/Melbourne', 2],
  ['Auckland', null, 'New Zealand', '10##', 'en', 'Pacific/Auckland', 1],
];
export const STREETS = 'Maple,Harbour,Station,Orchard,Victoria,Mill,Cedar,Church,Juniper,Bridge,Lakeview,King,Rosewood,Market,Hillcrest,Canal,Elm,Garden,Foundry,Willow'.split(',');
export const STREET_KINDS = 'Street,Road,Avenue,Lane,Way,Place'.split(',');

// top category -> sub category -> [nouns, low price, high price, sizes]
export const CATALOG = {
  Kitchen: { Cookware: ['Skillet,Saucepan,Dutch Oven,Stockpot,Griddle', 28, 260, '20 cm,24 cm,28 cm'], Tableware: ['Dinner Plate,Bowl Set,Serving Platter,Mug,Side Plate', 9, 90], 'Coffee & tea': ['Pour-over Kit,Teapot,Hand Grinder,Kettle,French Press', 18, 180], Utensils: ['Ladle,Whisk,Chef Knife,Spatula Set,Peeler', 6, 140], 'Food storage': ['Glass Jar Set,Lunch Box,Bread Bin,Canister', 8, 60] },
  Bedroom: { Bedding: ['Duvet Cover,Sheet Set,Pillowcase Pair,Quilt', 24, 320, 'Twin,Full,Queen,King'], Pillows: ['Down Pillow,Memory Foam Pillow,Body Pillow', 22, 140], Throws: ['Throw Blanket,Knit Throw,Bed Runner', 28, 190], Nightwear: ['Robe,Pajama Set,Slippers', 24, 130, 'XS,S,M,L,XL,XXL'] },
  Living: { Furniture: ['Armchair,Coffee Table,Bookshelf,Sofa,Side Table,Bench', 120, 2900], Lighting: ['Table Lamp,Floor Lamp,Pendant Light,Wall Sconce', 35, 480], Rugs: ['Wool Rug,Runner,Jute Rug,Door Mat', 25, 1200, '2 x 3 ft,5 x 8 ft,8 x 10 ft'], Decor: ['Vase,Wall Mirror,Candle Holder,Picture Frame,Clock', 12, 240], Cushions: ['Cushion,Floor Cushion,Bolster', 18, 95] },
  Bath: { Towels: ['Bath Towel,Hand Towel Set,Bath Mat', 9, 75], Storage: ['Caddy,Laundry Basket,Shelf', 14, 120], 'Body care': ['Hand Soap,Bath Salts,Body Oil', 7, 48] },
  Outdoor: { Camping: ['Tent,Sleeping Bag,Camp Stove,Lantern,Camp Chair', 25, 620], Garden: ['Planter,Watering Can,Hand Trowel,Garden Stool', 9, 210], 'Outdoor dining': ['Picnic Blanket,Cooler,Grill Set,Folding Table', 22, 380], Hammocks: ['Hammock,Hanging Chair', 45, 320] },
  Clothing: { Jackets: ['Rain Jacket,Field Coat,Fleece,Down Vest', 60, 420, 'XS,S,M,L,XL,XXL'], Knitwear: ['Crew Sweater,Cardigan,Beanie,Scarf', 24, 210, 'XS,S,M,L,XL,XXL'], Footwear: ['Trail Boot,Canvas Shoe,Clog,Wool Sock Pair', 14, 260, '36,37,38,39,40,41,42,43,44,45'], Bags: ['Tote,Backpack,Weekender,Pouch', 18, 340] },
  Kids: { 'Toys & games': ['Stacking Blocks,Puzzle,Wooden Train,Plush Bear', 9, 95], 'Kids room': ['Night Light,Play Tent,Growth Chart,Toy Chest', 15, 260], 'Baby': ['Swaddle Set,Mobile,High Chair', 16, 280] },
  Office: { Stationery: ['Notebook,Pen Set,Desk Planner,Letter Tray', 4, 68], Desks: ['Standing Desk,Writing Desk,Desk Shelf', 90, 1400], 'Desk accessories': ['Desk Mat,Laptop Stand,Task Lamp,Pencil Cup', 12, 220] },
};
export const STYLES = 'Alder,Birch,Coastal,Dune,Ember,Fjord,Grove,Hearth,Isle,Juno,Kestrel,Linden,Meadow,North,Oslo,Pine,Quarry,Ridge,Sable,Tide,Umber,Vale,Wick,Yarrow,Zephyr,Harbor,Lark,Moss,Prairie,Slate'.split(',');
export const MATERIALS = 'Oak,Linen,Stoneware,Cotton,Wool,Walnut,Enamel,Copper,Recycled,Bamboo,Leather,Waxed Canvas,Terracotta,Brass,Cast Iron,Glass,Cork,Felt'.split(',');
export const COLORS = [['Oat', '#d9cbb0'], ['Ink', '#26303f'], ['Clay', '#b8664a'], ['Moss', '#6c7a4a'], ['Fog', '#b9c0c4'], ['Mustard', '#d1a03a'], ['Rust', '#9c4527'], ['Sky', '#8fb4cf'], ['Plum', '#6b3f56'], ['Chalk', '#eeebe3'], ['Forest', '#2f4f3e'], ['Blush', '#dfb3a6'], ['Charcoal', '#43474b'], ['Sea', '#3f7f86']];
export const LONG_PRODUCT = 'Limited Edition Hand-Finished Reclaimed Walnut and Brass Modular Extending Farmhouse Dining Bench with Removable Washable Linen Cushion Covers (Set of 2, Assembly Required)';

export const SUPPLIER_WORDS = ['Northgate,Bluestone,Three Rivers,Lantern,Copperfield,Old Mill,Redwood,Silverline,Foxglove,Greenbank,Ironbridge,Sunbeam,Whitecap,Highfield,Millstone,Paper Crane,Kingfisher,Longacre'.split(','), 'Textiles,Ceramics,Woodworks,Trading,Goods,Manufacturing,Workshop,Imports,Metalworks,Supply'.split(','), 'Ltd,Co.,GmbH,Inc.,& Sons,S.A.,LLC'.split(',')];
export const DEPARTMENTS = [['Executive', 'EXE', '#26303f', 3, 'Chief of Staff', 260000], ['Stores', 'STO', '#b8664a', 40, 'Store Associate', 38000], ['Warehouse', 'WHS', '#d1a03a', 24, 'Warehouse Operator', 41000], ['Customer Support', 'SUP', '#3f7f86', 14, 'Support Specialist', 46000], ['Engineering', 'ENG', '#5a6fb0', 12, 'Software Engineer', 128000], ['Design', 'DES', '#c05a7e', 5, 'Product Designer', 112000], ['Marketing', 'MKT', '#e0803c', 7, 'Marketing Manager', 88000], ['Finance', 'FIN', '#6c7a4a', 6, 'Accountant', 82000], ['People', 'PPL', '#8a5fa3', 4, 'People Partner', 84000], ['Buying', 'BUY', '#9c4527', 7, 'Buyer', 79000], ['Logistics', 'LOG', '#43474b', 7, 'Logistics Planner', 67000], ['Legal', 'LEG', '#6b3f56', 2, 'Counsel', 145000]];

export const REVIEWS = {
  good: [['Love it', 'Exactly what I hoped for. Feels solid and looks even better in person.'], ['Would buy again', 'Second one I have bought. The first is still going strong after a year of daily use.'], ['Great quality', 'You can tell some care went into this. Delivery was quick too.'], ['Perfect gift', 'Bought it for my sister and she has not stopped talking about it.'], ['Better than expected', 'The photos do not do it justice. The color is richer and the finish is lovely.']],
  ok: [['Decent for the price', 'Does the job. The color is a little different from the photos, but I am keeping it.'], ['Nice, but small', 'Good quality, though smaller than I pictured. Check the measurements before you order.'], ['Mixed feelings', 'Looks great. The instructions were confusing and it took two of us an hour to put together.']],
  bad: [['Arrived damaged', 'The box was crushed and there was a crack down one side. Waiting to hear back about a replacement.'], ['Not as described', 'The listing says one thing and the label says another. Sending it back.'], ['Fell apart', 'Lasted three weeks. I expected a lot more at this price.']],
};
export const LONG_TEXT = 'I wanted to give this a few months before writing anything, because first impressions can be misleading. We moved house in the spring and this was the first thing we bought for the new place. It turned up two days early, very well packed, with no plastic at all, which I appreciated. Since then it has been used every single day by two adults, a toddler and a dog with no respect for furniture. There is one small scratch, which I put there myself. The color has held up in direct sun. Cleaning is easy with a damp cloth. My only complaint is that the care leaflet is printed in very pale grey text at a tiny size, so I had to photograph it and zoom in to read it. If you are on the fence, measure twice, then go for it.';
export const TICKETS = {
  delivery: [['Where is my order?', 'Hi, my order was due yesterday and tracking has not moved for three days. Can you check?'], ['Parcel marked delivered but not here', 'Tracking says it was delivered this morning, but nothing is here and my neighbors have not seen it.'], ['Change delivery address', 'I have moved. Can you send it to my new address instead?']],
  damaged: [['Item arrived broken', 'The box looked fine, but the item inside is cracked. I can send photos.'], ['Missing parts', 'I am putting it together and two of the screws are missing.']],
  returns: [['How do I return this?', 'It is lovely but too big for our space. How do I send it back?'], ['Refund not received', 'I sent the return two weeks ago and have not seen the money yet.']],
  billing: [['Charged twice', 'There are two identical charges on my card for the same order. Please refund one.'], ['Discount code did not work', 'I typed the code at checkout but paid full price.']],
  product_question: [['Is this dishwasher safe?', 'The page does not say. Can it go in the dishwasher?'], ['When will this be back in stock?', 'I have been waiting for this in the oat color. Any idea when?']],
  account: [['Cannot sign in', 'The reset email never arrives. I checked spam.'], ['Please delete my account', 'I would like my account and data removed.']],
};
export const AGENT_REPLIES = ['Thanks for getting in touch. I am looking into this now and will write back today.', 'I am sorry about that. I have asked the warehouse to check and will update you as soon as I hear.', 'Good news, this is sorted. You should see the change within three working days.', 'Could you send me a photo and your order number? That will help me fix this faster.', 'I have arranged a replacement at no cost. It leaves the warehouse tomorrow.'];
export const CUSTOMER_REPLIES = ['Thank you, that is helpful.', 'Any news on this?', 'Photos attached. The order number is in the subject.', 'That worked. Thanks for the quick reply!', 'I am still waiting. This is getting frustrating.', 'ok'];
export const INTERNAL_NOTES = ['Third contact about this order. Please handle with care.', 'Checked with the carrier, the parcel is stuck at the depot.', 'Customer is platinum. Approved free express shipping.'];
export const MERCHANTS = 'Cloudberry Air,Hotel Meridian,Corner Deli,Pixel & Co,City Cabs,Papertrail,The Book Room,Brightside Coworking,Railink,Stackhouse Software'.split(',');
export const SEARCHES = 'linen sheets,rug 8x10,mug,gift for dad,lamp,rain jacket,dutch oven,notebook,tent 4 person,towels,blanket,desk,boots size 42,wedding gift,plnater,cofee grinder,blue vase,sale'.split(',');
