/**
 * ChessMed animal bot reactions: what each animal says, and how its voice sounds.
 *
 * Used by the Android app's Arena (src/native/screens/ArenaScreen.tsx; app only - the website is unchanged). Lines are short so they can be spoken in 1-2 seconds.
 * Tone rules for a kids' app: the animals tease playfully and cheer good moves, but are never mean
 * about the player, never mock mistakes, and never pressure them to keep playing.
 *
 * `voice` is for the device's built-in text-to-speech (pitch/rate, 1 = normal).
 * If we later record clips (ElevenLabs / Google TTS), name each file
 *   /audio/bots/<animal>/<event>-<index>.mp3   e.g. /audio/bots/bunny/player_captures-0.mp3
 * and the player can use the clip when it exists, falling back to text-to-speech.
 */

export type BotAnimal = 'bunny' | 'fox' | 'bear' | 'eagle' | 'lion';

export type ReactionEvent =
  | 'game_start'
  | 'player_good_move'   // player's move improved their position a lot (eval swing in their favour)
  | 'player_blunder'     // player's move dropped material / eval a lot
  | 'player_captures'    // player took one of the bot's pieces
  | 'bot_captures'       // bot took one of the player's pieces
  | 'player_checks'      // player gave check
  | 'bot_checks'         // bot gave check
  | 'bot_winning'        // bot is clearly ahead (say once per game)
  | 'bot_losing'         // bot is clearly behind (say once per game)
  | 'player_wins'        // checkmate / resign / time - player won
  | 'bot_wins'
  | 'draw';

export interface BotVoice {
  pitch: number;  // 0.5 - 2
  rate: number;   // 0.5 - 2
  /** Suggested style if we record real clips. */
  castingNote: string;
}

export const BOT_VOICES: Record<BotAnimal, BotVoice> = {
  bunny: { pitch: 1.6, rate: 1.15, castingNote: 'Very high, bouncy, giggly, excited little kid energy.' },
  fox:   { pitch: 1.25, rate: 1.1, castingNote: 'Light, sly and playful, a cheeky trickster.' },
  bear:  { pitch: 0.8, rate: 0.9, castingNote: 'Warm, slow and friendly, a big gentle bear.' },
  eagle: { pitch: 1.0, rate: 1.0, castingNote: 'Clear, sharp and confident, a calm coach.' },
  lion:  { pitch: 0.6, rate: 0.85, castingNote: 'Deep, royal and dramatic, proud but kind.' },
};

export const BOT_LINES: Record<BotAnimal, Record<ReactionEvent, string[]>> = {
  bunny: {
    game_start: ['Hop hop! Let\'s play!', 'Ready? I\'m super bouncy today!'],
    player_good_move: ['Whoa! That was a great move!', 'Wow, you\'re fast like me!'],
    player_blunder: ['Ooh, are you sure? Hee hee!', 'Yummy, that looks like a free carrot!'],
    player_captures: ['Hey! That was my favourite piece!', 'Eek! You got me!'],
    bot_captures: ['Crunch! Carrot time!', 'Hop! I took a piece!'],
    player_checks: ['Eek! My king is hiding!', 'Ahh, check! Let me hop away!'],
    bot_checks: ['Check! Hop hop!', 'Boing! Check!'],
    bot_winning: ['I\'m winning! This is so much fun!'],
    bot_losing: ['Uh oh, my ears are drooping...'],
    player_wins: ['You won! Great game, champ!', 'Yay for you! Let\'s play again sometime!'],
    bot_wins: ['I won! Hee hee! You played really well!', 'Hop hop, I win! Want a rematch?'],
    draw: ['A draw! We\'re both winners!'],
  },
  fox: {
    game_start: ['Let\'s see if you can outfox a fox!', 'I have a few tricks ready...'],
    player_good_move: ['Clever! Very clever!', 'Ooh, sneaky. I like it!'],
    player_blunder: ['A free snack? Don\'t mind if I do!', 'Hmm, is that piece safe?'],
    player_captures: ['Hey, that was my plan!', 'You caught that one. Nice!'],
    bot_captures: ['Snack time!', 'Got it! Watch your unguarded pieces!'],
    player_checks: ['Oops, I didn\'t see that coming!', 'Check? You tricky thing!'],
    bot_checks: ['Check! Surprise!', 'Peek-a-boo, check!'],
    bot_winning: ['My tricks are working!'],
    bot_losing: ['Hmm, you\'re trickier than me today!'],
    player_wins: ['You outfoxed the fox! Well played!'],
    bot_wins: ['Gotcha! Good game, come back for a rematch!'],
    draw: ['A draw! Two clever players!'],
  },
  bear: {
    game_start: ['Hello friend. Let\'s have a calm, strong game.', 'My fortress is ready.'],
    player_good_move: ['Hmm. That is a strong move.', 'Very solid. I like that.'],
    player_blunder: ['Take your time, friend. Look again.', 'Hmm. That piece looks lonely.'],
    player_captures: ['Ouch. A bump in my fortress.', 'You broke through! Good.'],
    bot_captures: ['Big bear paw!', 'I\'ll take that, thank you.'],
    player_checks: ['Ho ho! You found my king.', 'A check! Strong move.'],
    bot_checks: ['Check. Steady and strong.', 'Bear hug! Check!'],
    bot_winning: ['Slow and steady, my fortress holds.'],
    bot_losing: ['You are cracking my fortress. Impressive.'],
    player_wins: ['You won! A mighty game, friend.'],
    bot_wins: ['Good game, friend. You are getting stronger.'],
    draw: ['A draw. A very fair result.'],
  },
  eagle: {
    game_start: ['I see the whole board from up here. Let\'s begin.'],
    player_good_move: ['Excellent. That was the best move.', 'Sharp eyes! Well spotted.'],
    player_blunder: ['Careful. Look at the whole board.', 'Something is undefended. Can you see it?'],
    player_captures: ['Good capture. You spotted it.', 'Nicely done.'],
    bot_captures: ['Swoop!', 'I saw that from the sky.'],
    player_checks: ['A good check. I must defend.', 'Check! You\'re attacking well.'],
    bot_checks: ['Check. Find the safe square.', 'Check from above!'],
    bot_winning: ['My position is flying high.'],
    bot_losing: ['You are outplaying me. Impressive.'],
    player_wins: ['Victory is yours. Truly well played.'],
    bot_wins: ['Good game. Keep practising, you\'ll soar.'],
    draw: ['A draw. Well balanced.'],
  },
  lion: {
    game_start: ['Welcome to my kingdom. Show me your best.', 'Roar! Let the game begin!'],
    player_good_move: ['A royal move! I am impressed.', 'Hmm. You play like a true champion.'],
    player_blunder: ['Careful, young one. The lion is watching.', 'Are you sure about that move?'],
    player_captures: ['Grr! You dare take my piece?', 'A bold capture. Well done.'],
    bot_captures: ['Roar! That piece is mine.', 'The pride takes another.'],
    player_checks: ['Grr! You challenge the king?', 'Check! You are brave.'],
    bot_checks: ['Roar! Check!', 'Check. Bow to the king of the jungle!'],
    bot_winning: ['The pride is on the hunt!'],
    bot_losing: ['Grr... you are a fierce opponent.'],
    player_wins: ['You defeated the Lion! You have a champion\'s heart!'],
    bot_wins: ['Roar! The king wins. But you fought bravely!'],
    draw: ['A draw. You stood strong against the lion.'],
  },
};
