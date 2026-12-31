/** Every line of the Spanish story, for voices.py: npx tsx tools/story-voices/lines.ts */
import { STORY, lineOf, type HeroId } from '../../client/src/story/index.ts';

const lines = (Object.keys(STORY.es) as HeroId[]).flatMap((hero) => STORY.es[hero].flatMap((chapter, c) => (['before', 'after'] as const).flatMap((act) => chapter[act].flatMap((scene, s) => scene.lines.map((raw, l) => {
  const { who, echo, text } = lineOf(raw);
  return { id: `${hero}-${c + 1}-${act}-${s + 1}-${l + 1}`, who: echo ? `${who}-echo` : who, text };
})))));
console.log(JSON.stringify(lines));
