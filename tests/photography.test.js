
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedApertures, brightness, depthOfField, equivalentTime, handTime, ndTime, parseShutter, shutterSteps } from '../js/photography.js';
import { recommend } from '../js/recommendations.js';
import { defaultCamera, defaultLens, defaultSetup, goals, lights, motions, scenes } from '../data/scenes.js';
import { exportPresets, importPresets, loadState, saveState, storageKey, validateLens } from '../js/storage.js';
import { diagnose } from '../js/diagnostic.js';
import { readExif } from '../js/exif.js';

test('Luz física, equivalencia e ISO del ejemplo',()=>{
  const before = brightness(14,1/4000,2500,13);
  assert.ok(Math.abs(before-brightness(8,1/500,100,13)) < .04);
  assert.ok(Math.abs(equivalentTime(14,1/4000,2500,8,100)-1/500) < .00005);
  assert.equal(ndTime(1/125,10),8.192);
  assert.equal(handTime(25,1.5),1/37.5);
  assert.equal(parseShutter('1/125'),1/125);
  assert.equal(parseShutter('0,5'),.5);
  for (const value of ['1/0','0','NaN','3/4/5','0x10','']) assert.ok(Number.isNaN(parseShutter(value)));
});

test('Hiperfocal y profundidad de campo de 25 mm f/8',()=>{
  const data = depthOfField(25,8,3,1.5);
  assert.equal(data.hyper,3.93125);
  assert.ok(data.near < 3 && data.far > 3);
  assert.equal(depthOfField(25,8,5,1.5).far,Infinity);
  assert.equal(depthOfField(25,8,.01,1.5),null);
});

test('Inventario, presets y persistencia local',()=>{
  const backing = new Map();
  const storage = {getItem:key=>backing.get(key),setItem:(key,value)=>backing.set(key,value)};
  const state = loadState(storage);
  state.setup.tripod = true;
  saveState(state,storage);
  assert.deepEqual(loadState(storage),state);
  const incoming = importPresets(exportPresets(state),state.presets);
  assert.equal(incoming.length,16);
  assert.equal(new Set(incoming.map(preset=>preset.id)).size,16);
  assert.throws(()=>importPresets('{"version":2}',state.presets));
  const invalid = {...state.presets[0],setup:{...state.presets[0].setup,scene:'constructor'}};
  assert.throws(()=>importPresets(JSON.stringify({version:1,presets:[invalid]}),[]));
  backing.set(storageKey,'{');
  assert.equal(loadState(storage).setup.tripod,false);
  assert.ok(validateLens(defaultLens));
  assert.ok(!validateLens({...defaultLens, tele:2.8}));
});

test('Todas las escenas respetan el lente y los rangos de la a6400',()=>{
  const zoom = { ...defaultLens,min:18,max:200,wide:3.5,tele:6.3,closed:11 };
  assert.equal(allowedApertures(zoom,45)[0],6.3);
  for (const scene of Object.keys(scenes)) for (const light of Object.keys(lights)) for (const motion of Object.keys(motions)) for (const goal of Object.keys(goals)) {
    const setup = { ...defaultSetup, scene, light, motion, goal, focal:45 };
    const result = recommend(setup,zoom,defaultCamera);
    assert.ok(allowedApertures(zoom,45).includes(result.aperture));
    assert.ok(shutterSteps.includes(result.time));
    assert.ok(result.iso >= 100 && result.iso <= 6400);
    assert.match(result.mode,/^[ASMP]$/);
  }
  const rec = recommend({...defaultSetup,light:'dark',motion:'fast'},defaultLens,defaultCamera);
  assert.ok(rec.warnings.some(text=>text.includes('tope')));
  assert.notEqual(rec.rows.find(row=>row[0].startsWith('Velocidad mín.'))[1],'No aplica');
  const concert = recommend({...defaultSetup,scene:'concert',light:'night'},defaultLens,defaultCamera);
  assert.equal(concert.mode,'M');
  assert.equal(concert.rows.find(row=>row[0].startsWith('Velocidad mín.'))[1],'No aplica');
  const silk = recommend({...defaultSetup,scene:'waterSilk',light:'sun'},defaultLens,defaultCamera);
  assert.match(silk.alternative,/ND/);
});

test('Diagnóstico relaciona velocidad, apertura e ISO con los síntomas',()=>{
  const data = diagnose('soft',{aperture:16,shutter:.5,iso:6400,mode:'A',focal:25,light:'night'},defaultCamera);
  assert.equal(data.issue[0],'Falta de nitidez');
  assert.ok(data.flags.some(flag=>flag.includes('difracción')));
  assert.ok(data.flags.some(flag=>flag.includes('mano alzada')));
  assert.ok(data.flags.some(flag=>flag.includes('ISO 6400')));
});

function jpegExif(little) {
  const raw = new ArrayBuffer(96);
  const view = new DataView(raw);
  view.setUint16(0,0xffd8); view.setUint16(2,0xffe1); view.setUint16(4,90);
  view.setUint32(6,0x45786966);
  const tiff = new DataView(raw,12);
  const u16 = (offset,value)=>tiff.setUint16(offset,value,little);
  const u32 = (offset,value)=>tiff.setUint32(offset,value,little);
  u16(0,little ? 0x4949 : 0x4d4d); u16(2,42); u32(4,8); u16(8,1);
  u16(10,0x8769); u16(12,4); u32(14,1); u32(18,26); u16(26,3);
  u16(28,0x829a); u16(30,5); u32(32,1); u32(36,70); u32(70,1); u32(74,500);
  u16(40,0x8827); u16(42,3); u32(44,1); u16(48,2500);
  u16(52,0x8822); u16(54,3); u32(56,1); u16(60,3);
  view.setUint16(94,0xffd9);
  return raw;
}

test('EXIF local en ambos órdenes de bytes y JPEG sin EXIF',()=>{
  for (const little of [true,false]) {
    const metadata = readExif(jpegExif(little));
    assert.equal(metadata.shutter,1/500);
    assert.equal(metadata.iso,2500);
    assert.equal(metadata.mode,'A');
  }
  assert.deepEqual(readExif(Uint8Array.from([0xff,0xd8,0xff,0xd9]).buffer),{});
  assert.throws(()=>readExif(new ArrayBuffer(20)),/JPEG/);
});
