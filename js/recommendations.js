
import { lights, scenes } from '../data/scenes.js';
import { allowedApertures, nearest, shutterSteps, isoSteps, ev, handTime, timeText, fText, signed, clamp } from './photography.js';

const groupScenes = ['group', 'backdrop'];
const humanScenes = ['portrait', 'group', 'backdrop', 'inside', 'concert'];
const longScenes = ['waterSilk', 'lake', 'stars'];
const modeNames = { A: 'Prioridad de apertura', S: 'Prioridad de velocidad', M: 'Exposición manual', P: 'Programa automático' };
const motionSpeed = { still: 0, pose: 125, moderate: 250, fast: 640 };
const whiteBalance = { shade: 'Sombra', cloudy: 'Nublado', sun: 'Luz diurna', intense: 'Luz diurna', stars: '3500–4200 K', concert: 'AWB o Kelvin fijo' };

export function recommend(setup, lens, camera, format = 'RAW') {
  const { scene, light, motion, goal, tripod, flash } = setup;
  const focal = clamp(setup.focal, lens.min, lens.max);
  const stabilized = setup.stabilization && (lens.oss || camera.ibis);
  const [, , baseAperture, sceneSpeed, baseMode, sceneTip] = scenes[scene];
  const ambient = lights[light][1];
  const group = groupScenes.includes(scene);
  const long = longScenes.includes(scene) || (goal === 'flow' && motion !== 'still');
  const freeze = goal === 'freeze' || ['sports','animals','waterFreeze'].includes(scene);
  const mode = scene === 'concert' || long ? 'M' : freeze ? 'S' :
    scene === 'street' && ambient >= 13 && goal === 'clean' && motion === 'still' ? 'P' : baseMode;
  const fixedISO = long && scene !== 'stars';
  const apertures = allowedApertures(lens, focal);
  const cap = goal === 'clean' ? 1600 : scene === 'concert' || scene === 'stars' || freeze ? 6400 : 3200;
  const targetAperture = scene === 'stars' || (goal === 'blur' && !group) ? apertures[0] :
    goal === 'depth' || long && scene !== 'lake' ? 8 : group ? baseAperture :
    ambient <= 7 && !tripod && !freeze ? Math.min(baseAperture, 2.8) : baseAperture;
  const subjectSpeed = Math.max(sceneSpeed, motionSpeed[motion], freeze ? 500 : 0);
  const hand = handTime(focal, camera.crop, stabilized);
  const maxTime = Math.min(tripod ? 30 : hand, subjectSpeed ? 1/subjectSpeed : 30);
  const safe = shutterSteps.find(t=>t <= maxTime) ?? 1/4000;
  let aperture = nearest(apertures, targetAperture);
  const comp = scene === 'concert' || scene === 'sunset' ? -0.7 : 0;
  const targetEV = ambient - comp;
  let time = safe;
  if (scene === 'stars') time = nearest(shutterSteps, Math.min(20, 300/(focal*camera.crop)));
  else if (scene === 'waterSilk') time = .5;
  else if (scene === 'lake') time = nearest(shutterSteps, clamp(aperture ** 2 / 2 ** targetEV, .5, 30));
  else if (long) time = .125;
  else if (mode === 'A' || mode === 'P') time = nearest(shutterSteps, Math.min(safe, aperture ** 2 / 2 ** targetEV));
  if (mode === 'S' || mode === 'P') aperture = nearest(apertures, Math.sqrt(time * 2 ** targetEV));
  const requiredISO = 100 * 2 ** (ev(aperture, time) - targetEV);
  const iso = fixedISO ? 100 : nearest(isoSteps.filter(value=>value <= cap), requiredISO);
  const ndStops = long && scene !== 'stars' ? Math.max(0, Math.ceil(ambient - ev(aperture, time))) : 0;
  const metered = mode === 'A' || mode === 'P';
  const estimatedTime = metered && requiredISO > cap ? nearest(shutterSteps, aperture ** 2 / (2 ** targetEV * cap / 100)) : time;
  const warnings = [];
  if (!fixedISO && requiredISO > cap * 1.12) warnings.push(metered ? 'El ISO necesario puede superar el tope. La cámara puede bajar la velocidad y generar movimiento.' : 'Con el tope de ISO elegido, la toma podría quedar oscura. Revisá la luz y el fotómetro.');
  if (iso >= 3200) warnings.push('ISO alto. Revisá el ruido de las sombras y priorizá una buena exposición.');
  if (!tripod && (long || estimatedTime > hand * 1.05)) warnings.push('Hay riesgo de trepidación. Usá un trípode o una velocidad más rápida.');
  if (subjectSpeed && estimatedTime > 1/subjectSpeed * 1.05 && !['waterSilk','waterFreeze'].includes(scene)) warnings.push('El sujeto puede salir movido a esta velocidad.');
  if (aperture >= 11) warnings.push('A partir de f/11 podría notarse pérdida de detalle por difracción en APS-C.');
  if (group && (aperture < 5.6 || goal === 'blur')) warnings.push('Revisá la profundidad de campo. Alineá las caras en un mismo plano o cerrá un poco el diafragma.');
  if (goal === 'flow' && group) warnings.push('El efecto de movimiento puede emborronar las caras. Hacé además una toma con velocidad suficiente para congelarlas.');
  if (requiredISO < 80 && !ndStops) warnings.push('Podría sobrar luz incluso a ISO 100. Elegí un tiempo más corto o cerrá el diafragma.');
  if (fixedISO && requiredISO > 120) warnings.push('La lectura orientativa indica falta de luz. Alargá el tiempo o subí el ISO según el efecto buscado.');
  const moving = ['moderate','fast'].includes(motion) || ['concert','sports','animals'].includes(scene);
  const manualFocus = lens.focus === 'MF' || scene === 'stars' || scene === 'lake';
  const explanations = {
    A: 'Elegís la apertura según la profundidad de campo que querés. Con ISO AUTO, la cámara combina velocidad e ISO para exponer.',
    S: 'Fijás la velocidad para controlar el movimiento. La cámara ajusta apertura e ISO dentro del rango disponible.',
    M: fixedISO ? 'Fijás los tres parámetros para sostener el efecto y repetir la exposición entre tomas.' : 'Fijás apertura y velocidad para sostener el aspecto y el movimiento. El ISO AUTO acompaña los cambios de luz.',
    P: 'La cámara propone apertura y velocidad. Podés girar el dial para desplazar la combinación manteniendo la exposición.'
  };
  const rows = [
    ['Apertura', fText(aperture), ['A','M'].includes(mode) ? 'Configurás' : 'Automática'],
    ['Velocidad', timeText(estimatedTime), metered ? 'Estimada · automática' : 'Configurás'],
    ['ISO', fixedISO ? '100 fijo' : 'AUTO', fixedISO ? 'Configurás' : 'Automático'],
    ['Rango ISO AUTO', fixedISO ? 'No aplica' : '100–' + cap, 'Configurás'],
    ['Velocidad mín. ISO AUTO', metered ? timeText(safe) : 'No aplica', 'Configurás en A/P'],
    ['Compensación', fixedISO ? 'Ajustá con el fotómetro' : signed(comp) + ' EV', 'Configurás'],
    ['Modo de enfoque', manualFocus ? 'MF' : moving ? 'AF-C' : 'AF-S', 'Configurás'],
    ['Área de enfoque', manualFocus ? 'Ampliación de enfoque' : moving ? 'Zona o Seguimiento' : 'Punto flexible', 'Configurás'],
    ['Detección de ojos', manualFocus ? 'Desactivada' : humanScenes.includes(scene) ? 'Persona' : scene === 'animals' ? 'Animal (firmware 2.00+)' : 'Opcional', 'Configurás'],
    ['Medición', scene === 'concert' ? 'Iluminación' : 'Multi', 'Configurás'],
    ['Balance de blancos', whiteBalance[scene] ?? whiteBalance[light] ?? 'AWB', 'Configurás'],
    ['Disparo', moving ? 'Continuo medio' : long ? 'Individual · temporizador' : 'Individual', 'Configurás'],
    ['Formato', format, 'Configurás']
  ];
  return { mode, modeName: modeNames[mode], aperture, time: estimatedTime, iso, fixedISO, rows, warnings,
    explanation: explanations[mode], checks: sceneTip + ' Confirmá histograma, foco y velocidad en una toma de prueba.',
    dark: (fixedISO ? 'Alargá la exposición o subí el ISO.' : 'Revisá si el ISO llegó al tope. Abrí el diafragma si hay margen o agregá luz.') +
      (flash ? scene === 'concert' ? ' Consultá las reglas del lugar antes de usar flash.' : ' Podés probar flash de relleno si la distancia lo permite.' : ''),
    movement: 'Probá una velocidad un paso más rápida si se mueve el sujeto. Si se mueve todo el cuadro, afirmá la cámara o usá trípode.',
    noise: 'Capturá más luz con mayor apertura o más tiempo, según la profundidad y el movimiento que toleres.',
    alternative: 'Con más luz, bajá el ISO o cerrá el diafragma un paso. Con menos luz, priorizá el parámetro que define tu foto. ' +
      (ndStops ? 'Para conservar este tiempo probá un ND de unos ' + ndStops + ' pasos.' : long ? 'Usá trípode y temporizador de 2 s.' : 'Si la escena queda quieta, el trípode te permite alargar el tiempo.') };
}
