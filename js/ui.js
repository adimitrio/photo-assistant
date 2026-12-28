
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon = name => '<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><use href="./assets/icons/ui.svg#' + name + '"></use></svg>';
export const options = (entries, selected) => entries.map(([value,text]) =>
  '<option value="' + esc(value) + '"' + (String(value) === String(selected) ? ' selected' : '') + '>' + esc(text) + '</option>').join('');
export const heading = (glyph, title, description) => '<div class="page-head"><div class="eyebrow">' + icon(glyph) + ' Photo Assistant</div><h1>' +
  title + '</h1><p>' + description + '</p></div>';
export const select = (key, title, entries, value, extra = '') => '<label class="field ' + extra + '"><span>' + title +
  '</span><select name="' + key + '">' + options(entries,value) + '</select></label>';
export const input = (key, title, value, attrs = '') => '<label class="field"><span>' + title + '</span><input name="' + key + '" value="' + esc(value) + '" ' + attrs + '></label>';
export const check = (key,title,checked,disabled = false) => '<label class="check"><input name="' + key + '" type="checkbox"' +
  (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '>' + title + '</label>';
export const panelTitle = (glyph,title) => '<div class="section-head"><h2>' + icon(glyph) + title + '</h2></div>';
export const details = (title,text,open = false) => '<details' + (open ? ' open' : '') + '><summary>' + title + '</summary><p>' + text + '</p></details>';
