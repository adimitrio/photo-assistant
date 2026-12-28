
import { lights } from '../data/scenes.js';
import { activeEquipment } from './assistant.js';
import { brightness, fText, handTime, nearest, parseShutter, shutterSteps, timeText, number } from './photography.js';
import { readExif } from './exif.js';
import { esc, heading, input, panelTitle, select } from './ui.js';

// Título, causa, alternativa, prevención, recuperación, punto de partida en Camera Raw.
export const issues = {
  dark:['Foto demasiado oscura','Faltó luz en el sensor o el exposímetro priorizó una parte brillante.','Abrí el diafragma o alargá el tiempo si el sujeto lo permite. En A, probá +0,7 EV.','Revisá el histograma y hacé una toma de prueba con el sujeto en la luz que vas a usar.','Un RAW puede recuperar sombras con señal. Al levantarlas también se hace visible el ruido.','Exposición +0,3 a +1 EV, Sombras +15 a +35.'],
  bright:['Foto demasiado clara','Pudo entrar demasiada luz o la medición pudo compensar una escena dominada por sombras.','Acortá el tiempo o bajá el ISO. En A, probá −0,7 EV.','Verificá que el histograma conserve detalle en las zonas claras importantes.','Bajá el brillo de las zonas con datos. Un blanco totalmente recortado conserva poco o ningún detalle.','Exposición −0,3 a −1 EV, Iluminaciones −20 a −50.'],
  noise:['Exceso de ruido','Poca luz capturada, alto ISO o sombras levantadas agresivamente.','Abrí el diafragma, acercá una fuente de luz o usá trípode con una escena quieta.','Capturá la mayor luz que permita el movimiento y revisá las sombras a tamaño completo.','Reducí el ruido en RAW y contrastá el resultado con la pérdida de textura.','Detalle: luminancia 15–35, color 20–30. Revisá al 100 %.'],
  shake:['Foto movida','Puede ser movimiento del sujeto o trepidación. Mirá si las estelas aparecen en todo el cuadro o solo en el sujeto.','Probá 1/250 s para personas que se mueven y 1/500 s o más rápido para acción.','Estabilizá la cámara o usá un apoyo para escenas quietas.','Una estela leve puede disimularse a tamaño de salida chico.','Detalle: enfoque moderado y máscara alta; evaluá el resultado al 100 %.'],
  focus:['Sujeto desenfocado','El AF pudo enganchar el fondo o el sujeto pudo salir del plano de foco.','Probá AF-C con seguimiento para movimiento o AF-S con Punto flexible para un sujeto quieto.','Verificá el cuadro de enfoque y ampliá el ojo en reproducción.','El enfoque local puede mejorar el contraste de bordes con detalle existente.','Máscara de sujeto: Textura +5 a +15 si hay detalle real.'],
  busy:['Fondo demasiado enfocado','El diafragma puede estar muy cerrado o el fondo muy cerca del sujeto.','Usá la apertura más amplia que te dé foco suficiente, acercate y alejales el fondo.','Elegí el fondo antes de ajustar la apertura.','Podés reducir el contraste del fondo con una máscara.','Invertí una máscara de sujeto y probá Textura −15 o Claridad −10.'],
  blur:['Fondo demasiado desenfocado','La profundidad de campo pudo ser chica por una apertura amplia o por enfocar muy cerca.','Probá f/5,6–f/8 si tu lente lo permite y retrocedé para ganar profundidad.','Alineá a las personas y comprobá el plano posterior ampliando la foto.','El detalle fuera de foco queda limitado por la captura.','Ajustá Textura con una máscara solo si el fondo conserva detalle.'],
  backlit:['Personas oscuras con fondo iluminado','La cámara pudo exponer para el fondo o la escena pudo exceder el rango dinámico.','Probá luz de relleno, cambiá el ángulo o ajustá la compensación mientras vigilás el cielo.','Ubicá las caras hacia una fuente suave y revisá exposiciones del fondo y de la piel.','Levantá las caras con una máscara sobre RAW y vigilá el ruido.','Máscara de personas: Exposición +0,3 a +0,8 EV, Sombras +15 a +30.'],
  sky:['Cielo quemado','Es probable que haya altas luces recortadas por el contraste entre cielo y suelo.','Reducí exposición, probá el modo de medición Iluminación en la a6400 o hacé un horquillado si la escena queda quieta.','Revisá histograma y cebra en las zonas de cielo con textura.','Un RAW puede recuperar canales con datos. Un área recortada en todos los canales tiene alcance limitado.','Máscara de cielo: Iluminaciones −30 a −70 y Blancos −10 a −30.'],
  soft:['Falta de nitidez','Revisá si es foco, trepidación, difracción, reducción de ruido o falta de contraste.','Compará una toma a f/5,6–f/8 con una velocidad más rápida.','Ampliá el detalle y cambiá una variable por vez.','El enfoque de salida mejora bordes existentes; una toma nítida sigue siendo la mejor base.','Detalle: enfoque 25–50, radio 0,7–1,0 y máscara 50–80.'],
  color:['Colores incorrectos','La luz mixta, el balance de blancos o el perfil pueden desviar los colores.','Probá un preset que coincida con la luz principal o usá una referencia gris.','Guardá RAW si esperás cambiar el balance o trabajar con luces mezcladas.','En RAW, ajustá temperatura y matiz. Si hay mezcla de luz, usá máscaras locales.','Usá el cuentagotas en una superficie neutra; afiná Temperatura y Matiz.'],
  stage:['Luces de recital sobreexpuestas','Los reflectores pueden recortar uno o más canales incluso si la escena general parece oscura.','Probá M, 1/320–1/500 s y una apertura amplia. Ajustá ISO según la luz de los rostros.','Revisá el histograma RGB en reproducción y anticipá cambios de luz.','Bajá iluminaciones en los canales que todavía guardan datos.','Iluminaciones −25 a −60, Blancos −10 a −25 y ajuste local de saturación si hace falta.']
};

export function diagnose(issue, info, camera, stabilized = false) {
  const { aperture, shutter, iso, focal, mode, light } = info;
  const evDelta = brightness(aperture,shutter,iso,lights[light][1]);
  const safe = handTime(focal,camera.crop,stabilized);
  const flags = [];
  if (shutter > safe) flags.push(timeText(shutter) + ' supera el tiempo orientativo a mano alzada de ' + timeText(nearest(shutterSteps,safe)) + '.');
  if (aperture >= 11) flags.push(fText(aperture) + ' puede restar detalle por difracción.');
  if (iso >= 1600) flags.push('ISO ' + iso + ' puede hacer más visible el ruido, especialmente en sombras con poca señal.');
  if (issue === 'blur' && aperture < 4) flags.push(fText(aperture) + ' puede dar poca profundidad a distancias cortas.');
  if (issue === 'busy' && aperture >= 5.6) flags.push('Con ' + fText(aperture) + ', probá una apertura más amplia y más separación del fondo.');
  if (issue === 'stage' && shutter > 1/250) flags.push('Los movimientos en el escenario pueden dejar estela a esta velocidad.');
  if (Math.abs(evDelta) > 1) flags.push('Contra la luz elegida, el ajuste daría un brillo ' + (evDelta < 0 ? 'menor' : 'mayor') + ' por unos ' + number(Math.abs(evDelta),1) + ' EV. Confirmalo con tu foto.');
  if (mode === 'AUTO') flags.push('Para controlar el ajuste que identificaste, probá A, S o M según la escena.');
  return { issue:issues[issue], flags };
}

export function mountDiagnostic(root,app) {
  const { camera,lens } = activeEquipment(app.state);
  root.innerHTML = heading('activity','¿Qué salió mal en mi foto?','Ingresá los valores de la toma y revisá causas posibles y ajustes para la próxima.') +
    '<div class="columns equal"><form id="diagnostic-form" class="panel stack">' + panelTitle('sliders','Datos de la toma') +
    '<label class="field">Cargar EXIF de un JPEG<input id="exif" type="file" accept=".jpg,.jpeg,image/jpeg"></label><p id="exif-status" class="hint" role="status">El archivo se lee en tu dispositivo.</p>' +
    select('issue','Problema',Object.entries(issues).map(([key,item])=>[key,item[0]]),'dark') + '<div class="fields">' +
    input('aperture','Apertura (f/)',8,'type="number" min="0.5" max="128" step="any" required') +
    input('shutter','Velocidad (s o fracción)','1/125','type="text" required maxlength="24"') +
    input('iso','ISO',100,'type="number" min="1" max="4096000" required') +
    input('focal','Focal (mm)',app.state.setup.focal,'type="number" min="1" max="2000" step="any" required') +
    select('mode','Modo',['AUTO','P','A','S','M','M + ISO AUTO'].map(mode=>[mode,mode]),'A') +
    select('light','Iluminación',Object.entries(lights).map(([key,[label]])=>[key,label]),'cloudy') +
    '</div><button class="primary">Ver diagnóstico</button></form><section class="panel stack diagnostic-output" id="diagnostic-output" aria-live="polite">' +
    panelTitle('activity','Diagnóstico') + '<p>Completá los datos para ver el diagnóstico.</p></section></div>';
  const form = root.querySelector('#diagnostic-form');
  const status = root.querySelector('#exif-status');
  form.elements.shutter.addEventListener('input',()=>form.elements.shutter.setCustomValidity(''));
  root.querySelector('#exif').addEventListener('change',async event=>{
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 80*1024*1024) throw new Error('Elegí un JPEG de hasta 80 MB.');
      const data = readExif(await file.arrayBuffer());
      let count = 0;
      for (const [key,value] of Object.entries(data)) {
        if (value === undefined) continue;
        form.elements[key].value = key === 'shutter' && value <= .25 && Math.abs(1/value-Math.round(1/value)) < .01 ? '1/' + Math.round(1/value) : String(value);
        count++;
      }
      form.elements.shutter.setCustomValidity('');
      status.textContent = count ? 'Leímos ' + count + ' datos EXIF. Completá el problema y la iluminación.' : 'El JPEG no incluye datos EXIF de captura compatibles.';
    } catch (error) { status.textContent = error.message; }
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const shutter = parseShutter(data.shutter);
    if (!(shutter > 0 && shutter <= 86400)) {
      form.elements.shutter.setCustomValidity('Ingresá una velocidad válida, por ejemplo 1/125 o 0,5.');
      form.elements.shutter.reportValidity();
      return;
    }
    const { issue,flags } = diagnose(data.issue,{ ...data, shutter, aperture:Number(data.aperture), focal:Number(data.focal), iso:Number(data.iso) },
      camera,app.state.setup.stabilization && (lens.oss || camera.ibis));
    root.querySelector('#diagnostic-output').innerHTML = panelTitle('activity',issue[0]) +
      (flags.length ? '<div class="callout"><strong>Parámetros para revisar</strong><ul>' + flags.map(text=>'<li>' + esc(text) + '</li>').join('') + '</ul></div>' : '') +
      ['Posibles causas','Configuración alternativa','Para la próxima toma','Recuperación en edición','Adobe Camera Raw'].map((title,index)=>
        '<div><h3>' + title + '</h3><p>' + issue[index+1] + '</p></div>').join('');
  });
}
