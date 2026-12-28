
const programs = { 1:'M', 2:'P', 3:'A', 4:'S' };

export function readExif(buffer) {
  const jpeg = new DataView(buffer);
  if (jpeg.byteLength < 2 || jpeg.getUint16(0) !== 0xffd8) throw new Error('Elegí una imagen JPEG válida.');
  for (let offset = 2; offset + 4 <= jpeg.byteLength;) {
    const marker = jpeg.getUint16(offset);
    if (marker === 0xffda || marker === 0xffd9 || (marker >>> 8) !== 0xff) break;
    if (marker === 0xffff) { offset++; continue; }
    const size = jpeg.getUint16(offset+2);
    if (size < 2 || offset + 2 + size > jpeg.byteLength) break;
    if (marker === 0xffe1 && size >= 16 && jpeg.getUint32(offset+4) === 0x45786966 && jpeg.getUint16(offset+8) === 0) {
      try { return parseTiff(new DataView(buffer,offset+10,size-8)); }
      catch { throw new Error('El bloque EXIF del JPEG está incompleto o dañado.'); }
    }
    offset += 2 + size;
  }
  return {};
}

function parseTiff(tiff) {
  const order = tiff.getUint16(0);
  const little = order === 0x4949;
  const u16 = offset=>tiff.getUint16(offset,little);
  const u32 = offset=>tiff.getUint32(offset,little);
  if ((!little && order !== 0x4d4d) || u16(2) !== 42) throw new Error('TIFF inválido');
  const tags = new Map();
  function directory(start) {
    const count = u16(start);
    if (start + 2 + count*12 > tiff.byteLength) throw new Error('Directorio inválido');
    for (let i=0;i<count;i++) {
      const pos = start+2+i*12;
      const tag = u16(pos), type = u16(pos+2);
      if (u32(pos+4) !== 1 || ![0x8769,0x829a,0x829d,0x8827,0x8833,0x920a,0x8822].includes(tag)) continue;
      if (type === 3) tags.set(tag,u16(pos+8));
      if (type === 4) tags.set(tag,u32(pos+8));
      if (type === 5) {
        const address = u32(pos+8);
        const fraction = u32(address)/u32(address+4);
        if (Number.isFinite(fraction) && fraction > 0) tags.set(tag,fraction);
      }
    }
  }
  directory(u32(4));
  if (tags.has(0x8769)) directory(tags.get(0x8769));
  return { aperture:tags.get(0x829d), shutter:tags.get(0x829a), iso:tags.get(0x8833) ?? tags.get(0x8827),
    focal:tags.get(0x920a), mode:programs[tags.get(0x8822)] };
}
