// Keeps the answers on the person's own device. Nothing is sent anywhere.
import { cleanAnswers } from './calc.js';

const KEY = 'ea-budget-answers';
const SCHEMA = 1;

export function saveAnswers(answers, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify({ schema: SCHEMA, answers: cleanAnswers(answers) }));
    return true;
  } catch { return false; }   // private mode or full storage: the app still works
}

export function loadAnswers(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return saved?.schema === SCHEMA ? cleanAnswers(saved.answers) : null;
  } catch { return null; }
}

export function deleteAnswers(storage = globalThis.localStorage) {
  try { storage.removeItem(KEY); return true; } catch { return false; }
}
