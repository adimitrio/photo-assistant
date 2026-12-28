
import { lights } from '../data/scenes.js';
import { activeEquipment } from './assistant.js';
import { allowedApertures, shutterSteps, isoSteps, clamp, nearest, brightness, ev, handTime, depthOfField, fText, timeText, signed, number } from './photography.js';
import { check, esc, heading, panelTitle, select } from './ui.js';

const example = { a:14,t:1/4000,i:2500 };
const alternative = { a:8,t:1/500,i:100 };
const labels = { a:'Apertura', t:'Velocidad', i:'ISO' };
const printers = { a:fText, t:timeText, i:value=>String(value) };
const image = new Image();
image.src = new URL('../assets/images/patagonia.jpg',import.meta.url);

export function findEquivalent(scales, values, locked, target, ambient, changed, different = false) {
  const aOptions = locked.a || changed === 'a' ? [values.a] : scales.a;
  const tOptions = locked.t || changed === 't' ? [values.t] : scales.t;
  const iOptions = locked.i || changed === 'i' ? [values.i] : scales.i;
  let best = { ...values, error: Infinity, score: Infinity };
  for (const a of aOptions) for (const t of tOptions) for (const i of iOptions) {
    if (different && a === values.a && t === values.t && i === values.i) continue;
    const error = Math.abs(brightness(a,t,i,ambient)-target);
    const change = Math.abs(Math.log2((a/values.a)**2)) + Math.abs(Math.log2(t/values.t)) + Math.abs(Math.log2(i/values.i));
    const score = error <= .17 ? .01 * change + .035 * error : 1 + error + .001 * change;
    if (score < best.score) best = { a,t,i,error,score };
  }
  return best;
}

function draw(canvas, photo, ambient, focal, crop, stabilized) {
  if (!image.complete || !image.naturalWidth || canvas.closest('[hidden]')) return;
  const ctx = canvas.getContext('2d');
  const { width:w,height:h } = canvas;
  const gain = clamp(2 ** (brightness(photo.a,photo.t,photo.i,ambient)*.65),.08,4);
  const blur = clamp(3 * Math.log2(5.6/photo.a),0,8);
  const motion = clamp(Math.log2(photo.t/handTime(focal,crop,stabilized)) * 3,0,15);
  const noise = clamp(2 + (Math.log2(photo.i/100) + Math.max(0,ev(photo.a,photo.t)-ambient-Math.log2(photo.i/100))) * 3,2,27);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.filter = 'brightness(' + gain + ')';
  ctx.drawImage(image,0,0,w,h);
  if (blur > .3) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,w,h*.49);
    ctx.clip();
    ctx.filter = 'brightness(' + gain + ') blur(' + blur + 'px)';
    ctx.drawImage(image,-6,-6,w+12,h+12);
    ctx.restore();
  }
  if (motion > .2) {
    ctx.globalAlpha = .34;
    ctx.drawImage(image,motion,0,w,h);
    ctx.drawImage(image,-motion,0,w,h);
  }
  ctx.restore();
  const pixels = ctx.getImageData(0,0,w,h);
  for (let i = 0; i < pixels.data.length; i+=4) {
    const grain = ((Math.imul((i+17) ^ (i >>> 9), 1597334677) >>> 17)/32768 - .5) * noise;
    pixels.data[i] += grain;
    pixels.data[i+1] += grain;
    pixels.data[i+2] += grain;
  }
  ctx.putImageData(pixels,0,0);
}

export function mountSimulator(root, app) {
  const { lens,camera } = activeEquipment(app.state);
  const { focal, tripod, stabilization } = app.state.setup;
  const stabilized = stabilization && (camera.ibis || lens.oss);
  const scales = { a:allowedApertures(lens,focal), t:shutterSteps, i:isoSteps };
  const defaults = { a:nearest(scales.a,5.6), t:1/250, i:100 };
  const locked = { a:false,t:false,i:false };
  let current = { ...defaults }, before = { ...defaults }, ambient = 13, beforeAmbient = 13, target = brightness(current.a,current.t,current.i,ambient);
  let frame = 0;
  root.innerHTML = heading('sliders','Simulador de exposición','Explorá cómo la apertura, la velocidad y el ISO cambian una misma escena.') +
    '<div class="columns equal"><div class="stack"><section class="panel stack">' + panelTitle('camera','Vista de la escena') +
    '<div class="previews" id="previews"><figure class="preview" id="previous" hidden><canvas width="540" height="360" role="img" aria-label="Escena con los valores anteriores"></canvas><figcaption class="preview-label">Antes</figcaption></figure>' +
    '<figure class="preview"><canvas id="current" width="540" height="360" role="img" aria-label="Vista simulada de un lago patagónico"></canvas><figcaption class="preview-label" id="current-label">Vista previa</figcaption></figure></div>' +
    '<div class="actions"><button type="button" id="compare" aria-pressed="false">Comparar antes y después</button><button type="button" id="snapshot">Fijar antes</button></div>' +
    '<small>Simulación visual aproximada. Profundidad estimada a 3 m.</small></section><section class="panel stack">' +
    panelTitle('info','Ejemplo práctico') +
    '<p>f/14 · 1/4000 s · ISO 2500 → f/8 · 1/500 s · ISO 100</p>' +
    '<p class="hint">Abrir el diafragma y alargar el tiempo captura 24,5 veces más luz, unos 4,6 pasos. Bajar de ISO 2500 a 100 compensa unos 4,64 pasos. La diferencia de brillo teórico es de −0,03 EV. La alternativa suele dar sombras más limpias si 1/500 s alcanza para el movimiento y f/8 da suficiente profundidad.</p>' +
    '<button type="button" id="example">Cargar comparación del ejemplo</button></section></div><div class="stack"><section class="panel stack">' +
    panelTitle('sliders','Controles de exposición') + '<p class="hint" id="sim-lens">' + esc(lens.brand + ' ' + lens.model) + ' · ' + number(focal) + ' mm</p>' +
    select('ambient','Iluminación ambiental',Object.entries(lights).map(([key,[title]])=>[key,title]),'cloudy') +
    Object.entries(labels).map(([key,label])=>'<div class="sim-control"><div class="sim-label"><label for="sim-' + key + '">' + label +
      '</label><output id="out-' + key + '" for="sim-' + key + '"></output></div><input id="sim-' + key + '" data-scale="' + key +
      '" type="range" min="0" max="' + (scales[key].length-1) + '" step="1">' + check('lock-' + key,'Bloquear ' + label.toLowerCase(),false) + '</div>').join('') +
    check('equivalent','Mantener brillo al mover un control',false) +
    '<div class="actions"><button type="button" id="equivalent">Calcular equivalente</button><button type="button" id="reset">Restablecer</button></div>' +
    '<p class="hint" role="status" id="sim-feedback">Mové un control para ver el efecto.</p></section><section class="panel stack">' +
    panelTitle('target','Fotómetro y lectura') + '<div id="sim-readings"></div></section></div></div>';
  const get = selector=>root.querySelector(selector);
  function paint() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(()=>{
      if (!root.contains(get('#current'))) return;
      draw(get('#current'),current,ambient,focal,camera.crop,stabilized);
      draw(get('#previous canvas'),before,beforeAmbient,focal,camera.crop,stabilized);
    });
  }
  function update(message) {
    const { a,t,i } = current;
    const value = brightness(a,t,i,ambient);
    const lightRatio = (t / a**2) / (defaults.t / defaults.a**2) * 2**(ambient-13);
    const dof = depthOfField(focal,a,3,camera.crop);
    const motion = t > 1/125 ? tripod ? 'Bajo para la cámara · revisá el sujeto' : t > handTime(focal,camera.crop,stabilized) ? 'Alto a mano alzada' : 'Revisá el movimiento del sujeto' : 'Bajo · depende del sujeto';
    const noise = i >= 3200 || value < -2 ? 'Alto' : i >= 800 || value < -1 ? 'Medio' : 'Bajo';
    Object.keys(scales).forEach(key=>{
      const control = get('#sim-' + key);
      control.value = scales[key].indexOf(current[key]);
      control.disabled = locked[key];
      control.setAttribute('aria-valuetext',printers[key](current[key]));
      get('#out-' + key).textContent = printers[key](current[key]);
    });
    get('#sim-feedback').textContent = message;
    get('#sim-readings').innerHTML = '<p><strong>' + signed(value) + ' EV</strong> relativos al gris medio</p>' +
      '<div class="meter" aria-hidden="true"><span style="left:' + clamp((value+3)/6*100,0,100) + '%"></span></div><div class="meter-labels"><span>−3</span><span>0</span><span>+3</span></div>' +
      '<dl class="params">' + [
        ['Luz en el sensor',number(lightRatio,4) + '× frente a la referencia'], ['EV de los ajustes',number(ev(a,t),1)],
        ['Profundidad de campo',number(dof.near) + ' m a ' + (Number.isFinite(dof.far) ? number(dof.far) + ' m' : '∞')], ['Riesgo de movimiento',motion], ['Ruido estimado',noise]
      ].map(([k,v])=>'<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') +
      '</dl><svg class="iris" viewBox="0 0 100 100" role="img" aria-label="Abertura del diafragma"><circle cx="50" cy="50" r="45" fill="#30231f" stroke="currentColor"/>' +
      Array.from({length:6},(_,index)=>'<path d="M25 12 76 62" stroke="currentColor" opacity=".5" transform="rotate(' + index*60 + ' 50 50)"/>').join('') +
      '<circle cx="50" cy="50" r="' + clamp(28*Math.sqrt(scales.a[0]/a),8,29) + '" fill="#111" stroke="currentColor"/></svg>' +
      '<p class="hint">Luz física ∝ tiempo / apertura² para una escena dada. El ISO modifica el brillo registrado y amplifica la señal.</p>';
    paint();
  }
  function setComparison(on) {
    get('#compare').setAttribute('aria-pressed',String(on));
    get('#previous').hidden = !on;
    get('#previews').classList.toggle('compare',on);
    get('#current-label').textContent = on ? 'Después' : 'Vista previa';
  }
  function equivalent(changed, different = false) {
    const result = findEquivalent(scales,current,locked,target,ambient,changed,different);
    const { a,t,i,error } = result;
    if (different && error > .17) return 'No hay otra combinación equivalente con los bloqueos y límites actuales.';
    current = { a,t,i };
    return error > .17 ? 'No hay un equivalente cercano con esos bloqueos y límites. Diferencia: ' + number(error,2) + ' EV.' :
      'Brillo equivalente al objetivo de ' + signed(target) + ' EV. Diferencia: ' + number(error,2) + ' EV.';
  }
  root.querySelectorAll('[data-scale]').forEach(control=>control.addEventListener('input',()=>{
    const key = control.dataset.scale;
    const previous = current[key];
    current[key] = scales[key][Number(control.value)];
    const descriptions = { a:current.a < previous ? 'Abriste el diafragma: entra más luz y hay menos profundidad.' : 'Cerraste el diafragma: entra menos luz y hay más profundidad.',
      t:current.t > previous ? 'Alargaste el tiempo: capturás más luz y puede haber más movimiento.' : 'Acortaste el tiempo: capturás menos luz y hay menos movimiento.',
      i:current.i > previous ? 'Subiste el ISO: aumenta el brillo registrado con la misma luz física.' : 'Bajaste el ISO: disminuye el brillo registrado con la misma luz física.' };
    update(descriptions[key] + (get('[name=equivalent]').checked ? ' ' + equivalent(key) : ''));
  }));
  Object.keys(locked).forEach(key=>get('[name=lock-' + key + ']').addEventListener('change',event=>{
    locked[key] = event.target.checked;
    update(locked[key] ? labels[key] + ' bloqueada/o.' : labels[key] + ' disponible.');
  }));
  get('[name=ambient]').addEventListener('change',event=>{
    ambient = lights[event.target.value][1];
    update('Cambió la luz de la escena. ' + (get('[name=equivalent]').checked ? equivalent() : 'El brillo y la luz capturada cambiaron.'));
  });
  get('[name=equivalent]').addEventListener('change',event=>{
    if (event.target.checked) target = brightness(current.a,current.t,current.i,ambient);
    update(event.target.checked ? 'Brillo de referencia fijado en ' + signed(target) + ' EV.' : 'El brillo puede variar con cada ajuste.');
  });
  get('#equivalent').onclick = ()=>{
    const atTarget = Math.abs(brightness(current.a,current.t,current.i,ambient)-target) <= .17;
    update(equivalent(undefined,atTarget));
  };
  get('#compare').onclick = ()=>{setComparison(get('#previous').hidden);paint();};
  get('#snapshot').onclick = ()=>{
    before = {...current}; beforeAmbient = ambient;
    target = brightness(current.a,current.t,current.i,ambient);
    setComparison(true);
    update('Guardaste los valores actuales como referencia.');
  };
  get('#reset').onclick = ()=>{
    current = {...defaults}; before = {...defaults}; ambient = beforeAmbient = 13;
    target = brightness(current.a,current.t,current.i,ambient);
    get('[name=ambient]').value = 'cloudy'; get('[name=equivalent]').checked = false;
    Object.keys(locked).forEach(key=>{locked[key]=false; get('[name=lock-' + key + ']').checked=false;});
    setComparison(false); update('Valores iniciales restablecidos.');
  };
  get('#example').onclick = ()=>{
    before = {...example}; beforeAmbient = ambient;
    current = {...alternative,a:nearest(scales.a,alternative.a)};
    Object.keys(locked).forEach(key=>{locked[key]=false;get('[name=lock-' + key + ']').checked=false;});
    target = brightness(before.a,before.t,before.i,ambient);
    setComparison(true);
    update(current.a === 8 ? 'Ejemplo cargado. Compará el brillo y el ruido.' : 'El lente seleccionado no admite f/8. Se usó la apertura disponible más cercana.');
  };
  image.addEventListener('load',paint,{once:true});
  update('Mové un control para ver el efecto.');
}
