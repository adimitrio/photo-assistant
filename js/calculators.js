
import { activeEquipment } from './assistant.js';
import { depthOfField, equivalentTime, allowedApertures, handTime, ndTime, number, parseShutter, timeText, fText } from './photography.js';
import { check, input, panelTitle, select } from './ui.js';

const tools = {
  dof:'Profundidad e hiperfocal', field:'Focal equivalente y pulso', exposure:'Equivalencia de exposición', nd:'Filtro ND'
};
const showDistance = distance => Number.isFinite(distance) ? number(distance,3) + ' m' : '∞';
export function mountCalculators(root,app) {
  const { lens,camera } = activeEquipment(app.state);
  const setup = app.state.setup;
  const allowed = allowedApertures(lens,setup.focal);
  const defaultAperture = allowed.reduce((a,b)=>Math.abs(a-5.6) < Math.abs(b-5.6) ? a : b);
  const apertures = allowed.map(a=>[a,fText(a)]);
  const numeric = (name,title,value,min,max) => input(name,title,value,'type="number" min="' + min + '" max="' + max + '" step="any" required');
  const focal = numeric('focal','Distancia focal (mm)',setup.focal,lens.min,lens.max);
  const crop = numeric('crop','Factor de recorte',camera.crop,.5,12);
  const aperture = select('aperture','Apertura',apertures,defaultAperture);
  const time = input('time','Tiempo original (s o fracción)','1/125','required maxlength="24"');
  const toolFields = {
    dof: focal + crop + aperture + numeric('distance','Distancia al sujeto (m)',3,.001,100000),
    field: focal + crop + check('stabilized','Estabilización (aprox. un paso)',setup.stabilization && (lens.oss || camera.ibis)),
    exposure: aperture + time + numeric('iso','ISO original',100,1,4096000) +
      select('nextA','Nueva apertura',apertures,allowed.reduce((a,b)=>Math.abs(a-8) < Math.abs(b-8) ? a : b)) +
      numeric('nextIso','Nuevo ISO',100,1,4096000),
    nd:time + numeric('stops','Pasos del filtro ND',6,0,20)
  };
  const descriptions = {
    dof:'Modelo de lente delgada con círculo de confusión de 0,03 mm ÷ recorte. La nitidez percibida depende del tamaño de salida y la distancia de observación.',
    field:'Equivalencia = focal × recorte. El límite de pulso parte de 1 ÷ focal equivalente. El efecto real de la estabilización, la técnica y el movimiento cambia entre tomas.',
    exposure:'Con la misma luz ambiente: tiempo nuevo = tiempo original × (f nuevo / f original)² × (ISO original / ISO nuevo). El brillo se estima con una respuesta lineal.',
    nd:'Tiempo con filtro = tiempo original × 2 elevado a los pasos del ND. Incluye 10 pasos para un ND1000 aproximado. Para más de 30 s, verificá si tu cámara necesita Bulb.'
  };

  root.innerHTML = '<section class="panel stack">' + panelTitle('sliders','Calculadoras fotográficas') +
    select('tool','Herramienta',Object.entries(tools),'dof') +
    '<form id="calc-form" class="stack"><div class="fields" id="calc-fields"></div><button class="primary">Calcular</button></form>' +
    '<div id="calc-output" class="callout" aria-live="polite"></div><p id="calc-hint" class="hint"></p></section>';
  const selector = root.querySelector('[name=tool]');
  const form = root.querySelector('#calc-form');
  const out = root.querySelector('#calc-output');
  function syncAperture() {
    if (selector.value !== 'dof') return;
    const f = form.elements.focal.valueAsNumber;
    if (f >= lens.min && f <= lens.max) {
      const choices = allowedApertures(lens,f);
      const current = Number(form.elements.aperture.value);
      form.elements.aperture.replaceChildren(...choices.map(value=>new Option(fText(value),value)));
      form.elements.aperture.value = choices.includes(current) ? current : choices[0];
    }
  }
  function calculate() {
    const tool = selector.value;
    const raw = Object.fromEntries(new FormData(form));
    if (tool === 'dof') {
      const data = depthOfField(+raw.focal,+raw.aperture,+raw.distance,+raw.crop);
      out.textContent = data ? 'Hiperfocal ' + showDistance(data.hyper) + ' · Desde ' + showDistance(data.near) + ' hasta ' +
        showDistance(data.far) + ' · Profundidad total ' + showDistance(data.total) : 'Ingresá una distancia al sujeto mayor que la longitud focal.';
      return;
    }
    if (tool === 'field') {
      const exact = handTime(+raw.focal,+raw.crop,raw.stabilized === 'on');
      const denominator = Math.ceil(1/exact);
      out.textContent = number(+raw.focal * +raw.crop) + ' mm equivalentes · A mano alzada, empezá en ' +
        (denominator > 1 ? '1/' + denominator + ' s' : timeText(exact)) + ' o más rápido.';
      return;
    }
    const parsed = parseShutter(raw.time);
    if (!(parsed > 0) || !Number.isFinite(parsed)) {
      out.textContent = 'Ingresá un tiempo válido, por ejemplo 1/125 o 0,5.';
      return;
    }
    const result = tool === 'nd' ? ndTime(parsed,+raw.stops) : equivalentTime(+raw.aperture,parsed,+raw.iso,+raw.nextA,+raw.nextIso);
    out.textContent = 'Tiempo calculado: ' + (result > 0 && Number.isFinite(result) ? (result < .00001 ? result.toExponential(3) + ' s' : timeText(result)) :
      'Fuera del rango de cálculo') + (result > 30 && Number.isFinite(result) ? ' · ' + number(result/60) + ' min.' : '');
  }
  function choose() {
    root.querySelector('#calc-fields').innerHTML = toolFields[selector.value];
    root.querySelector('#calc-hint').textContent = descriptions[selector.value];
    calculate();
  }
  selector.addEventListener('change',choose);
  form.addEventListener('change',event=>{ if (event.target.name === 'focal') syncAperture(); });
  form.addEventListener('submit',event=>{event.preventDefault(); calculate();});
  choose();
}
