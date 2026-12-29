import { describe, expect, it } from 'vitest';
import { COUNTRY_BY_ID } from '../js/data/countries.js';
import { SUBDIVISIONS } from '../js/data/subdivisions.js';
import { langForCountry, langForSubdivision, langLabel } from '../js/lib/speech.js';
import { capitalQuestion, stateCapitalQuestion } from '../js/engine/quizBuilder.js';

const C = (id) => COUNTRY_BY_ID.get(id);

describe('regional pronunciation locales', () => {
  it('assigns regional accents for subdivisions', () => {
    expect(langForSubdivision('mx', 'MX-OAX')).toBe('es-MX');
    expect(langForSubdivision('in', 'IN-MH')).toBe('en-IN');
    expect(langForSubdivision('ca', 'CA-QC')).toBe('fr-CA');
    expect(langForSubdivision('ca', 'CA-ON')).toBe('en-CA');
    expect(langForSubdivision('us', 'US-CA')).toBe('en-US');
  });

  it('uses local accents for Latin-script capitals/cities and keeps English exonyms natural', () => {
    expect(langForCountry(C('MEX'), 'country')).toBe('es-MX');
    expect(langForCountry(C('MEX'), 'city')).toBe('es-MX');
    expect(langForCountry(C('ESP'), 'city')).toBe('es-ES');
    expect(langForCountry(C('ESP'), 'country')).toBe('en-US');
    expect(langForCountry(C('FRA'), 'city')).toBe('fr-FR');
    expect(langForCountry(C('DEU'), 'city')).toBe('de-DE');
    expect(langForCountry(C('DEU'), 'country')).toBe('en-US');
    expect(langForCountry(C('BRA'), 'city')).toBe('pt-BR');
    expect(langForCountry(C('IND'), 'city')).toBe('en-IN');
    expect(langForCountry(C('GBR'), 'city')).toBe('en-GB');
    expect(langForCountry(C('AUS'), 'city')).toBe('en-AU');
    expect(langForCountry(C('JPN'), 'city')).toBe('en-US');
  });

  it('wires regional locales onto capital & state-capital MCQ questions', () => {
    const qMx = capitalQuestion(C('MEX'), 'country-to-capital', 'mcq');
    expect(qMx.speakPromptLang).toBe('es-MX');
    expect(qMx.speakAnswerLang).toBe('es-MX');
    expect(qMx.choiceLangs).toEqual(['es-MX', 'es-MX', 'es-MX', 'es-MX']);

    const oaxaca = SUBDIVISIONS.mx.find((s) => s.id === 'MX-OAX');
    const qOax = stateCapitalQuestion('mx', oaxaca, 'mcq');
    expect(qOax.speakPromptLang).toBe('es-MX');
    expect(qOax.speakAnswerLang).toBe('es-MX');
    expect(qOax.choiceLangs?.every((l) => l === 'es-MX')).toBe(true);

    expect(langLabel('es-MX')).toBe('Mexican Spanish');
    expect(langLabel('en-IN')).toBe('Indian English');
    expect(langLabel('fr-CA')).toBe('Canadian French');
  });
});
