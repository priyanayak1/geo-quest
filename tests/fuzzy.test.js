import { describe, expect, it } from 'vitest';
import { matchAnswer, matchAmong, normalize, editDistance } from '../js/engine/fuzzy.js';
import { COUNTRIES, COUNTRY_BY_ID, acceptedCapitals, acceptedNames } from '../js/data/countries.js';

const allNames = COUNTRIES.flatMap(acceptedNames);
const allCaps = COUNTRIES.flatMap(acceptedCapitals);
const country = (id) => COUNTRY_BY_ID.get(id);

describe('normalize', () => {
  it('strips accents, case and punctuation', () => {
    expect(normalize('  São Tomé ')).toBe('sao tome');
    expect(normalize("St. John's")).toBe('saint johns');
    expect(normalize('The Bahamas')).toBe('bahamas');
  });
  it('edit distance handles transpositions', () => {
    expect(editDistance('paris', 'pairs')).toBe(1);
  });
});

describe('matchAnswer', () => {
  it('accepts exact and accent-free answers', () => {
    expect(matchAnswer('Reykjavik', acceptedCapitals(country('ISL'))).status).toBe('exact');
  });
  it('accepts close misspellings', () => {
    const r = matchAnswer('reykjavk', acceptedCapitals(country('ISL')), allCaps);
    expect(r.status).toBe('close');
    expect(r.canonical).toBe('Reykjavik');
    expect(matchAnswer('Kathmandoo', acceptedCapitals(country('NPL')), allCaps).status).toBe('close');
    expect(matchAnswer('Buenos Aries', acceptedCapitals(country('ARG')), allCaps).status).toBe('close');
  });
  it('rejects answers that are really another place', () => {
    expect(matchAnswer('Niger', acceptedNames(country('NGA')), allNames).status).toBe('wrong');
    expect(matchAnswer('Austria', acceptedNames(country('AUS')), allNames).status).toBe('wrong');
    expect(matchAnswer('Guyana', acceptedNames(country('GIN')), allNames).status).toBe('wrong');
    expect(matchAnswer('Iran', acceptedNames(country('IRQ')), allNames).status).toBe('wrong');
  });
  it('does not forgive typos in very short answers', () => {
    expect(matchAnswer('Rone', ['Rome']).status).toBe('wrong');
  });
  it('accepts aliases and either Bolivian capital', () => {
    expect(matchAnswer('USA', acceptedNames(country('USA')), allNames).status).toBe('exact');
    expect(matchAnswer('Untied States', acceptedNames(country('USA')), allNames).status).toBe('close');
    expect(matchAnswer('La Paz', acceptedCapitals(country('BOL')), allCaps).status).toBe('exact');
    expect(matchAnswer('Sucre', acceptedCapitals(country('BOL')), allCaps).status).toBe('exact');
    expect(matchAnswer('Kiev', acceptedCapitals(country('UKR')), allCaps).status).toBe('exact');
  });
  it('rejects garbage', () => {
    expect(matchAnswer('banana', acceptedCapitals(country('FRA')), allCaps).status).toBe('wrong');
    expect(matchAnswer('', ['Paris']).status).toBe('wrong');
  });
});

describe('matchAmong', () => {
  const opts = ['Germany', 'Austria', 'Hungary', 'Moldova'].map((n) => ({ name: n, aliases: [] }));
  it('finds the intended option with typos', () => {
    expect(matchAmong('moldva', opts)).toEqual({ index: 3, status: 'close' });
    expect(matchAmong('germany', opts)).toEqual({ index: 0, status: 'exact' });
  });
  it('returns -1 for invalid answers', () => {
    expect(matchAmong('France', opts, allNames).index).toBe(-1);
    expect(matchAmong('Australia', opts, allNames).index).toBe(-1);
  });
});
