
export const lights = {
  intense: ['Sol intenso', 16], sun: ['Día soleado', 15], cloudy: ['Día nublado', 13],
  shade: ['Sombra', 11], golden: ['Hora dorada', 11], blue: ['Hora azul', 7],
  indoor: ['Interior iluminado', 8], dim: ['Interior con poca luz', 5],
  night: ['Noche con iluminación artificial', 5], dark: ['Noche con muy poca iluminación', 1]
};
export const motions = { still: 'Estático', pose: 'Personas posando', moderate: 'Movimiento moderado', fast: 'Movimiento rápido' };
export const goals = { sharp: 'Máxima nitidez', blur: 'Fondo desenfocado', depth: 'Mayor profundidad de campo', freeze: 'Congelar movimiento', flow: 'Mostrar movimiento', clean: 'Minimizar ruido' };

// Nombre, icono, apertura inicial, denominador de velocidad, estrategia, sugerencia de campo.
export const scenes = {
  landscape: ['Paisajes', 'mountain', 8, 0, 'A', 'Enfocá un elemento intermedio y verificá también el primer plano.'],
  portrait: ['Retrato individual', 'person', 2, 125, 'A', 'Enfocá el ojo más cercano y separá a la persona del fondo.'],
  group: ['Retrato grupal', 'group', 5.6, 160, 'A', 'Ubicá a las personas en un mismo plano y ampliá la profundidad si hay varias filas.'],
  backdrop: ['Personas con paisaje de fondo', 'mountain', 8, 160, 'A', 'Buscá una distancia que deje aire alrededor de las personas y mantenga visible el paisaje.'],
  street: ['Fotografía urbana', 'city', 5.6, 125, 'A', 'Anticipá por dónde va a pasar el sujeto y cuidá los bordes del encuadre.'],
  streetNight: ['Fotografía urbana nocturna', 'moon', 2, 125, 'A', 'Acercate a una fuente de luz y dejá que las sombras conserven el clima nocturno.'],
  inside: ['Interiores', 'home', 2.8, 125, 'A', 'Aprovechá una ventana o rebotá el flash en un techo neutro si tu equipo lo permite.'],
  concert: ['Recitales', 'activity', 2, 320, 'M', 'Medí sobre un rostro iluminado y verificá que los canales del histograma conserven detalle.'],
  sports: ['Deportes', 'activity', 4, 1000, 'S', 'Seguí el movimiento antes de disparar y hacé ráfagas cortas.'],
  animals: ['Animales', 'target', 4, 500, 'S', 'Seguí la cabeza y probá una ráfaga corta cuando cambie la postura.'],
  waterFreeze: ['Cascadas con agua congelada', 'water', 4, 1000, 'S', 'Revisá las gotas a tamaño completo y ajustá la velocidad según el caudal.'],
  waterSilk: ['Cascadas con efecto seda', 'water', 8, 0, 'M', 'Probá desde medio segundo y ajustá según el caudal. Usá trípode y disparador retardado.'],
  lake: ['Lagos nocturnos', 'moon', 5.6, 0, 'M', 'Enfocá una luz lejana o una orilla contrastada antes de pasar a enfoque manual.'],
  sunset: ['Atardeceres', 'sun', 8, 0, 'A', 'Protegé el color del cielo y revisá si las siluetas tienen el detalle que buscás.'],
  stars: ['Fotografía de estrellas', 'star', 1.7, 0, 'M', 'Ampliá una estrella en pantalla y enfocá manualmente hasta verla lo más pequeña posible.'],
  details: ['Fotografía de objetos y detalles', 'target', 5.6, 0, 'A', 'Enfocá el detalle principal y comprobá la profundidad de campo a la distancia real de trabajo.']
};

export const defaultLens = {
  id: 'viltrox-25', brand: 'Viltrox', model: 'AF 25mm f/1.7', min: 25, max: 25,
  wide: 1.7, tele: 1.7, closed: 16, oss: false, focus: 'AF/MF', notes: ''
};
export const defaultCamera = { id: 'a6400', brand: 'Sony', model: 'Alpha a6400', crop: 1.5, ibis: false, notes: '' };
export const defaultSetup = { scene: 'portrait', light: 'golden', motion: 'pose', goal: 'blur', lensId: defaultLens.id,
  focal: 25, tripod: false, flash: false, stabilization: true };
export const initialPresets = [
  ['Paisaje soleado', 'landscape', 'sun', 'still', 'sharp'],
  ['Personas con volcán o montaña de fondo', 'backdrop', 'sun', 'pose', 'depth'],
  ['Saltos de agua', 'waterSilk', 'cloudy', 'still', 'flow', true],
  ['Retrato nocturno en jardín', 'portrait', 'night', 'pose', 'blur'],
  ['Personas dentro de una casa', 'inside', 'indoor', 'pose', 'sharp'],
  ['Lago nocturno con trípode', 'lake', 'dark', 'still', 'clean', true],
  ['Fotografía urbana nocturna', 'streetNight', 'night', 'moderate', 'sharp'],
  ['Recital cerca del escenario', 'concert', 'night', 'fast', 'freeze']
].map(([name, scene, light, motion, goal, tripod = false], index) =>
  ({ id: 'preset-' + index, name, favorite: false, setup: { ...defaultSetup, scene, light, motion, goal, tripod } }));
