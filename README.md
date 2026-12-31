# fightGMO

Juego de pelea 3D uno contra uno en el navegador. Usa la base, los personajes Gael y Gilbertito y el sistema de salas de superGMO, con otra lógica: la de un juego de pelea estilo Tekken.

## Jugar en tu computadora

Necesitas Node 22.12 o más nuevo.

```bash
npm install
```

```bash
npm run dev
```

Abre http://localhost:5184. También sirve `ionic serve`, que lo abre solo en http://localhost:8100 (con `--external`, para entrar desde otro dispositivo de tu red). El servidor de juego usa el puerto 2577, así que puede correr junto a superGMO.

Con `npm run dev` e `ionic serve`, guardar un archivo recarga el código y la pelea vuelve a empezar con el reloj en 60. Para jugar mientras alguien edita, cierra el otro y usa este, que no se entera de los cambios hasta que lo reinicies:

```bash
npm run play
```

## Modos

La primera pantalla es para entrar a pelear: **Jugar** empieza con un toque contra la computadora, con el peleador, el rival, la dificultad y el escenario que se usaron la última vez (**Cambiar** los edita). El peleador y su skin se eligen ahí mismo, una sola vez para todos los modos. Lo social (amigos, chat, descubrir partidas) vive en el [menú manuGames](https://github.com/montanogilberto/manuGames), no aquí.

- **Retar a alguien:** abre una sala con QR, enlace o código. Mientras esperas, peleas contra la computadora (tres dificultades) y la sala sigue abierta; cuando entra un rival, regresas a la sala para pelear en línea, con chat de voz, revancha y regreso a la misma pelea si se corta la conexión.
- **Historia:** seis capítulos para Gael y seis para Gilbertito, con escenas actuadas en 3D y con voz entre pelea y pelea. Continúa el final de superGMO: alguien copió cómo pelean los primos. Los rivales se hacen más difíciles; después de dos derrotas puedes pedir uno más fácil. El avance se guarda en el dispositivo. En español hablan voces grabadas (`client/src/assets/voices/README.md` explica cómo repetirlas al cambiar un texto) y en inglés la voz del dispositivo; el texto solo aparece si se activan los subtítulos o si no hay sonido. Los diálogos están en `client/src/story/es.ts` y `en.ts`, cómo se filma cada línea en `client/src/story/shots.ts` y `client/src/game/Cinema.ts`, y los rivales de cada capítulo en `client/src/story/index.ts`.
- **Batalla campal (N contra N):** de 2 contra 2 a 4 contra 4. Un solo enlace llena la sala, cada quien elige su lado y la computadora pelea en los lugares libres, así que también se puede jugar solo. Si alguien pierde la conexión o se va, la computadora lo cubre y los demás siguen.
- **Crea tu skin:** colores, estampado y accesorio sobre cualquier peleador, con vista previa en 3D. Se guardan hasta 12 en el dispositivo y todos en la sala ven la que llevas puesta. Una skin es un código corto con opciones de una lista ([`skin.ts`](shared/src/skin.ts)), nunca texto ni imágenes, y el servidor lo revisa. El chaleco siempre muestra el lado, azul o rojo.
- **Entrenamiento:** el rival se queda de pie, se agacha, bloquea o pelea. Muestra inicio, ventaja y daño de cada golpe, y lo que vas presionando.

## Controles

| | Teclado | Control |
|---|---|---|
| Moverse | WASD o flechas | Cruceta o palanca |
| 1, 2: puños izquierdo y derecho | U, I | X, Y |
| 3, 4: patadas izquierda y derecha | J, K | A, B |
| 1+2 · 3+4 | O · L | RB · RT |
| Agarres 1+3 · 2+4 | Y · H | LT · Y+B |
| Heat (2+3) | Espacio | LB |
| Arte de Furia (abajo y adelante, 1+2) | P | ↘ + RB |
| Ki: cargar y Modo Súper (3+4) | L | RT |
| Esfera de ki (abajo, 3+4) | N | ↓ + RT |
| Onda Nova (arriba, 3+4) | M | ↑ + RT |
| Cambiar de rival (batalla campal) | Q | Back |
| Pausa · voz · pantalla completa | Esc · V · F | Start |

En el teléfono hay palanca y botones en pantalla.

## Reglas

Todo se cuenta en cuadros, 60 por segundo. Los números están en [`rules.ts`](shared/src/rules.ts), los golpes que todos comparten en [`move.ts`](shared/src/move.ts) y los de cada peleador en [`fighters/`](shared/src/fighters).

- **Alturas.** Alto (se bloquea de pie, se esquiva agachado), medio (solo de pie), bajo (solo agachado) y agarre.
- **Turnos.** Un golpe bloqueado de -10 o peor se castiga con un jab de 10 cuadros.
- **Combos aéreos.** Cada golpe hace menos daño y pesa más. Tornado una vez por combo; contra el muro el rival se queda pegado.
- **Movimiento.** Carrera, salto atrás (cancelable con abajo y atrás, a la coreana) y paso lateral, que los golpes con estela azul siguen.
- **En el suelo.** Recuperación al caer, levantarse, rodar a cuatro lados o patear.
- **Defensa.** Desvío bajo con ↘, escape de agarres con 1, 2 o 1+2 según el brazo, y golpes con armadura.
- **Furia** con 45 de vida o menos (de 180) y **Heat** una vez por round, durante 10 segundos.
- **Ki.** Empieza en 30 de 100. Se carga manteniendo 3+4 (sin guardia) y sube al pegar o recibir golpes. La esfera cuesta 15 y la Onda Nova 50. Con la barra llena, 3+4 activa el **Modo Súper**: 8 segundos con 15 % más de daño.
- **Partida.** Gana quien llega a 2 rounds de 60 segundos (el último capítulo de la historia pide 3).

### Batalla campal

Los lugares pares son el equipo azul y los nones el rojo ([`sideOf`](shared/src/fight.ts)); una pelea normal son los lugares 0 y 1. Cada quien mira a un rival (`foe`) y se mueve alrededor de él: cambia con Q, cuando ese rival cae o cuando otro se acerca mucho más. Un golpe alcanza a un solo rival, nunca a un compañero, y solo se congelan los que participan en él. Lo que llega por la espalda no se bloquea. El round termina cuando cae un equipo completo; si se acaba el tiempo, gana el que sume más vida. El chat de voz es solo para salas de dos.

## Cómo está hecho

| Carpeta | Qué hay |
|---|---|
| `shared/` | La pelea completa: `step(estado, entrada1, entrada2)` es determinista y corre igual en el servidor y en el navegador. También la computadora como rival. |
| `server/` | Colyseus y Express: salas, invitaciones, y la pelea oficial a 60 pasos por segundo. |
| `client/` | React, Ionic y Three.js. Las poses son números y un esqueleto con IK; la música y los efectos se sintetizan. |
| `e2e/` | Pruebas con Chrome real. |

En línea, el navegador muestra tu golpe en el siguiente cuadro sin esperar a la red. Cuando llega la versión del servidor, regresa a ella y repite lo que faltaba (*rollback*, en [`sources.ts`](client/src/game/sources.ts)). El servidor siempre decide.

## Menú manuGames

El [menú manuGames](https://github.com/montanogilberto/manuGames) tiene lo social: amigos, sala, chat y voz. Este juego solo le avisa de las partidas en línea de quienes llegaron desde él, con el mismo contrato que los demás juegos. Se activa con `PLATFORM_URL` y `PLATFORM_KEY`; sin ellas, el servidor no avisa nada.

- El menú abre el juego con `#mg=BOLETO`. El cliente ([`platform.ts`](client/src/utils/platform.ts)) lo quita de la dirección, lo guarda en la pestaña y lo manda al crear o entrar a una sala. El servidor nunca lo comparte con los demás jugadores.
- El servidor ([`Platform.ts`](server/src/Platform.ts)) avisa cuando algo cambia (lo revisa cada segundo), cada 30 s y al terminar. Si el menú no responde, la pelea sigue igual.
- **Jugar** abre además una sala: mientras peleas contra la computadora, alguien del menú puede entrar y los dos pasan a la sala. El código es `null` durante una pelea en línea, porque no se entra a la mitad.
- Los nombres son los apodos del menú. En una sala abierta desde el menú nadie muestra un nombre escrito a mano; quien entra sin boleto sale como «Jugador 2».
- El chat de voz del juego se oculta: la voz del menú sigue durante la pelea.
- La historia, el entrenamiento y las peleas sin sala corren en el navegador, así que no se avisan.

## Agregar un peleador

Con `nuevo` como ejemplo de identificador:

1. **Modelo y foto.** Pon en `client/src/assets/` el `.glb` y un retrato cuadrado. El modelo necesita los huesos de `BONES` ([`rig.ts`](client/src/game/rig.ts)), con los brazos abajo como los actuales, y un material llamado `Team`, que toma el color de su lado. No hacen falta animaciones: las poses son las mismas para todos.
   Si solo tienes una figura sin huesos ni colores (`.3mf`), mira [`tools/rig_models.py`](tools/rig_models.py): con Blender le pone esqueleto, piel, colores y retrato. Así se hicieron el Trol y el Chamán, cuyas figuras están en `tools/models/`; se corre con `blender -b -P tools/rig_models.py -- trol tools/models/trol.3mf client/src/assets/trol.glb trol.png`.
2. **Golpes.** Copia [`shared/src/fighters/gael.ts`](shared/src/fighters/gael.ts) a `nuevo.ts` y cambia los golpes y `tactics`, los combos que usa la computadora. Agrégalo a `FIGHTERS` en [`characters.ts`](shared/src/characters.ts).
3. **Aspecto.** Copia [`client/src/fighters/gael.ts`](client/src/fighters/gael.ts) a `nuevo.ts`: nombre, retrato, modelo, estilo y pose de victoria. Agrégalo a `ROSTER` en [`roster.ts`](client/src/game/roster.ts).
4. **Nombres en inglés.** Si inventaste golpes, tradúcelos en [`moveNames.ts`](client/src/i18n/moveNames.ts).

Con eso aparece en los menús, en línea, en el entrenamiento y en la lista de golpes. `npm run typecheck` y `npm test` avisan si falta algo, y `npx tsx e2e/gallery.ts nuevo` (después de `npm run build`) dibuja todas sus poses. La historia es opcional: sus capítulos van en [`client/src/story`](client/src/story); sin ellos, no sale en el modo Historia.

## Comprobar

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run build
```

Con el juego compilado, `npx tsx e2e/run.ts <menus|versus|training|story|online|brawl|skins|platform>` lo juega en Chrome y guarda imágenes en `e2e/artifacts/`. `npx tsx e2e/gallery.ts gael` dibuja todas las poses de un peleador, y `npx tsx e2e/run.ts previews` vuelve a tomar las fotos de los escenarios. `npx tsx e2e/run.ts scenes gael 5` fotografía cada línea de un capítulo de la historia.

## Publicar

`docker build -t fightgmo .` deja cliente y servidor en un solo contenedor. Necesita WebSockets y **una sola instancia**: las salas viven en memoria. Las variables están en [`.env.example`](.env.example); en producción define al menos `PUBLIC_URL` y `TRUST_PROXY`. La voz pide `https`.

Los botones **Inicio** (menú principal, pausa, pelea en línea y resultado) regresan al menú de juegos [manuGames](https://github.com/montanogilberto/manuGames) en la misma pestaña. La dirección es `VITE_HOME_URL`, que se lee **al compilar el cliente** (`VITE_HOME_URL=https://... npm run build`), no al arrancar el servidor. Si falta, es `https://manugames.azurewebsites.net`, o `http://localhost:5194` con `npm run dev`. Nunca se le agregan códigos de sala ni datos de quien juega.
