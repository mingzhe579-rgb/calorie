import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Food } from './nutrients'
import { buildFoodDb, searchFoods } from './foods'
import { matchGuess, parseGuesses, suggest, type Guess } from './recognize'

const sgFoods = JSON.parse(readFileSync('public/data/sg.json', 'utf8')) as Food[]
const usdaLike: Food[] = [
  { id: 'usda:1', name: 'Rice, white, cooked', source: 'usda', per100g: {}, servings: [] },
  { id: 'usda:2', name: 'Chicken, roasted, rice-fed', source: 'usda', per100g: {}, servings: [] },
  { id: 'usda:3', name: 'Noodles, egg, cooked', source: 'usda', per100g: {}, servings: [] },
]
const fooddb = buildFoodDb([...usdaLike, ...sgFoods])
const search = (q: string) => searchFoods(fooddb, q)
const guess = (dishName: string, components: string[] = [], estimatedGrams = 400, confidence = 0.8): Guess => ({ dishName, components, estimatedGrams, confidence })

describe('parseGuesses', () => {
  it('reads up to three guesses', () => {
    const text = JSON.stringify({
      guesses: [
        { dishName: 'Laksa', components: ['noodles', 'coconut gravy', 'prawns'], estimatedGrams: 600, confidence: 0.9 },
        { dishName: 'Curry mee', components: ['noodles'], estimatedGrams: 550.4, confidence: 0.3 },
        { dishName: 'Mee siam', components: [], estimatedGrams: 500, confidence: 0.1 },
        { dishName: 'Fourth', components: [], estimatedGrams: 1, confidence: 0 },
      ],
    })
    expect(parseGuesses(text)).toEqual([
      { dishName: 'Laksa', components: ['noodles', 'coconut gravy', 'prawns'], estimatedGrams: 600, confidence: 0.9 },
      { dishName: 'Curry mee', components: ['noodles'], estimatedGrams: 550, confidence: 0.3 },
      { dishName: 'Mee siam', components: [], estimatedGrams: 500, confidence: 0.1 },
    ])
  })
  it('drops malformed guesses and clamps numbers instead of failing', () => {
    const text = '```json\n' + JSON.stringify({ guesses: [{ dishName: '' }, { components: ['x'] }, { dishName: ' Satay ', components: ['beef', 3, ''], estimatedGrams: -5, confidence: 7 }, { dishName: 'Durian', estimatedGrams: 99999, confidence: 'high' }] }) + '\n```'
    expect(parseGuesses(text)).toEqual([
      { dishName: 'Satay', components: ['beef'], estimatedGrams: 0, confidence: 1 },
      { dishName: 'Durian', components: [], estimatedGrams: 3000, confidence: 0 },
    ])
  })
  it('accepts an empty list (no food in the photo)', () => {
    expect(parseGuesses('{"guesses": []}')).toEqual([])
  })
  it('throws on a reply that is not usable JSON', () => {
    expect(() => parseGuesses('It looks like laksa!')).toThrow('wasn’t JSON')
    expect(() => parseGuesses('{"dish": "laksa"}')).toThrow('no guesses')
  })
})

describe('matching guesses to foods', () => {
  it('puts SG FoodID dishes first for hawker food', () => {
    const foods = matchGuess(guess('Steamed chicken rice', ['rice', 'chicken']), search)
    expect(foods[0].source).toBe('sg')
    expect(foods.map((f) => f.name)).toContain('Steamed chicken rice')
    expect(foods.length).toBeLessThanOrEqual(3)
  })
  it('finds common hawker dishes in the top 3', () => {
    for (const [dish, expected] of [
      ['Laksa', 'Laksa'],
      ['Char kway teow', 'Char kway teow'],
      ['Mee goreng', 'Mee goreng'],
      ['Kaya and butter toast', 'Kaya and butter toast'],
      ['Fishball noodles (soup)', 'Fishball noodles (soup)'],
    ]) {
      expect(matchGuess(guess(dish), search).map((f) => f.name), dish).toContain(expected)
    }
  })
  it('puts the dish ahead of ingredients that share its name', () => {
    const foods = matchGuess(guess('Laksa', [], 650), search).map((f) => f.name)
    expect(foods[0]).toBe('Laksa')
    expect(foods).not.toContain('Laksa leaf') // 3 g a tablespoon, not a 650 g portion
  })
  it('falls back to the components when the dish name matches nothing', () => {
    const foods = matchGuess(guess('Zzqx special', ['laksa']), search)
    expect(foods.map((f) => f.name)).toContain('Laksa')
  })
  it('gives no foods when nothing matches; suggest() keeps that guess for Claude to estimate, and drops repeated foods', () => {
    expect(matchGuess(guess('Zzqx', ['qqqz']), search)).toEqual([])
    const s = suggest([guess('Laksa'), guess('Laksa'), guess('Zzqx')], search)
    expect(s.map((x) => x.guess.dishName)).toEqual(['Laksa', 'Laksa', 'Zzqx'])
    expect(s[0].foods.length).toBeGreaterThan(0)
    expect(s[1].foods).toEqual([]) // the repeat adds no new foods
    expect(s[2].foods).toEqual([]) // the nonsense finds none
    expect(s[0].guess.estimatedGrams).toBe(400) // grams travel with the match
  })
})
