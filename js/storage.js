
import { defaultCamera, defaultLens, defaultSetup, initialPresets, lights, scenes, motions, goals } from '../data/scenes.js';
export const storageKey = 'photo-assistant-v1';
const initial = () => ({ cameras: [{...defaultCamera}], lenses: [{...defaultLens}], accessories: [],
  cameraId: defaultCamera.id, setup: {...defaultSetup}, presets: structuredClone(initialPresets), format: 'RAW' });
const has = (object, key) => Object.hasOwn(object, key);
const label = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 100;
const id = value => label(value) && /^[\w-]+$/.test(value);
const range = (value,min,max) => Number.isFinite(value) && value >= min && value <= max;
const setupValid = s => s && has(scenes,s.scene) && has(lights,s.light) && has(motions,s.motion) && has(goals,s.goal)
  && id(s.lensId) && range(s.focal, 1, 2000) && ['tripod','flash','stabilization'].every(key=>typeof s[key] === 'boolean');
const presetValid = p => p && id(p.id) && label(p.name) && typeof p.favorite === 'boolean' && setupValid(p.setup);
const unique = list => new Set(list.map(item=>item.id)).size === list.length;
export const validateLens = l => l && id(l.id) && label(l.brand) && label(l.model) && range(l.min,1,2000)
  && range(l.max,l.min,2000) && range(l.wide,.5,64) && range(l.tele,.5,64) && range(l.closed,Math.max(l.wide,l.tele),128)
  && (l.min !== l.max || l.wide === l.tele) && typeof l.oss === 'boolean' && ['AF/MF','MF'].includes(l.focus) && typeof l.notes === 'string';
export function loadState(storage = localStorage) {
  try {
    const data = JSON.parse(storage.getItem(storageKey));
    if (data && data.cameras?.length && data.lenses?.length && data.lenses.every(validateLens) && setupValid(data.setup)
      && data.presets?.every(presetValid) && Array.isArray(data.accessories)) return data;
  } catch { /* La aplicación sigue disponible si el almacenamiento está bloqueado. */ }
  return initial();
}
export function saveState(state, storage = localStorage) {
  try { storage.setItem(storageKey, JSON.stringify(state)); return true; } catch { return false; }
}
export function exportPresets(state) {
  return JSON.stringify({ version: 1, presets: state.presets }, null, 2);
}
export function importPresets(raw, current) {
  const data = JSON.parse(raw);
  if (data?.version !== 1 || !Array.isArray(data.presets) || data.presets.length > 500
    || !data.presets.every(presetValid) || !unique(data.presets)) throw new Error('El archivo no tiene un formato de presets válido.');
  const taken = new Set(current.map(p=>p.id));
  const incoming = data.presets.map(p => {
    const newId = taken.has(p.id) ? crypto.randomUUID() : p.id;
    taken.add(newId);
    return { id: newId, name: p.name.trim(), favorite: p.favorite,
      setup: Object.fromEntries(Object.keys(defaultSetup).map(key=>[key,p.setup[key]])) };
  });
  return [...current, ...incoming];
}
