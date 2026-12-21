const SWEETS = [
  { id: 1, slug: 'cherry-kisses', name: 'Cherry Kisses', price: 16, category: 'Hard Candy', flavour: 'Fruity', tag: 'Bestseller', tone: '#F7BFD0', desc: 'Glossy, heart-shaped cherry sweets with a bright, nostalgic flavour. A little love letter to the classic cherry candy.', notes: 'Bright cherry · Smooth candy shell', diet: ['Gluten-free'] },
  { id: 2, slug: 'strawberry-clouds', name: 'Strawberry Clouds', price: 18, category: 'Marshmallows', flavour: 'Fruity', tag: '', tone: '#F6D8DC', desc: 'Soft, pillowy marshmallows dusted in strawberry sugar. Light as a cloud and just as dreamy.', notes: 'Strawberry sugar · Soft vanilla centre', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 3, slug: 'peach-rings', name: 'Peach Rings', price: 15, category: 'Gummies', flavour: 'Fruity', tag: 'Bestseller', tone: '#F5A17A', desc: 'Juicy, chewy peach-flavoured rings with a sunny colour and a perfectly tangy finish.', notes: 'Juicy peach · Chewy fruit bite', diet: ['Gluten-free'] },
  { id: 4, slug: 'raspberry-ropes', name: 'Raspberry Ropes', price: 17, category: 'Gummies', flavour: 'Fruity', tag: '', tone: '#E9A6B8', desc: 'Twisty raspberry ropes with a fruity centre and a playful, satisfying bite.', notes: 'Raspberry · Soft, chewy texture', diet: ['Gluten-free'] },
  { id: 5, slug: 'lemon-drops', name: 'Lemon Drops', price: 14, category: 'Hard Candy', flavour: 'Fruity', tag: '', tone: '#F4E3A6', desc: 'Old-school lemon drops with a sparkling citrus zing, made for slow afternoons and sweet pockets.', notes: 'Zesty lemon · Crystalised finish', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 6, slug: 'sour-watermelon', name: 'Sour Watermelon', price: 19, category: 'Sours', flavour: 'Sour', tag: 'Fan favourite', tone: '#F7B7B2', desc: 'Watermelon wedges with a fizzy sour coating that gives way to a juicy, refreshingly sweet centre.', notes: 'Sour fizz · Watermelon centre', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 7, slug: 'blue-raspberry-fizz', name: 'Blue Raspberry Fizz', price: 18, category: 'Sours', flavour: 'Sour', tag: '', tone: '#C7C5FA', desc: 'Tiny blue raspberry gems with a fizzy sour jacket and a bold berry burst.', notes: 'Blue raspberry · Fizzy sour shell', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 8, slug: 'tangerine-twists', name: 'Tangerine Twists', price: 16, category: 'Hard Candy', flavour: 'Fruity', tag: '', tone: '#F5B27D', desc: 'Sunny tangerine twists wrapped in cheerful stripes. A classic seaside treat, reimagined.', notes: 'Sweet tangerine · Old-fashioned hard candy', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 9, slug: 'gummy-bears', name: 'Gummy Bears', price: 18, category: 'Gummies', flavour: 'Mixed', tag: 'Bestseller', tone: '#F3C2A2', desc: 'The original cheerful little bears, in a joyful mix of fruit flavours and translucent colours.', notes: 'Mixed fruit · Springy gummy bite', diet: ['Gelatin-free'] },
  { id: 10, slug: 'cola-pops', name: 'Cola Pops', price: 17, category: 'Hard Candy', flavour: 'Mixed', tag: '', tone: '#D9B59A', desc: 'Fizzy cola-flavoured drops with a proper old-fashioned fizz and a familiar caramel note.', notes: 'Classic cola · Gentle fizz', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 11, slug: 'grape-gems', name: 'Grape Gems', price: 15, category: 'Hard Candy', flavour: 'Fruity', tag: '', tone: '#C9B4E4', desc: 'Deep purple grape gems with a candy-coated crunch and a rich, jammy grape heart.', notes: 'Concord grape · Candy-coated', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 12, slug: 'rainbow-belts', name: 'Rainbow Belts', price: 20, category: 'Gummies', flavour: 'Mixed', tag: '', tone: '#D7D0F4', desc: 'Long, flat rainbow belts in a spectrum of fruit flavours. Made for sharing, if you feel like it.', notes: 'Mixed fruit · Soft sour strands', diet: ['Gluten-free'] },
  { id: 13, slug: 'vanilla-pillows', name: 'Vanilla Pillows', price: 17, category: 'Marshmallows', flavour: 'Vanilla', tag: '', tone: '#F1E4CF', desc: 'Plush vanilla marshmallows with a delicate vanilla bean flavour and a pillowy texture.', notes: 'Vanilla bean · Cloud-soft centre', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 14, slug: 'chocolate-buttons', name: 'Chocolate Buttons', price: 22, category: 'Chocolate', flavour: 'Chocolatey', tag: 'Bestseller', tone: '#D8B49A', desc: 'Smooth milk chocolate in comforting little buttons. Simple, timeless and impossible to resist.', notes: 'Creamy milk chocolate · 45% cocoa', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 15, slug: 'caramel-crunch', name: 'Caramel Crunch', price: 21, category: 'Hard Candy', flavour: 'Caramel', tag: '', tone: '#E7C28F', desc: 'Golden caramel bonbons wrapped with a satisfying crunch and a rich, buttery centre.', notes: 'Buttery caramel · Crisp candy shell', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 16, slug: 'mint-confetti', name: 'Mint Confetti', price: 18, category: 'Hard Candy', flavour: 'Mint', tag: 'New', tone: '#CDE1CE', desc: 'A playful mix of pastel mint confetti with a clean, cooling finish. Freshness never looked so fun.', notes: 'Cool peppermint · Confetti crunch', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 17, slug: 'berry-bonbons', name: 'Berry Bonbons', price: 24, category: 'Chocolate', flavour: 'Chocolatey', tag: '', tone: '#D9A4B7', desc: 'Delicate dark chocolate bonbons filled with a bright mixed-berry centre. A tiny, elegant indulgence.', notes: 'Dark chocolate · Mixed berry filling', diet: ['Gluten-free'] },
  { id: 18, slug: 'licorice-loop', name: 'Licorice Loop', price: 16, category: 'Gummies', flavour: 'Mixed', tag: '', tone: '#C8B9D8', desc: 'Classic black licorice loops with a mellow anise flavour and a wonderfully chewy twist.', notes: 'Real licorice · Soft chewy loop', diet: ['Gelatin-free'] },
  { id: 19, slug: 'pineapple-pop', name: 'Pineapple Pop', price: 19, category: 'Hard Candy', flavour: 'Fruity', tag: '', tone: '#F4DEA0', desc: 'Tropical pineapple pops in a jewel-like pink wrapper. Sweet, sunny and full of holiday spirit.', notes: 'Juicy pineapple · Hard candy centre', diet: ['Gelatin-free', 'Gluten-free'] },
  { id: 20, slug: 'party-mix', name: 'Party Mix', price: 23, category: 'Gummies', flavour: 'Mixed', tag: 'Celebration', tone: '#F2C0D2', desc: 'A colourful parade of our favourite chewy sweets. Every handful brings a different little surprise.', notes: 'Mixed fruit · Assorted gummies', diet: ['Gelatin-free'] }
];

const GIFTS = [
  { id: 'pink-parade', name: 'Pink Parade', price: 6, desc: 'Signature pink stripes with our vintage bow.', tone: '#F7BFD0' },
  { id: 'cherry-check', name: 'Cherry Check', price: 7, desc: 'A cheerful red gingham and cherry affair.', tone: '#D72B35' },
  { id: 'lavender-waltz', name: 'Lavender Waltz', price: 7, desc: 'Lilac checks, satin ribbon and a little magic.', tone: '#C7C5FA' },
  { id: 'raspberry-ribbon', name: 'Raspberry Ribbon', price: 8, desc: 'Deep berry stripes, finished with a silk bow.', tone: '#A92D4A' },
  { id: 'peach-picnic', name: 'Peach Picnic', price: 7, desc: 'Peachy gingham made for sunny-day gifting.', tone: '#F5A17A' },
  { id: 'sweet-confetti', name: 'Sweet Confetti', price: 8, desc: 'Scattered pastels for every kind of celebration.', tone: '#F7BFD0' }
];

const SIZES = [
  { name: 'Small', oz: 8, multiplier: 0.75 },
  { name: 'Medium', oz: 12, multiplier: 1 },
  { name: 'Large', oz: 20, multiplier: 1.35 }
];

const SHIPPING = 5.95;
const FREE_SHIPPING_AT = 60;
const money = value => '$' + Number(value || 0).toFixed(2);
const productById = id => SWEETS.find(product => product.id === Number(id));
const giftById = id => GIFTS.find(gift => gift.id === id);
const productImage = product => `assets/candy-jars/${String(product.id).padStart(2, '0')}-${product.slug}.png`;
const giftImage = gift => `assets/gift-boxes/${String(GIFTS.indexOf(gift) + 1).padStart(2, '0')}-${gift.id}.png`;
