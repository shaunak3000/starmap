import { describe, expect, it } from 'vitest'
import { type PlaceFile, describePlace, fold, indexPlaces, nearestPlace, searchPlaces } from './places.ts'

// Largest first, as the build writes them.
const FILE: PlaceFile = {
  zones: ['Asia/Kolkata', 'America/New_York'],
  regions: ['Maharashtra|IN', 'New York|US', 'Uttar Pradesh|IN'],
  places: [
    ['Mumbai', 'bombay', 0, 19.07, 72.88, 0],
    ['New York City', 'nyc', 1, 40.71, -74.01, 1],
    ['Pune', 'poona', 0, 18.52, 73.86, 0],
    ['Varanasi', 'banaras|benares', 2, 25.32, 83.01, 0],
    ['Puntamba', '', 0, 19.77, 74.63, 0],
    ['Poonamalle', '', 0, 13.05, 80.11, 0],
  ],
}
const index = indexPlaces(FILE)

describe('place search', () => {
  it('folds accents and case', () => {
    expect(fold('  São Paulo ')).toBe('sao paulo')
  })

  it('puts an exact name first, then prefixes by size', () => {
    expect(searchPlaces(index, 'pun').map((p) => p.name)).toEqual(['Pune', 'Puntamba'])
    expect(searchPlaces(index, 'Pune')[0].name).toBe('Pune')
  })

  it('ranks an exact old name above a longer name that starts the same', () => {
    expect(searchPlaces(index, 'Poona')[0].name).toBe('Pune')
  })

  it('finds old and English names', () => {
    expect(searchPlaces(index, 'Bombay')[0].name).toBe('Mumbai')
    expect(searchPlaces(index, 'benares')[0].name).toBe('Varanasi')
  })

  it('matches a later word of the name', () => {
    expect(searchPlaces(index, 'york')[0].name).toBe('New York City')
  })

  it('waits for two letters', () => {
    expect(searchPlaces(index, 'p')).toEqual([])
  })

  it('carries each place’s time zone', () => {
    expect(searchPlaces(index, 'new york')[0].timeZone).toBe('America/New_York')
  })

  it('finds the nearest listed place to a point', () => {
    const { place, km } = nearestPlace(index, 18.55, 73.8)
    expect(place.name).toBe('Pune')
    expect(km).toBeLessThan(10)
  })

  it('describes a place with its region and country', () => {
    expect(describePlace({ name: 'Pune', region: 'Maharashtra', country: 'IN' })).toBe('Pune, Maharashtra, India')
  })
})
