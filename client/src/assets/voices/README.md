Voces grabadas de la historia. Son opcionales: una línea sin grabación la dice la voz del dispositivo.

Cada archivo es una frase: `<idioma>/<personaje>-<capítulo>-<before|after>-<escena>-<línea>.mp3`, contando desde 1. También sirven `.m4a` y `.wav`.
Por ejemplo, `es/gael-1-before-2-1.mp3` es «¿Seguro que quieres, primo? Hay mucha gente viendo.»

## Voces en español

Se hicieron en una computadora con [Piper](https://pypi.org/project/piper-tts/) y `tools/story-voices/voices.py`, que explica cómo repetirlas. Al cambiar un texto hay que volver a grabarlo; `npm test` avisa cuáles faltan. Para usar una voz propia, reemplaza el `.mp3` por la grabación con el mismo nombre.

| Personaje | Voz | Licencia indicada por su autor |
|---|---|---|
| Gael, su eco y el Comandante | `es_MX-ald-medium` | Unlicense |
| Gilbertito, su eco, el narrador y NÉBULA | `es_MX-claude-high` | Apache 2.0 |

En inglés habla la voz del dispositivo.

Los textos están en `client/src/story/es.ts` y `en.ts`, en el mismo orden.
