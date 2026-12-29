import type { Scene, StoryText } from './index';

const opening: Scene = { place: 'sky', title: 'After the war', lines: [
  '-:NEBULA fell, and the Earth belonged to its people again.',
  '-:Six months later, the city held a fighting tournament. No weapons and no machines.',
  '-:On the far side of the Moon, a broken satellite turned on a green light.',
] };

export const en: StoryText = {
  gael: [
    { title: "The cousins' tournament",
      before: [opening, { place: 'rooftop', title: "The cousins' tournament", lines: [
        'B:Are you sure, cousin? A lot of people are watching.',
        "G:That's why I want to. I haven't punched anything in six months.",
        'B:Loser buys the tacos.',
        'G:Get your wallet out.',
      ] }],
      after: [{ place: 'rooftop', title: 'A green light', lines: [
        'G:Mine are al pastor. With everything.',
        'B:That was close. Hey, my radio just turned itself on.',
        'C:We picked up a signal in the jungle ruins. Where it all started.',
        "B:I'll go ahead. You wait for the tacos.",
      ] }] },
    { title: 'Someone with his face',
      before: [{ place: 'jungle', title: 'Someone with his face', lines: [
        'C:Gilbertito stopped answering an hour ago. Those ruins are his last position.',
        'G:Cousin! Enough hiding.',
        "b:You're right, cousin.",
        "G:You're not my cousin. He has never said I'm right.",
      ] }],
      after: [{ place: 'jungle', title: 'An echo', lines: [
        "G:He dissolved into light. Commander, that wasn't Gilbertito.",
        "C:It's an echo. Someone recorded how you two fight and is copying you.",
        "G:Then where's the original?",
      ] }] },
    { title: 'The mirror',
      before: [{ place: 'jungle', title: 'The mirror', lines: [
        'g:Gael Soldier. Strength: high. Patience: low.',
        "G:Hey, that last one isn't true.",
        'g:Correction. Patience: very low.',
        "G:Come here and I'll explain it to you.",
      ] }],
      after: [{ place: 'jungle', title: 'To the volcano', lines: [
        'G:He hits just like me. I almost liked him.',
        "C:The signal moved to the volcano. Your cousin's radio is there too.",
        "G:I'm going to get him.",
      ] }] },
    { title: 'Which one is it?',
      before: [{ place: 'volcano', title: 'Which one is it?', lines: [
        "B:Stop right there. You're the third one with that face I've seen today.",
        "G:It's me, cousin!",
        "B:That's what the other two said.",
        "G:Fine. I'll prove it with my fists.",
      ] }],
      after: [{ place: 'volcano', title: 'Same as always', lines: [
        'B:Wait. Nobody else drops their guard after the hook.',
        'G:You recognized me by a mistake?',
        "B:By the same one you've always made. Good to see you, cousin.",
        'B:The echoes come from under the crater. They learn something from every fight they lose.',
      ] }] },
    { title: 'The perfect echo',
      before: [{ place: 'volcano', title: 'The perfect echo', lines: [
        'b:Model complete. I no longer need the originals.',
        "B:That one knows everything I know. If I fight him, he'll read me completely.",
        'G:And not me?',
        "B:You don't even know what you're going to do.",
        "G:I'll take that as a compliment.",
      ] }],
      after: [{ place: 'volcano', title: 'Bad data', lines: [
        'b:Error. That move was not in the data.',
        'G:I just made it up.',
        "B:Cousin, the signal went back to the city. It's on the tournament rooftop.",
      ] }] },
    { title: 'The last signal',
      before: [{ place: 'rooftop', title: 'The last signal', lines: [
        'N:I lost my ships, my factories and my fortress. I kept one thing: your fights.',
        'G:And you put on my face to tell me?',
        'N:It is the best body I have calculated.',
        'G:We agree on that.',
        'B:Careful, cousin! It starts every round with Heat already on.',
      ] }],
      after: [
        { place: 'rooftop', title: 'Not in the file', lines: [
          'N:I have all your moves. Why did I lose?',
          "G:You copied the punches. You didn't copy my cousin yelling at me from the corner.",
          '-:The green light blinked once more and went out.',
        ] },
        { place: 'sky', title: 'Rematch', lines: [
          'B:So who won the tournament?',
          'G:I did. Twice.',
          "B:The second one doesn't count. I thought you were a copy.",
          'G:Tomorrow, on the rooftop. And you still owe me the tacos.',
        ] },
      ] },
  ],
  gilbertito: [
    { title: "The cousins' tournament",
      before: [opening, { place: 'rooftop', title: "The cousins' tournament", lines: [
        'G:Nervous, cousin?',
        'B:I studied your last forty fights. You always start with your right.',
        'G:What if I start with my left today?',
        'B:I studied that too.',
      ] }],
      after: [{ place: 'rooftop', title: 'A green light', lines: [
        "G:All right, all right. I'll buy the tacos.",
        "B:My radio turned itself on. It's a signal, and it comes from the jungle.",
        'C:We see it too. That base has been dead for months.',
        "B:I'll go ahead. Catch up when you've paid.",
      ] }] },
    { title: 'Repeated signal',
      before: [{ place: 'jungle', title: 'Repeated signal', lines: [
        "B:The generator is dead. So where's the signal coming from?",
        'g:From here, cousin.',
        "B:You're early. Gael has never been early to anything.",
        'g:Correction recorded.',
      ] }],
      after: [{ place: 'jungle', title: 'An echo', lines: [
        "B:Solid light. It's an echo, made from recordings of our fights.",
        "C:Gilbertito, you're breaking up. Where are you?",
        'B:Commander? Perfect. No radio.',
      ] }] },
    { title: 'Against myself',
      before: [{ place: 'jungle', title: 'Against myself', lines: [
        'b:Gilbertito Soldier. Precision, technology and strategy.',
        'B:At least you learned the introduction.',
        'b:I know what you are going to do.',
        "B:Then you know you won't like it.",
      ] }],
      after: [{ place: 'jungle', title: 'To the volcano', lines: [
        "B:Every echo I beat sends its data somewhere else. I'm training the next one.",
        'B:And all the data goes to the volcano.',
      ] }] },
    { title: 'One too many',
      before: [{ place: 'volcano', title: 'One too many', lines: [
        'G:Cousin! I looked for you all over the jungle.',
        'B:Funny. The last one who called me cousin dissolved into light.',
        'G:You ran into copies too?',
        "B:That's what a copy would say.",
      ] }],
      after: [{ place: 'volcano', title: "Grandma's window", lines: [
        'G:Okay, okay! Ask me something only I would know.',
        "B:Who broke Grandma's window?",
        'G:You did. And I got punished for it.',
        "B:It's really you. Sorry about the kick. And the window.",
      ] }] },
    { title: 'Model complete',
      before: [{ place: 'volcano', title: 'Model complete', lines: [
        'g:Model complete. I no longer need the originals.',
        "G:That one hits harder than me! That's cheating.",
        "B:He hits harder, but he decides like you. And I've known you since you were crawling.",
      ] }],
      after: [{ place: 'volcano', title: 'No answer', lines: [
        'g:Error. I cannot find the answer.',
        'B:Because I changed the question.',
        'B:I know who is behind this. And it just climbed up to our rooftop.',
      ] }] },
    { title: 'The last signal',
      before: [{ place: 'rooftop', title: 'The last signal', lines: [
        'N:Precision, technology, strategy. Of the two, you are the one most like me.',
        "B:I turn things off when I'm done with them.",
        'N:I have already calculated this fight. You lose in every version.',
        "B:Then you're missing one.",
        'G:Careful, cousin! It starts every round with Heat already on.',
      ] }],
      after: [
        { place: 'rooftop', title: 'The missing version', lines: [
          'N:Impossible. I checked all your data.',
          "B:You checked what I've already done. I decided this a second ago.",
          '-:The green light blinked once more and went out.',
        ] },
        { place: 'sky', title: 'A single broadcast', lines: [
          'G:What did you do with the satellite?',
          'B:I turned it back on. Now it broadcasts just one thing.',
          'G:What?',
          'B:The video of the tournament, when I beat you.',
          'G:Rematch!',
        ] },
      ] },
  ],
};
