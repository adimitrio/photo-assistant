
import { fundamentals, modes, sonyGuide } from '../data/lessons.js';
import { mountCalculators } from './calculators.js';
import { details, heading } from './ui.js';

const sections = { basics:'Fundamentos', modes:'Modos de cámara', sony:'Sony a6400', calc:'Calculadoras' };
const modeLabels = ['Cómo funciona','Qué configurás','Qué decide la cámara','Cuándo usarlo','Ventajas y límites','Ejemplo práctico','Error frecuente'];

export function mountLearning(root,app) {
  root.innerHTML = heading('book','Aprender fotografía','Consultá los conceptos de exposición, practicá con tu a6400 y hacé cálculos para tus tomas.') +
    '<nav class="lesson-tabs" aria-label="Temas de aprendizaje">' +
    Object.entries(sections).map(([id,label])=>'<button type="button" data-topic="' + id + '" aria-pressed="false">' + label + '</button>').join('') +
    '</nav><div id="lesson-content"></div>';
  const body = root.querySelector('#lesson-content');
  const content = key=>{
    root.querySelectorAll('[data-topic]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.topic === key)));
    if (key === 'calc') { mountCalculators(body,app); return; }
    if (key === 'basics') body.innerHTML = '<section class="panel">' + fundamentals.map(([title,text],i)=>details(title,text,i===0)).join('') + '</section>';
    if (key === 'modes') body.innerHTML = '<section class="panel">' +
      modes.map(([title,...fields],index)=>'<details' + (index===2 ? ' open' : '') + '><summary>' + title + '</summary>' +
        fields.map((text,i)=>'<p><strong>' + modeLabels[i] + '</strong><br>' + text + '</p>').join('') + '</details>').join('') + '</section>';
    if (key === 'sony') body.innerHTML = '<section class="panel">' + sonyGuide.map(([title,text,href])=>
      '<details><summary>' + title + '</summary><p>' + text + '</p><p><a href="' + href + '" target="_blank" rel="noopener noreferrer">Ver guía oficial de Sony</a></p></details>').join('') + '</section>';
  };
  root.querySelector('.lesson-tabs').addEventListener('click',event=>{
    const button = event.target.closest('[data-topic]');
    if (button) { app.lesson = button.dataset.topic; content(app.lesson); }
  });
  content(app.lesson ?? 'basics');
}
