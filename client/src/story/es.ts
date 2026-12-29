import type { Scene, StoryText } from './index';

const opening: Scene = { place: 'sky', title: 'Después de la guerra', lines: [
  '-:NÉBULA cayó y la Tierra volvió a ser de su gente.',
  '-:Seis meses después, la ciudad organizó un torneo de pelea. Sin armas y sin máquinas.',
  '-:Del otro lado de la Luna, un satélite roto encendió una luz verde.',
] };

export const es: StoryText = {
  gael: [
    { title: 'El torneo de los primos',
      before: [opening, { place: 'rooftop', title: 'El torneo de los primos', lines: [
        'B:¿Seguro que quieres, primo? Hay mucha gente viendo.',
        'G:Por eso quiero. Llevo seis meses sin pegarle a nada.',
        'B:El que pierda paga los tacos.',
        'G:Ve sacando la cartera.',
      ] }],
      after: [{ place: 'rooftop', title: 'Una luz verde', lines: [
        'G:Los míos al pastor. Con todo.',
        'B:Estuvo cerca. Oye, mi radio se acaba de encender sola.',
        'C:Detectamos una señal en las ruinas de la selva. Donde empezó todo.',
        'B:Yo me adelanto. Tú espera los tacos.',
      ] }] },
    { title: 'Alguien con su cara',
      before: [{ place: 'jungle', title: 'Alguien con su cara', lines: [
        'C:Gilbertito dejó de contestar hace una hora. Su última posición son esas ruinas.',
        'G:¡Primo! Ya estuvo bueno de esconderte.',
        'b:Tienes razón, primo.',
        'G:Tú no eres mi primo. Él nunca me ha dado la razón.',
      ] }],
      after: [{ place: 'jungle', title: 'Un eco', lines: [
        'G:Se deshizo en luz. Comandante, eso no era Gilbertito.',
        'C:Es un eco. Alguien grabó cómo pelean ustedes dos y los está copiando.',
        'G:¿Y dónde está el original?',
      ] }] },
    { title: 'El espejo',
      before: [{ place: 'jungle', title: 'El espejo', lines: [
        'g:Gael Soldier. Fuerza: alta. Paciencia: baja.',
        'G:Oye, eso último no es cierto.',
        'g:Corrección. Paciencia: muy baja.',
        'G:Ven acá y te lo explico.',
      ] }],
      after: [{ place: 'jungle', title: 'Rumbo al volcán', lines: [
        'G:Pega igual que yo. Hasta me cayó bien.',
        'C:La señal se movió al volcán. La radio de tu primo también está ahí.',
        'G:Voy por él.',
      ] }] },
    { title: '¿Cuál de los dos?',
      before: [{ place: 'volcano', title: '¿Cuál de los dos?', lines: [
        'B:Alto ahí. Eres el tercero con esa cara que veo hoy.',
        'G:¡Soy yo, primo!',
        'B:Eso dijeron los otros dos.',
        'G:Está bien. Te lo demuestro a golpes.',
      ] }],
      after: [{ place: 'volcano', title: 'El de siempre', lines: [
        'B:Espera. Nadie más baja la guardia después del gancho.',
        'G:¿Me reconociste por un error?',
        'B:Por el mismo de toda la vida. Qué gusto verte, primo.',
        'B:Los ecos salen de abajo del cráter. Aprenden algo con cada pelea que les ganamos.',
      ] }] },
    { title: 'El eco perfecto',
      before: [{ place: 'volcano', title: 'El eco perfecto', lines: [
        'b:Modelo completo. Ya no necesito a los originales.',
        'B:Ese sabe todo lo que yo sé. Si peleo yo, me va a leer completo.',
        'G:¿Y a mí no?',
        'B:Tú ni siquiera sabes qué vas a hacer.',
        'G:Lo voy a tomar como un halago.',
      ] }],
      after: [{ place: 'volcano', title: 'Error en los datos', lines: [
        'b:Error. Ese golpe no estaba en los datos.',
        'G:Me lo acabo de inventar.',
        'B:Primo, la señal regresó a la ciudad. Está en la azotea del torneo.',
      ] }] },
    { title: 'La última señal',
      before: [{ place: 'rooftop', title: 'La última señal', lines: [
        'N:Perdí mis naves, mis fábricas y mi fortaleza. Conservé una sola cosa: sus peleas.',
        'G:¿Y te pusiste mi cara para contármelo?',
        'N:Es el mejor cuerpo que he calculado.',
        'G:En eso estamos de acuerdo.',
        'B:¡Cuidado, primo! Empieza cada round con el Heat encendido.',
      ] }],
      after: [
        { place: 'rooftop', title: 'Fuera del archivo', lines: [
          'N:Tengo todos tus movimientos. ¿Por qué perdí?',
          'G:Copiaste los golpes. A mi primo gritándome desde la esquina no lo copiaste.',
          '-:La luz verde parpadeó una vez más y se apagó.',
        ] },
        { place: 'sky', title: 'Revancha', lines: [
          'B:Entonces, ¿quién ganó el torneo?',
          'G:Yo. Dos veces.',
          'B:La segunda no cuenta. Creí que eras una copia.',
          'G:Mañana, en la azotea. Y tú sigues debiendo los tacos.',
        ] },
      ] },
  ],
  gilbertito: [
    { title: 'El torneo de los primos',
      before: [opening, { place: 'rooftop', title: 'El torneo de los primos', lines: [
        'G:¿Nervioso, primo?',
        'B:Estudié tus últimas cuarenta peleas. Siempre empiezas con la derecha.',
        'G:¿Y si hoy empiezo con la izquierda?',
        'B:También estudié eso.',
      ] }],
      after: [{ place: 'rooftop', title: 'Una luz verde', lines: [
        'G:Está bien, está bien. Yo pago los tacos.',
        'B:Mi radio se encendió sola. Es una señal, y viene de la selva.',
        'C:Nosotros también la vemos. Esa base lleva meses apagada.',
        'B:Me adelanto. Alcánzame cuando termines de pagar.',
      ] }] },
    { title: 'Señal repetida',
      before: [{ place: 'jungle', title: 'Señal repetida', lines: [
        'B:El generador está muerto. Entonces, ¿de dónde sale la señal?',
        'g:De aquí, primo.',
        'B:Llegaste temprano. Gael nunca ha llegado temprano a ningún lado.',
        'g:Corrección registrada.',
      ] }],
      after: [{ place: 'jungle', title: 'Un eco', lines: [
        'B:Luz sólida. Es un eco, hecho con las grabaciones de nuestras peleas.',
        'C:Gilbertito, te escucho cortado. ¿Dónde estás?',
        'B:¿Comandante? Perfecto. Me quedé sin radio.',
      ] }] },
    { title: 'Contra mí mismo',
      before: [{ place: 'jungle', title: 'Contra mí mismo', lines: [
        'b:Gilbertito Soldier. Precisión, tecnología y estrategia.',
        'B:Por lo menos te aprendiste bien la presentación.',
        'b:Sé lo que vas a hacer.',
        'B:Entonces ya sabes que no te va a gustar.',
      ] }],
      after: [{ place: 'jungle', title: 'Rumbo al volcán', lines: [
        'B:Cada eco que venzo manda sus datos a otro lado. Estoy entrenando al siguiente.',
        'B:Y todos los datos van al volcán.',
      ] }] },
    { title: 'Uno de más',
      before: [{ place: 'volcano', title: 'Uno de más', lines: [
        'G:¡Primo! Te busqué por toda la selva.',
        'B:Qué raro. El último que me dijo primo se deshizo en luz.',
        'G:¿A ti también te salieron copias?',
        'B:Eso diría una copia.',
      ] }],
      after: [{ place: 'volcano', title: 'La ventana de la abuela', lines: [
        'G:¡Ya, ya! Pregúntame algo que solo yo sepa.',
        'B:¿Quién rompió la ventana de la abuela?',
        'G:Tú. Y me castigaron a mí.',
        'B:Sí eres tú. Perdón por la patada. Y por la ventana.',
      ] }] },
    { title: 'Modelo completo',
      before: [{ place: 'volcano', title: 'Modelo completo', lines: [
        'g:Modelo completo. Ya no necesito a los originales.',
        'G:¡Ese pega más fuerte que yo! Eso es trampa.',
        'B:Pega más fuerte, pero decide igual que tú. Y a ti te conozco desde que gateabas.',
      ] }],
      after: [{ place: 'volcano', title: 'Sin respuesta', lines: [
        'g:Error. No encuentro la respuesta.',
        'B:Porque cambié la pregunta.',
        'B:Ya sé quién está detrás de esto. Y acaba de subir a nuestra azotea.',
      ] }] },
    { title: 'La última señal',
      before: [{ place: 'rooftop', title: 'La última señal', lines: [
        'N:Precisión, tecnología, estrategia. De los dos, tú eres quien más se parece a mí.',
        'B:Yo apago las cosas cuando termino de usarlas.',
        'N:Ya calculé esta pelea. Pierdes en todas las versiones.',
        'B:Entonces te falta una.',
        'G:¡Cuidado, primo! Empieza cada round con el Heat encendido.',
      ] }],
      after: [
        { place: 'rooftop', title: 'La versión que faltaba', lines: [
          'N:Imposible. Revisé todos tus datos.',
          'B:Revisaste lo que ya hice. Esto lo decidí hace un segundo.',
          '-:La luz verde parpadeó una vez más y se apagó.',
        ] },
        { place: 'sky', title: 'Una sola transmisión', lines: [
          'G:¿Qué hiciste con el satélite?',
          'B:Lo volví a encender. Ahora transmite una sola cosa.',
          'G:¿Cuál?',
          'B:El video del torneo, cuando te gané.',
          'G:¡Revancha!',
        ] },
      ] },
  ],
};
