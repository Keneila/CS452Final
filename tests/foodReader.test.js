import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupsOfFood, insightGroupsOfFood, readFoodItems, FOOD_GROUPS, INSIGHT_GROUPS } from '../src/model/ai/foodReader.js';

const cases = {
  'steak': ['Protein'],
  'watermelon': ['Fruit'],
  'sweet potato': ['Vegetables'],
  'price': [],
  'eggs': ['Protein'],
  'blueberries': ['Fruit'],
  'peaches': ['Fruit'],
  'peanut butter': ['Nuts and seeds'],
  'almond milk': ['Nuts and seeds'],
  'chocolate milk': ['Sweets', 'Dairy', 'Sugary drinks'],
  'diet coke': ['Caffeine'],
  'chamomile tea': [],
  'brown rice': ['Grains'],
  'root beer': ['Sugary drinks'],
  'gingerbread': [],
  'sweet tea': ['Caffeine', 'Sugary drinks'],
  'herbal tea': [],
  'a glass of wine': ['Alcohol'],
  'jalapeño poppers': ['Spicy'],
  'rice cakes': ['Grains'],
  'crab cake': ['Protein'],
  'corn dog': ['Protein', 'Salty or fried'],
  'turkey sandwich': ['Protein', 'Grains']
};

test('foods land in the right groups, matching whole words only', () => {
  for (const [food, groups] of Object.entries(cases)) assert.deepEqual(groupsOfFood(food), groups, food);
});

test('every group is offered in the habits survey', () => {
  assert.deepEqual(FOOD_GROUPS, ['Sweets', 'Dairy', 'Protein', 'Grains', 'Vegetables', 'Fruit', 'Nuts and seeds', 'Caffeine', 'Sugary drinks', 'Alcohol', 'Salty or fried', 'Spicy', 'Water']);
});

test('a food note is split into foods', () => {
  assert.deepEqual(readFoodItems('I had steak, some oatmeal and a coffee for breakfast').map((x) => [x.name, x.cats]),
    [['Steak', ['Protein']], ['Oatmeal', ['Grains']], ['Coffee', ['Caffeine']]]);
});

const hidden = {
  'steak': ['Iron-rich', 'Red meat'],
  'turkey burger': ['Fast food'],
  'spinach salad': ['Iron-rich', 'Magnesium-rich'],
  'greek yogurt': ['Calcium-rich'],
  'brown rice': ['Magnesium-rich', 'Whole grains'],
  'white rice': ['Refined grains'],
  'whole wheat bread': ['Magnesium-rich', 'Whole grains'],
  'chamomile tea': ['Ginger and herbal teas'],
  'ginger ale': [],
  'salmon': ['Calcium-rich', 'Magnesium-rich', 'Omega-3 foods'],
  'taco bell': ['Fast food'],
  'peanut butter': ['Magnesium-rich']
};

test('hidden groups are found from food names but never offered as choices', () => {
  for (const [food, groups] of Object.entries(hidden)) assert.deepEqual(insightGroupsOfFood(food), groups, food);
  assert.equal(INSIGHT_GROUPS.length, 9);
  INSIGHT_GROUPS.forEach((g) => assert.equal(FOOD_GROUPS.indexOf(g), -1, g + ' should stay hidden'));
  assert.deepEqual(readFoodItems('steak')[0].cats, ['Protein'], 'saved groups stay visible-only');
});
