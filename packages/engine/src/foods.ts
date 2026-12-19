import type { FoodItem } from './types';
import { localizedArray, localizedRecord } from './locale';
import { localizeFood } from './localizeCatalog';

/** 45 original foods across 8 categories. Values apply to real pet stats. */
const RAW_FOODS: FoodItem[] = [
  // Fruits
  { id: 'apple', name: 'Crisp Apple', category: 'fruit', description: 'A crunchy orchard apple. A reliable everyday snack.', price: 6, currency: 'coins', rarity: 'common', hunger: 14, thirst: 6, happiness: 3, health: 4, energy: 1, icon: 'apple', palette: ['#E8504A', '#9E2B3A', '#7CC576'] },
  { id: 'banana', name: 'Sunny Banana', category: 'fruit', description: 'Sweet and soft. Gives a quick boost of energy.', price: 7, currency: 'coins', rarity: 'common', hunger: 13, thirst: 3, happiness: 4, health: 2, energy: 6, icon: 'banana', palette: ['#FFD44D', '#D9A21B', '#FFF2B8'] },
  { id: 'berries', name: 'Wild Berries', category: 'fruit', description: 'A handful of sweet forest berries.', price: 9, currency: 'coins', rarity: 'common', hunger: 10, thirst: 7, happiness: 6, health: 5, energy: 2, icon: 'berries', palette: ['#7B5CD6', '#4C3496', '#FF8FB3'] },
  { id: 'watermelon', name: 'Watermelon Slice', category: 'fruit', description: 'Juicy, refreshing and perfect on a warm day.', price: 11, currency: 'coins', rarity: 'common', hunger: 11, thirst: 16, happiness: 5, health: 3, energy: 1, icon: 'watermelon', palette: ['#FF6B7A', '#3F9A5C', '#2B2B3B'] },
  { id: 'peach', name: 'Velvet Peach', category: 'fruit', description: 'Soft, fuzzy and honey-sweet.', price: 10, currency: 'coins', rarity: 'common', hunger: 12, thirst: 8, happiness: 6, health: 3, energy: 1, icon: 'peach', palette: ['#FFB07A', '#E8785C', '#8ED081'] },
  { id: 'mango', name: 'Golden Mango', category: 'fruit', description: 'Tropical sunshine in a bite.', price: 13, currency: 'coins', rarity: 'uncommon', hunger: 15, thirst: 9, happiness: 8, health: 4, energy: 3, icon: 'mango', palette: ['#FFB13D', '#E0722C', '#7CC576'] },
  // Vegetables
  { id: 'carrot', name: 'Crunchy Carrot', category: 'vegetable', description: 'A bright orange crunch. Rabbit approved.', price: 6, currency: 'coins', rarity: 'common', hunger: 14, thirst: 3, happiness: 4, health: 6, energy: 3, icon: 'carrot', palette: ['#FF8A3C', '#D9601F', '#7CC576'] },
  { id: 'bamboo-shoot', name: 'Bamboo Shoot', category: 'vegetable', description: 'Tender, crisp and calming. A panda classic.', price: 9, currency: 'coins', rarity: 'common', hunger: 16, thirst: 4, happiness: 7, health: 5, energy: 2, icon: 'bamboo', palette: ['#9ED67A', '#5E9E4A', '#3D6B33'] },
  { id: 'corn', name: 'Sweet Corn', category: 'vegetable', description: 'Warm kernels full of golden energy.', price: 8, currency: 'coins', rarity: 'common', hunger: 15, thirst: 2, happiness: 3, health: 4, energy: 4, icon: 'corn', palette: ['#FFD84D', '#C99A1B', '#7CC576'] },
  { id: 'pumpkin', name: 'Little Pumpkin', category: 'vegetable', description: 'Hearty and sweet. A taste of autumn.', price: 10, currency: 'coins', rarity: 'common', hunger: 17, thirst: 2, happiness: 3, health: 5, energy: 2, icon: 'pumpkin', palette: ['#FF9B3D', '#C9631F', '#5E9E4A'] },
  { id: 'greens', name: 'Fresh Greens', category: 'vegetable', description: 'Leafy greens for a healthy tummy.', price: 7, currency: 'coins', rarity: 'common', hunger: 12, thirst: 5, happiness: 1, health: 8, energy: 2, icon: 'leaf', palette: ['#7CC576', '#3F8A55', '#C9F2B8'] },
  { id: 'broccoli', name: 'Baby Broccoli', category: 'vegetable', description: 'Tiny trees of goodness. Not for everyone.', price: 7, currency: 'coins', rarity: 'common', hunger: 12, thirst: 3, happiness: 0, health: 7, energy: 2, icon: 'broccoli', palette: ['#5DBB63', '#2F7A45', '#A8E6A1'] },
  // Snacks
  { id: 'cookie', name: 'Chocolate Chip Cookie', category: 'snack', description: 'Crispy edges, melty middle.', price: 8, currency: 'coins', rarity: 'common', hunger: 10, thirst: -2, happiness: 8, health: -1, energy: 5, icon: 'cookie', palette: ['#D9A15B', '#8B5A2B', '#5B3A29'] },
  { id: 'cheese', name: 'Cheese Wedge', category: 'snack', description: 'Aged, melty and full of character.', price: 10, currency: 'coins', rarity: 'common', hunger: 13, thirst: -1, happiness: 5, health: 2, energy: 4, icon: 'cheese', palette: ['#FFD44D', '#D9A21B', '#FFF2B8'] },
  { id: 'honey-toast', name: 'Honey Toast', category: 'snack', description: 'Warm toast drizzled with golden honey.', price: 12, currency: 'coins', rarity: 'uncommon', hunger: 16, thirst: 1, happiness: 9, health: 2, energy: 6, icon: 'toast', palette: ['#E8B36B', '#B67C3A', '#FFC93D'] },
  { id: 'popcorn', name: 'Cloud Popcorn', category: 'snack', description: 'Light, fluffy and fun to share.', price: 7, currency: 'coins', rarity: 'common', hunger: 8, thirst: -2, happiness: 7, health: 0, energy: 3, icon: 'popcorn', palette: ['#FFF2C9', '#E8C77A', '#E8504A'] },
  { id: 'rice-cracker', name: 'Rice Cracker', category: 'snack', description: 'A crisp little cracker with a savory glaze.', price: 7, currency: 'coins', rarity: 'common', hunger: 10, thirst: -1, happiness: 4, health: 1, energy: 3, icon: 'cracker', palette: ['#F2D9A8', '#B68F55', '#3B4A3A'] },
  // Desserts
  { id: 'berry-cake', name: 'Berry Cream Cake', category: 'dessert', description: 'A tiny cake with berries and cream.', price: 16, currency: 'coins', rarity: 'uncommon', hunger: 15, thirst: 2, happiness: 14, health: 0, energy: 6, icon: 'cake', palette: ['#FFE3EC', '#FF8FB3', '#FFF7FA'] },
  { id: 'ice-cream', name: 'Vanilla Swirl Ice Cream', category: 'dessert', description: 'Cold, creamy and delightful.', price: 12, currency: 'coins', rarity: 'common', hunger: 11, thirst: 6, happiness: 12, health: 0, energy: 6, icon: 'icecream', palette: ['#FFF4E0', '#F2C97A', '#FF9EB5'] },
  { id: 'donut', name: 'Strawberry Donut', category: 'dessert', description: 'A soft donut with pink glaze and sprinkles.', price: 11, currency: 'coins', rarity: 'common', hunger: 12, thirst: 0, happiness: 11, health: -1, energy: 6, icon: 'donut', palette: ['#FF9EB5', '#E0728E', '#FFE066'] },
  { id: 'pudding', name: 'Caramel Pudding', category: 'dessert', description: 'Wobbly, silky and sweet.', price: 13, currency: 'coins', rarity: 'uncommon', hunger: 12, thirst: 2, happiness: 12, health: 1, energy: 4, icon: 'pudding', palette: ['#FFE08A', '#C98A3A', '#FFF7E0'] },
  { id: 'snow-cone', name: 'Snow Cone', category: 'dessert', description: 'Shaved ice with a bright berry drizzle.', price: 12, currency: 'coins', rarity: 'common', hunger: 8, thirst: 14, happiness: 11, health: 0, energy: 2, icon: 'snowcone', palette: ['#BDEBFF', '#6FD3FF', '#FF8FB3'] },
  { id: 'lollipop', name: 'Rainbow Lollipop', category: 'dessert', description: 'A spiral of sugar and smiles.', price: 9, currency: 'coins', rarity: 'common', hunger: 6, thirst: 0, happiness: 12, health: -2, energy: 7, icon: 'lollipop', palette: ['#FF8FB3', '#FFD166', '#7FD8FF'] },
  // Meals
  { id: 'fish-plate', name: 'Grilled Fish Plate', category: 'meal', description: 'Flaky fish with a lemon slice. A hearty meal.', price: 22, currency: 'coins', rarity: 'uncommon', hunger: 32, thirst: 2, happiness: 8, health: 8, energy: 10, icon: 'fish', palette: ['#8FC7E8', '#4A7FA8', '#FFD166'] },
  { id: 'ramen', name: 'Steaming Ramen', category: 'meal', description: 'A warm bowl of noodles and broth.', price: 24, currency: 'coins', rarity: 'uncommon', hunger: 34, thirst: 8, happiness: 10, health: 5, energy: 11, icon: 'ramen', palette: ['#F2D9A8', '#C9633A', '#FFE066'] },
  { id: 'veggie-stew', name: 'Veggie Stew', category: 'meal', description: 'Slow-cooked vegetables in a cozy broth.', price: 20, currency: 'coins', rarity: 'common', hunger: 28, thirst: 9, happiness: 5, health: 12, energy: 8, icon: 'bowl', palette: ['#E8A85B', '#A8643A', '#7CC576'] },
  { id: 'omelette', name: 'Fluffy Omelette', category: 'meal', description: 'A soft golden omelette for a strong start.', price: 18, currency: 'coins', rarity: 'common', hunger: 26, thirst: 2, happiness: 6, health: 8, energy: 10, icon: 'omelette', palette: ['#FFE066', '#E8B33A', '#FFF7E0'] },
  { id: 'sandwich', name: 'Garden Sandwich', category: 'meal', description: 'Layered with greens, cheese and tomato.', price: 19, currency: 'coins', rarity: 'common', hunger: 27, thirst: 3, happiness: 6, health: 9, energy: 8, icon: 'sandwich', palette: ['#F2D9A8', '#8ED081', '#E8504A'] },
  { id: 'noodle-bowl', name: 'Moon Noodle Bowl', category: 'meal', description: 'Silky noodles in a light broth.', price: 23, currency: 'coins', rarity: 'uncommon', hunger: 30, thirst: 9, happiness: 8, health: 6, energy: 9, icon: 'ramen', palette: ['#FFF2E0', '#D9A15B', '#9B7BD4'] },
  // Treats & magical
  { id: 'heart-cookie', name: 'Heart Cookie', category: 'treat', description: 'A pink heart cookie baked with care.', price: 3, currency: 'gems', rarity: 'rare', hunger: 12, thirst: 0, happiness: 20, health: 2, energy: 5, icon: 'heart', palette: ['#FF8FB3', '#E05C86', '#FFF7FA'] },
  { id: 'star-candy', name: 'Star Candy', category: 'treat', description: 'A shimmering candy that sparkles when bitten.', price: 14, currency: 'coins', rarity: 'uncommon', hunger: 8, thirst: 0, happiness: 15, health: 1, energy: 8, icon: 'star', palette: ['#FFE066', '#FFB84D', '#FFF7E0'] },
  { id: 'golden-honey', name: 'Golden Honey Drop', category: 'treat', description: 'Rare honey that restores health and mood.', price: 20, currency: 'coins', rarity: 'rare', hunger: 14, thirst: 2, happiness: 12, health: 14, energy: 8, icon: 'honey', palette: ['#FFC93D', '#C98A1B', '#FFF2B8'] },
  { id: 'dragon-pepper', name: 'Dragon Pepper', category: 'treat', description: 'Extremely spicy. Dragons love it. Most others do not.', price: 15, currency: 'coins', rarity: 'uncommon', hunger: 12, thirst: -6, happiness: 8, health: 3, energy: 16, icon: 'pepper', palette: ['#E8504A', '#9E2B3A', '#7CC576'] },
  { id: 'moonlight-drop', name: 'Moonlight Drop', category: 'magical', description: 'A cool, glowing sweet that helps restless pets sleep.', price: 22, currency: 'coins', rarity: 'rare', hunger: 10, thirst: 6, happiness: 12, health: 6, energy: 14, icon: 'moon', palette: ['#FFE9A8', '#8FA8FF', '#3A2E59'] },
  { id: 'cloud-marshmallow', name: 'Cloud Marshmallow', category: 'magical', description: 'Soft as a cloud and lightly sweet.', price: 18, currency: 'coins', rarity: 'rare', hunger: 11, thirst: 2, happiness: 16, health: 2, energy: 6, icon: 'cloud', palette: ['#FFF7FB', '#BDEBFF', '#FF9EB5'] },
  { id: 'gem-berry', name: 'Gem Berry', category: 'magical', description: 'A jewel-like berry that boosts learning.', price: 3, currency: 'gems', rarity: 'epic', hunger: 12, thirst: 6, happiness: 14, health: 8, energy: 6, icon: 'berries', palette: ['#7FD8FF', '#4C7ED6', '#FFFFFF'] },
  { id: 'frost-cookie', name: 'Frost Cookie', category: 'seasonal', description: 'A snowflake cookie with icy sugar glaze.', price: 12, currency: 'coins', rarity: 'uncommon', hunger: 10, thirst: 3, happiness: 12, health: 0, energy: 5, icon: 'snowflake', palette: ['#BDEBFF', '#6FD3FF', '#FFFFFF'], event: 'winter-wonderland' },
  { id: 'bamboo-delight', name: 'Bamboo Delight', category: 'treat', description: 'A panda-style layered bamboo treat.', price: 24, currency: 'coins', rarity: 'rare', hunger: 20, thirst: 4, happiness: 14, health: 9, energy: 6, icon: 'bamboo', palette: ['#C9F2B8', '#7CC576', '#FFE066'] },
  { id: 'rainbow-sorbet', name: 'Rainbow Sorbet', category: 'magical', description: 'A magical sorbet that changes flavor in every spoonful.', price: 4, currency: 'gems', rarity: 'epic', hunger: 14, thirst: 14, happiness: 22, health: 6, energy: 8, icon: 'snowcone', palette: ['#FF9AD5', '#7FD8FF', '#FFE066'] },
  { id: 'starlight-tart', name: 'Starlight Tart', category: 'magical', description: 'A glowing tart sprinkled with edible stardust.', price: 26, currency: 'coins', rarity: 'rare', hunger: 15, thirst: 4, happiness: 16, health: 8, energy: 10, icon: 'tart', palette: ['#FFE066', '#C9A7FF', '#FFF7FA'] },
  { id: 'byte-cookie', name: 'Byte Cookie', category: 'treat', description: 'A square cookie stamped with a tiny chip pattern.', price: 14, currency: 'coins', rarity: 'uncommon', hunger: 12, thirst: 0, happiness: 10, health: 2, energy: 10, icon: 'cracker', palette: ['#C9D8EC', '#6D82A0', '#4DE3C1'] },
  { id: 'phoenix-fruit', name: 'Phoenix Fruit', category: 'magical', description: 'A warm fruit that glows like an ember.', price: 28, currency: 'coins', rarity: 'epic', hunger: 20, thirst: 6, happiness: 14, health: 10, energy: 18, icon: 'peach', palette: ['#FF7A59', '#FFB24A', '#FFE066'] },
  { id: 'spooky-tart', name: 'Spooky Berry Tart', category: 'seasonal', description: 'A purple tart with a cute ghost-shaped topping.', price: 14, currency: 'coins', rarity: 'uncommon', hunger: 12, thirst: 2, happiness: 12, health: 2, energy: 6, icon: 'tart', palette: ['#C9A7FF', '#6C52A6', '#FFE066'], event: 'halloween-night' },
  { id: 'festival-dumpling', name: 'Festival Dumpling', category: 'seasonal', description: 'A warm dumpling shared during celebrations.', price: 15, currency: 'coins', rarity: 'uncommon', hunger: 22, thirst: 3, happiness: 14, health: 6, energy: 7, icon: 'bowl', palette: ['#FFF7E0', '#E8B36B', '#FF8FB3'], event: 'christmas-celebration' },
  { id: 'frost-berry', name: 'Frost Berry', category: 'seasonal', description: 'A winter berry that tastes like fresh snow.', price: 12, currency: 'coins', rarity: 'uncommon', hunger: 9, thirst: 12, happiness: 10, health: 5, energy: 3, icon: 'berries', palette: ['#BDEBFF', '#6FA8FF', '#FFFFFF'], event: 'winter-wonderland' },
];

export const FOODS: FoodItem[] = localizedArray(RAW_FOODS, (food, locale) => localizeFood(food, locale));

/** Raw English source map used for id lookups (never localized). */
export const FOOD_RAW_MAP: Record<string, FoodItem> = Object.fromEntries(RAW_FOODS.map((f) => [f.id, f]));

export const FOOD_MAP: Record<string, FoodItem> = localizedRecord(FOOD_RAW_MAP, (food, locale) => localizeFood(food, locale));

export function getFood(id: string): FoodItem | undefined {
  const food = FOOD_RAW_MAP[id];
  return food ? localizeFood(food) : undefined;
}

export const FOOD_CATEGORIES = ['fruit', 'vegetable', 'snack', 'dessert', 'meal', 'treat', 'magical', 'seasonal'] as const;
