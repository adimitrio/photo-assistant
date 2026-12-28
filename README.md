
# Photo Assistant

PWA de fotografía para consultar ajustes en el momento de la toma y practicar exposición. El equipo inicial es una Sony Alpha a6400 (APS-C, recorte 1,5×, sin IBIS) con un Viltrox AF 25 mm f/1,7 (f/1,7 a f/16, sin estabilización óptica). Funciona con HTML, CSS y JavaScript, sin dependencias de producción ni compilación.

## Funciones

- **Asistente** con 16 escenas, luz, movimiento, objetivo y equipo. Separa los valores que configurás de los que puede decidir la cámara.
- **Simulador** con tercios de paso, fotómetro, bloqueos, comparación de imágenes, equivalencias y el ejemplo de f/14 con ISO 2500.
- **Diagnóstico** con 12 problemas, parámetros informados por vos, sugerencias para Camera Raw y lectura local de EXIF JPEG.
- **Aprender** con fundamentos, modos de exposición, guía de menú de la a6400 y calculadoras.
- **Mi equipo** con cámaras, lentes y accesorios editables. Los favoritos y presets se abren desde la cabecera y se pueden importar o exportar en JSON.

## Probar en Windows 11

Con Node.js disponible, abrí PowerShell y ejecutá:

```powershell
cd C:\pwa_fotografia
node tools/serve.mjs
```

Abrí [http://127.0.0.1:8080/](http://127.0.0.1:8080/) en tu navegador. El servidor usa el puerto 8080 de forma predeterminada. Para probar una ruta como la de un repositorio de GitHub Pages, usá:

```powershell
node tools/serve.mjs 8081 /photo-assistant/
```

Abrí [http://127.0.0.1:8081/photo-assistant/](http://127.0.0.1:8081/photo-assistant/). Usá HTTPS o localhost para probar el service worker. Podés usar otro servidor estático si preferís.

## Publicar en GitHub Pages

1. Creá un repositorio en tu cuenta de GitHub, por ejemplo `photo-assistant`. En GitHub Free, usá un repositorio público para Pages.
2. Subí los archivos del proyecto a la raíz de la rama `main`, incluidos `index.html` y `.nojekyll`. Con Git y un repositorio remoto vacío, podés usar estos comandos reemplazando `TU-USUARIO` y el nombre del repo si corresponde.

   ```powershell
   git init -b main
   git add .
   git commit -m "Publicar Photo Assistant"
   git remote add origin https://github.com/TU-USUARIO/photo-assistant.git
   git push -u origin main
   ```

3. En el repositorio, abrí **Settings → Pages** y elegí **Deploy from a branch**.
4. Seleccioná **main** y **/ (root)**. Guardá la configuración.
5. Cuando finalice el despliegue, abrí la URL HTTPS que aparece en Pages. Para un repositorio de proyecto suele ser `https://TU-USUARIO.github.io/photo-assistant/`.

La navegación usa fragmentos y todos los recursos indispensables se cargan con rutas relativas. [Documentación de GitHub Pages sobre publicación desde una rama](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Instalar y usar sin conexión

- **Android**. Abrí la URL HTTPS en un navegador compatible. En el menú buscá **Instalar** o **Agregar a la pantalla principal**. Cuando el navegador ofrece instalación directa, también aparece el botón en **Ajustes**.
- **iPhone**. Abrí la URL en Safari, tocá **Compartir → Agregar a inicio** y confirmá. Si aparece **Abrir como app web**, activalo.
- En la primera visita, esperá a que **Ajustes → Uso sin conexión** indique que la app está lista. Si tu dispositivo separa los datos de la app instalada y del navegador, abrí también la app instalada con conexión antes de salir.
- Los presets y el equipo viven en LocalStorage del origen y perfil del navegador. Exportá tus presets si querés moverlos de dispositivo o pasar de localhost a GitHub Pages. El JSON exporta presets y sus referencias de lente. Cargá también tus lentes personalizados en el inventario del dispositivo de destino.

## Arquitectura y mantenimiento

- `index.html` y `css/styles.css` contienen la estructura, los componentes y sus estilos adaptables.
- `js/app.js` coordina las rutas y los diálogos. Los módulos de cada sección montan sus vistas dentro de la aplicación.
- `js/photography.js` implementa las escalas y fórmulas compartidas. `js/recommendations.js` usa reglas puras que se pueden probar sin navegador. `js/diagnostic.js` relaciona síntomas y parámetros. `js/exif.js` lee campos EXIF del JPEG sin bibliotecas de terceros.
- `data/scenes.js` contiene escenas, opciones de luz, equipo inicial y presets. `data/lessons.js` contiene la guía y sus fuentes. Para agregar una escena, sumá una clave a `scenes` con nombre, icono local, apertura inicial, denominador de velocidad, estrategia y sugerencia. Si necesita un tratamiento especial, agregá una regla en `recommendations.js` y una comprobación en `tests/photography.test.js`.
- Para cambiar el motor, partí de `recommend(setup, lens, camera, format)`. Conservá la distinción entre valores configurados y estimados, las aperturas permitidas y los límites de la a6400.
- `js/storage.js` define el esquema de presets v1 y la persistencia de los datos. Los presets iniciales se crean al iniciar un perfil nuevo.
- `manifest.webmanifest` contiene el alcance, la URL inicial y los iconos. `sw.js` precarga los archivos de la app y separa las cachés por ruta del sitio y versión.

## Actualizar una versión

1. Actualizá la lista de archivos de `sw.js` si agregaste, moviste o eliminaste recursos.
2. Cambiá `VERSION` en `sw.js` para cada publicación que modifique recursos precargados.
3. En una visita online, el navegador descarga la nueva versión. Cuando termina, Photo Assistant muestra **Actualizar**. Al tocarlo, activa la nueva caché, elimina las cachés anteriores de ese sitio y recarga la interfaz.
4. LocalStorage queda fuera de la caché. Si depurás el modo offline, podés desregistrar el service worker y borrar solo la caché de Photo Assistant desde las herramientas del navegador. Borrar los datos del sitio también borra inventario y favoritos.

## Fórmulas y aproximaciones

- **Exposición**. EV de los ajustes = log₂(f² / t). El brillo relativo en pasos se aproxima por EV de la escena − EV de los ajustes + log₂(ISO / 100). La luz en el sensor escala con t / f² para iluminación constante.
- **Equivalencia**. t₂ = t₁ × (f₂ / f₁)² × ISO₁ / ISO₂, con luz constante. El simulador busca valores disponibles cerca del objetivo de brillo.
- **Profundidad de campo**. Con focal y distancia en milímetros, círculo de confusión c = 0,03 / recorte y H = focal² / (f × c) + focal. Para foco a distancia d, el límite cercano es d(H − focal)/(H + d − 2·focal). El lejano es d(H − focal)/(H − d) si d < H, o infinito en el modelo si d ≥ H.
- **Focal y pulso**. Focal equivalente = focal × recorte. El tiempo a mano alzada parte de 1 / focal equivalente, con una aproximación de un paso adicional si hay estabilización. Usá una velocidad más rápida cuando el sujeto se mueva.
- **ND**. t con filtro = t sin filtro × 2ⁿ, donde n son los pasos de reducción. Considerá Bulb si el cálculo supera 30 s.

## Alcance y recursos

Los EV ambientales y el ruido son orientativos. Confirmá las sugerencias en una toma de prueba. En un zoom con apertura variable, las focales intermedias usan el extremo más restrictivo cuando no se conoce la curva real. La cámara activa aporta el recorte y la estabilización, y los menús y límites de captura están orientados a la a6400.

La vista de simulación aproxima brillo, desenfoque, estelas y ruido sobre una foto fija. El diagnóstico usa reglas y lee los campos compatibles de EXIF (apertura, tiempo, ISO, focal y programa de exposición); los JPEG que hayan perdido metadatos requieren carga manual. La guía local funciona offline y sus enlaces externos requieren conexión.

- [Guía oficial de Sony ILCE-6400](https://helpguide.sony.net/ilc/1810/v1/es/index.html)
- [Especificaciones de la Sony a6400](https://www.sony.com/electronics/support/e-mount-body-ilce-6000-series/ilce-6400/specifications)
- [Especificaciones del Viltrox AF 25 mm f/1,7](https://viltrox.com/products/af-25mm-f1-7-e)
- La escena local `assets/images/patagonia.jpg` se generó con ImageGen y se convirtió a JPEG. Prompt: «Wide cinematic realistic travel photograph, 3:2 landscape. Argentine Patagonia, a dark rocky shoreline curves around a calm turquoise alpine lake, evergreen woods and distant dramatically rugged snowy Andes peaks under a cloudy golden dusk sky. Clearly delineated foreground boulders in the lower center, layered distant mountain backdrop and finely detailed textured ripples in water to demonstrate exposure, depth of field and motion in a photography learning app. Natural subdued colors, expose for the landscape, editorial travel photography, no people, no text, no graphics.»

## Pruebas

```powershell
node --test
node tests/browser-check.mjs
```

La segunda prueba requiere Node.js 22 o posterior y Brave en Windows. Si usás otro ejecutable Chromium, indicá su ruta con la variable `PHOTO_BROWSER`. La prueba levanta un servidor local con prefijo de repositorio, usa un perfil temporal y guarda capturas en `test-results/`. La verificación de instalabilidad en escritorio complementa la prueba de instalación y lanzamiento en un dispositivo Android o iOS real.
