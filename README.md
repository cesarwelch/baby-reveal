# Baby Reveal

Demo estático para una revelación de género. Las demostraciones activas van en `/demo-boy/` y `/demo-girl/`.

## Desarrollo local

```sh
python3 -m http.server 4173
```

Luego abre `http://localhost:4173/demo/` y elige niño o niña.

`/demo-boy/` y `/demo-girl/` son mocks del momento del trigger: countdown corto, votos de ejemplo, fuegos, revelación y bloque de regalos. No escriben en la hoja real de votos.

La lógica compartida está en `assets/reveal.js`.

### Config rápida

- `window.REVEAL_CONFIG` — fecha/hora, resultado (`boy`/`girl`), textos del reveal
- `window.GIFTS_CONFIG` — enlace del registro y datos bancarios (en la página real dejar `registryUrl: ''` hasta tenerlos)
- `window.VOTE_CONFIG` — endpoint vivo en `/`; en demos usa `mode: 'demo'` con tallas de ejemplo

## Publicación prevista

GitHub Pages desde la rama `main`, raíz del repositorio. Cuando se configure un dominio, se añadirá el archivo `CNAME` y los registros DNS indicados por GitHub.
