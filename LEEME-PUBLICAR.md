# Sove · cómo publicarla (≈15 minutos, gratis)

Sove son archivos estáticos (HTML/CSS/JS). Para que tu pareja y tú vean **los mismos ahorros desde dos teléfonos**
necesita una base de datos en la nube: usamos **Firebase Firestore** (plan gratis, sobra para dos personas).

## Paso 1 · Crear la base de datos (Firebase)
1. Entra a https://console.firebase.google.com con tu cuenta de Google → **Agregar proyecto** → nombre: `sove` (puedes desactivar Analytics).
2. Menú **Compilación → Firestore Database → Crear base de datos** → ubicación cercana (p. ej. `us-central` o `nam5`) → modo **producción**.
3. Pestaña **Reglas** → borra lo que haya, pega **todo** el contenido del archivo `firestore.rules` → **Publicar**.
4. Engranaje ⚙︎ → **Configuración del proyecto** → sección **Tus apps** → icono web `</>` → ponle un nombre → **Registrar app**.
5. Copia los valores de `firebaseConfig` y pégalos en el archivo `firebase-config.js` (reemplaza los `PEGA_AQUI...`).

## Paso 2 · Subir la página
La opción más fácil: **Netlify Drop**
1. Abre https://app.netlify.com/drop (crea cuenta gratis si te la pide).
2. Arrastra la **carpeta `sove` completa** (ya con tu `firebase-config.js` editado).
3. Te da un link `https://algo.netlify.app`. Puedes cambiarle el nombre en *Site settings → Change site name*.

Alternativas igual de válidas: Cloudflare Pages, GitHub Pages o Firebase Hosting. Debe ser **HTTPS** (todas lo son).

## Paso 3 · Instalar en iPhone
1. Abre el link en **Safari**.
2. Toca **Compartir** (cuadro con flecha) → **Añadir a pantalla de inicio**.
3. Abre Sove **desde el ícono nuevo** (pantalla completa, como app) y entra con tu nombre y la **contraseña compartida**.
4. Tu pareja hace lo mismo con **la misma contraseña**. Los dos verán los mismos movimientos al instante.

> Importante en iPhone: la app instalada y Safari guardan datos por separado. Por eso entra siempre desde el ícono y
> no registres nada en Safari antes de instalarla.

## Cómo funciona la contraseña
- La contraseña no se guarda en ningún lado: se convierte en un código largo (PBKDF2) que identifica **su espacio** de ahorros.
- Quien tenga esa contraseña ve y edita todo. Usen una **larga y única** (frase de 3–4 palabras). Una contraseña corta como `123456` podría adivinarse.
- Si escriben mal la contraseña, Sove avisa «espacio nuevo» antes de crear uno vacío.

## Actualizar la app después
Cambia los archivos y vuelve a arrastrar la carpeta a Netlify. Si cambiaste código, sube el número de `VERSION` en `sw.js` (por ejemplo `sove-v2`) para que los teléfonos descarguen la versión nueva.

## ¿Y si no quiero base de datos?
Déjalo con los `PEGA_AQUI`: Sove funciona en **modo local** (datos solo en ese teléfono, sin compartir).
