
export const apertureSteps = [1,1.1,1.2,1.3,1.4,1.6,1.8,2,2.2,2.5,2.8,3.2,3.5,4,4.5,5,5.6,6.3,7.1,8,9,10,11,13,14,16,18,20,22,25,29,32,36,40,45,51,57,64];
export const shutterSteps = [30,25,20,15,13,10,8,6,5,4,3.2,2.5,2,1.6,1.3,1,.8,.6,.5,.4,.3,...[4,5,6,8,10,13,15,20,25,30,40,50,60,80,100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000].map(n=>1/n)];
export const isoSteps = [100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400,8000,10000,12800,16000,20000,25600,32000];
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const number = (n, digits = 2) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: digits }).format(n);
export const fText = n => 'f/' + number(n);
export const timeText = t => t <= .25 && Math.abs(1/t - Math.round(1/t)) < .0001
  ? '1/' + Math.round(1/t) + ' s' : number(t, 5) + ' s';
export const signed = n => (n > .025 ? '+' : '') + number(Math.abs(n) < .025 ? 0 : n, 1);
export const nearest = (values, target) => values.reduce((a,b) => Math.abs(Math.log(a/target)) <= Math.abs(Math.log(b/target)) ? a : b);
export const ev = (aperture, shutter) => Math.log2(aperture ** 2 / shutter);
export const brightness = (aperture, shutter, iso, ambient) => ambient - ev(aperture, shutter) + Math.log2(iso / 100);
export const equivalentTime = (a, t, iso, nextA, nextIso) => t * (nextA/a) ** 2 * iso/nextIso;
export const handTime = (focal, crop = 1.5, stabilized = false) => (stabilized ? 2 : 1) / (focal * crop);
export const ndTime = (t, stops) => t * 2 ** stops;

export function widest(lens, focal) {
  if (lens.min === lens.max || focal === lens.min) return lens.wide;
  // En un zoom variable, sin curva del fabricante usamos el extremo más conservador.
  if (focal === lens.max) return lens.tele;
  return Math.max(lens.wide, lens.tele);
}

export function allowedApertures(lens, focal) {
  const minimum = widest(lens, focal);
  return [...new Set([minimum, ...apertureSteps.filter(a => a >= minimum && a <= lens.closed), lens.closed])].sort((a,b)=>a-b);
}

export function depthOfField(focal, aperture, distance, crop = 1.5) {
  const subject = distance * 1000;
  if (!(subject > focal)) return null;
  const coc = .03 / crop;
  const hyper = focal ** 2 / (aperture * coc) + focal;
  const near = subject * (hyper - focal) / (hyper + subject - 2 * focal);
  const far = subject >= hyper ? Infinity : subject * (hyper - focal) / (hyper - subject);
  return { hyper: hyper/1000, near: near/1000, far: far/1000, total: (far-near)/1000, coc };
}

export function parseShutter(value) {
  const parts = String(value).trim().replace(',', '.').split('/');
  if (parts.length > 2 || parts.some(part=>!/^\d+(?:\.\d+)?$/.test(part.trim()) || Number(part) <= 0)) return NaN;
  return parts.length === 2 ? Number(parts[0]) / Number(parts[1]) : Number(parts[0]);
}
