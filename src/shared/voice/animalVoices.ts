/**
 * ChessMed animal bot reactions: what each animal says, and which ElevenLabs voice says it.
 *
 * Used by the Arena (website + Android app). Recorded clips live at
 *   public/audio/bots/<animal>/<event>-<index>.mp3      e.g. public/audio/bots/bunny/player_captures-0.mp3
 * The player uses the clip when it exists, and falls back to device text-to-speech otherwise.
 *
 * Tone rules for a kids' app: the animals tease playfully and cheer good moves, but are never mean
 * about the player, never mock mistakes, and never pressure them to keep playing.
 * Lines are short (about 1-2 seconds) so they don't get annoying over many games.
 */

export type BotAnimal = 'bunny' | 'fox' | 'bear' | 'eagle' | 'lion';
/** Everyone who talks in the Arena: the animals + 🎅 Santa Bot (Christmas special; English only, no animated face). */
export type BotSpeaker = BotAnimal | 'santa';

export type ReactionEvent =
  | 'game_start'
  | 'player_good_move'   // player's move improved their position a lot
  | 'player_blunder'     // player's move lost material / a lot of eval
  | 'player_captures'    // player took one of the bot's pieces
  | 'bot_captures'       // bot took one of the player's pieces
  | 'player_checks'      // player gave check
  | 'bot_checks'         // bot gave check
  | 'bot_winning'        // bot clearly ahead (once per game)
  | 'bot_losing'         // bot clearly behind (once per game)
  | 'player_wins'
  | 'bot_wins'
  | 'draw';

export interface BotVoice {
  /** ElevenLabs voice (added to the ChessMed account's "My Voices"). */
  elevenLabsVoiceId: string;
  elevenLabsVoiceName: string;
  /** ElevenLabs voice_settings used when generating the clips. */
  settings: { stability: number; similarity_boost: number; style: number; speed: number };
  /** Fallback device text-to-speech (keep close to 1 so it doesn't sound squeaky). */
  ttsPitch: number;
  ttsRate: number;
}

export const BOT_VOICES: Record<BotSpeaker, BotVoice> = {
  bunny: {
    elevenLabsVoiceId: 'Jr72SE8p9OcJmr8hyX0D',
    elevenLabsVoiceName: 'Chutki - Cute Kids Cartoon Character',
    settings: { stability: 0.35, similarity_boost: 0.8, style: 0.55, speed: 1.05 },
    ttsPitch: 1.15, ttsRate: 1.05,
  },
  fox: {
    elevenLabsVoiceId: 'pt0Iailp6NXMdRw1n3c5',
    elevenLabsVoiceName: 'Adik M - Playful Cartoon Character',
    settings: { stability: 0.4, similarity_boost: 0.8, style: 0.5, speed: 1.0 },
    ttsPitch: 1.05, ttsRate: 1.05,
  },
  bear: {
    elevenLabsVoiceId: 'nMIA4WKPPcq1FPgrQWvp',
    elevenLabsVoiceName: 'Alok K - Calming Late Night Storyteller',
    settings: { stability: 0.55, similarity_boost: 0.8, style: 0.3, speed: 0.92 },
    ttsPitch: 0.9, ttsRate: 0.92,
  },
  eagle: {
    elevenLabsVoiceId: 'bajNon13EdhNMndG3z05',
    elevenLabsVoiceName: 'Male Eagle voice',
    settings: { stability: 0.5, similarity_boost: 0.8, style: 0.35, speed: 1.0 },
    ttsPitch: 1.0, ttsRate: 1.0,
  },
  lion: {
    elevenLabsVoiceId: 'MgKG6W05zBkvXijkNguO',
    elevenLabsVoiceName: 'Ranbir - Deep and Dramatic Storyteller',
    settings: { stability: 0.45, similarity_boost: 0.85, style: 0.5, speed: 0.92 },
    ttsPitch: 0.9, ttsRate: 0.92,
  },
  santa: {
    elevenLabsVoiceId: 'MDLAMJ0jxkpYkjXbmG4t',
    elevenLabsVoiceName: 'Jerry B - Jolly Santa Claus',
    settings: { stability: 0.5, similarity_boost: 0.8, style: 0.45, speed: 0.95 },
    ttsPitch: 0.85, ttsRate: 0.92,
  },
};

export const BOT_LINES: Record<BotSpeaker, Record<ReactionEvent, string[]>> = {
  // 🐰 Bunny (level 1): bubbly, giggly, loves carrots and hopping. Cheers the player on a lot.
  bunny: {
    game_start: ['Hop hop! Let\'s play chess!', 'Yay, a new game! I\'m ready!', 'Hello friend! Let\'s have fun!'],
    player_good_move: ['Wow! That was a super move!', 'Ooh, you\'re really good!', 'Shabash! Great move!'],
    player_blunder: ['Hee hee, are you sure about that?', 'Ooh, that piece looks like a free carrot!', 'Oopsie! Look again!'],
    player_captures: ['Hey! That was my favourite piece!', 'Eek! You got me!', 'Aww, my poor piece!'],
    bot_captures: ['Crunch crunch! Carrot time!', 'Hop! I took a piece!', 'Yummy!'],
    player_checks: ['Eek! My king needs to hide!', 'Check? Hop away, king!'],
    bot_checks: ['Check! Hop hop!', 'Boing! Check!'],
    bot_winning: ['I\'m winning! This is so much fun!'],
    bot_losing: ['Uh oh, my ears are drooping...'],
    player_wins: ['You won! Great game, champ!', 'Yay for you! You played so well!'],
    bot_wins: ['I won! Hee hee! You played really well too!', 'Hop hop, I win! Want a rematch?'],
    draw: ['A draw! We\'re both winners!'],
  },
  // 🦊 Fox (level 2): cheeky trickster, loves "free snacks" (undefended pieces).
  fox: {
    game_start: ['Let\'s see if you can outsmart a fox!', 'I have a few tricks ready... hehe.', 'Ready? Watch out for my traps!'],
    player_good_move: ['Clever! Very clever!', 'Ooh, sneaky. I like it!', 'Arre wah, nice one!'],
    player_blunder: ['A free snack? Don\'t mind if I do!', 'Hmm... is that piece really safe?', 'Hehe, I see something tasty.'],
    player_captures: ['Hey! That was part of my plan!', 'You caught that one. Nice!', 'Oops, my trick backfired!'],
    bot_captures: ['Snack time!', 'Got it! Always guard your pieces!', 'Too easy, hehe!'],
    player_checks: ['Whoa! I didn\'t see that coming!', 'Check? You tricky thing!'],
    bot_checks: ['Check! Surprise!', 'Peek-a-boo! Check!'],
    bot_winning: ['My tricks are working perfectly!'],
    bot_losing: ['Hmm, you\'re trickier than me today!'],
    player_wins: ['You outfoxed the fox! Well played!', 'Nobody beats my tricks... except you!'],
    bot_wins: ['Gotcha! Good game. Come back for a rematch!'],
    draw: ['A draw! Two clever players!'],
  },
  // 🐻 Bear (level 3): calm, warm, slow; builds a "fortress". Gentle and encouraging.
  bear: {
    game_start: ['Hello, friend. Let\'s have a strong, calm game.', 'My fortress is ready. Let\'s begin.'],
    player_good_move: ['Hmm. That is a strong move.', 'Very solid. I like that.', 'Good thinking, friend.'],
    player_blunder: ['Take your time, friend. Look again.', 'Hmm. That piece looks a little lonely.'],
    player_captures: ['Oof. A crack in my fortress.', 'You broke through! Good.'],
    bot_captures: ['Big bear paw!', 'I\'ll take that, thank you.'],
    player_checks: ['Ho ho! You found my king.', 'A check! That\'s a strong move.'],
    bot_checks: ['Check. Slow and steady.', 'Bear hug! Check!'],
    bot_winning: ['Slow and steady. My fortress holds.'],
    bot_losing: ['You are cracking my fortress. Impressive.'],
    player_wins: ['You won! A mighty game, friend.', 'Well done. You are getting very strong.'],
    bot_wins: ['Good game, friend. You are getting stronger every day.'],
    draw: ['A draw. A very fair result.'],
  },
  // 🦅 Eagle (level 4): clear, confident coach who "sees the whole board from the sky".
  eagle: {
    game_start: ['I see the whole board from up here. Let\'s begin.', 'Sharp eyes, clear mind. Your move.'],
    player_good_move: ['Excellent. That was the best move.', 'Sharp eyes! Well spotted.', 'Very good. That\'s strong chess.'],
    player_blunder: ['Careful. Look at the whole board.', 'Something is undefended. Can you see it?'],
    player_captures: ['Good capture. You spotted it.', 'Nicely done.'],
    bot_captures: ['Swoop!', 'I saw that from the sky.'],
    player_checks: ['A good check. I must defend.', 'Check! You\'re attacking well.'],
    bot_checks: ['Check. Find the safe square.', 'Check, from above!'],
    bot_winning: ['My position is flying high.'],
    bot_losing: ['You are outplaying me. Impressive.'],
    player_wins: ['Victory is yours. Truly well played.', 'You beat the Eagle. That takes real skill.'],
    bot_wins: ['Good game. Keep practising, and you\'ll soar.'],
    draw: ['A draw. Well balanced.'],
  },
  // 🦁 Lion (level 5): deep, royal, dramatic. Proud but always respectful and kind.
  lion: {
    game_start: ['Welcome to my kingdom. Show me your best.', 'Roar! Let the game begin!'],
    player_good_move: ['A royal move! I am impressed.', 'Hmm. You play like a true champion.'],
    player_blunder: ['Careful, young one. The lion is watching.', 'Are you sure about that move?'],
    player_captures: ['Grrr! You dare take my piece?', 'A bold capture. Well done.'],
    bot_captures: ['Roar! That piece is mine.', 'The pride takes another.'],
    player_checks: ['Grrr! You challenge the king?', 'Check! You are brave.'],
    bot_checks: ['Roar! Check!', 'Check. Bow to the king of the jungle!'],
    bot_winning: ['The pride is on the hunt!'],
    bot_losing: ['Grrr... you are a fierce opponent.'],
    player_wins: ['You defeated the Lion! You have a champion\'s heart!'],
    bot_wins: ['Roar! The king wins. But you fought bravely!'],
    draw: ['A draw. You stood strong against the lion.'],
  },
  // 🎅 Santa Bot (Christmas special, level 6): jolly and warm, cheers every child on, never mean.
  santa: {
    game_start: ['Ho ho ho! Merry Christmas! Let\'s play!', 'Ho ho ho! Ready for a Christmas game?', 'Santa is here! Show me your best moves!'],
    player_good_move: ['Ho ho ho! That move is on the nice list!', 'Wonderful! A present of a move!', 'Jingle bells, what a move!'],
    player_blunder: ['Ho ho... are you sure about that one?', 'Hmm, that piece looks like a free present!', 'Look again, little elf!'],
    player_captures: ['Oh ho! You took one of my reindeer!', 'Ho ho! Nicely done!', 'My poor piece! Off to the North Pole!'],
    bot_captures: ['Ho ho ho! Into Santa\'s sack!', 'A present for Santa!', 'Into the sleigh it goes!'],
    player_checks: ['Oh my! Check on Santa!', 'Ho ho, my king needs to hide in the chimney!'],
    bot_checks: ['Ho ho ho! Check!', 'Check! Jingle all the way!'],
    bot_winning: ['Ho ho ho! Santa is having fun!'],
    bot_losing: ['Oh dear, the reindeer are worried...'],
    player_wins: ['Ho ho ho! You beat Santa! Here is your Santa Badge! Merry Christmas!', 'You won! You are on the nice list! Merry Christmas!'],
    bot_wins: ['Ho ho ho! Santa wins this time. Try again, you can do it!', 'Good game! Come back and beat Santa!'],
    draw: ['A Christmas draw! Ho ho ho!'],
  },
};
