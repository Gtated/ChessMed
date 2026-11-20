import { QuizQuestion, PlayerGuessChallenge } from '../types/chessPlay';

export const SEED_QUIZZES: Omit<QuizQuestion, 'id'>[] = [
  {
    question: "Who was the youngest ever Challenger in the history of the World Chess Championship?",
    type: "champion",
    options: ["Garry Kasparov", "Magnus Carlsen", "Gukesh D", "Bobby Fischer"],
    correctAnswerIndex: 2,
    explanation: "At the age of 17 years and 11 months, Indian Grandmaster Gukesh D won the 2024 Candidates Tournament, breaking Garry Kasparov's 40-year-old record.",
    date: "2026-05-19" // Map dynamically in the page, default fallback match
  },
  {
    question: "Which chess opening is defined by the moves: 1.e4 e5 2.Nf3 Nc6 3.Bb5?",
    type: "opening",
    options: ["The Sicilian Defense", "The French Defense", "The Italian Game", "The Ruy Lopez (Spanish Opening)"],
    correctAnswerIndex: 3,
    explanation: "The Ruy Lopez or Spanish Opening is named after 16th-century Spanish priest Ruy López de Segura, and remains highly popular at all competitive levels.",
    date: "2026-05-20"
  },
  {
    question: "How many squares are there on a standard tournament chessboard?",
    type: "trivia",
    options: ["32 squares", "64 squares", "81 squares", "100 squares"],
    correctAnswerIndex: 1,
    explanation: "A standard chessboard has an 8x8 grid, yielding exactly 64 dark and light squares.",
    date: "2026-05-21"
  },
  {
    question: "Which world champion famously lost a matches series to the IBM supercomputer 'Deep Blue' in 1997?",
    type: "history",
    options: ["Anatoly Karpov", "Garry Kasparov", "Viswanathan Anand", "Vladimir Kramnik"],
    correctAnswerIndex: 1,
    explanation: "Garry Kasparov lost to Deep Blue in 1997. This was the first time a computer defeated a reigning world champion in a match under classical tournament controls.",
    date: "2026-05-22"
  },
  {
    question: "What is the name of the official title given to the strongest tournament players by FIDE?",
    type: "trivia",
    options: ["International Master", "FIDE Master", "Grandmaster", "Chess Champion"],
    correctAnswerIndex: 2,
    explanation: "The 'Grandmaster' (GM) title is the highest title a chess player can achieve, held for life once awarded by the International Chess Federation (FIDE).",
    date: "2026-05-23"
  }
];

export const SEED_CHALLENGES: Omit<PlayerGuessChallenge, 'id'>[] = [
  {
    name: "Magnus Carlsen",
    imageUrl: "/magnus_carlsen.jfif",
    aliases: ["carlsen", "magnus", "magnus carlsen", "mag"],
    clues: [
      "This legendary Norwegian star held the World Championship title from 2013 until 2023, choosing not to defend it in 2023.",
      "He attained the highest classical chess rating in history, peaking at an outstanding 2882.",
      "He is widely celebrated for his impeccable chess endgame grinding style and has won multiple World Rapid and Blitz titles."
    ],
    date: "2026-05-19"
  },
  {
    name: "Viswanathan Anand",
    imageUrl: "/viswanathan_anand.jfif",
    aliases: ["anand", "vishy", "vishy anand", "viswanathan", "v anand"],
    clues: [
      "He is known as the 'Lightning Kid' of Indian chess due to his incredibly fast tactical calculations.",
      "He became India's first-ever Grandmaster in 1988, inspiring an entire generation of chess masters.",
      "He was a 5-time Undisputed World Chess Champion, defending his crown successfully against Kramnik, Gelfand, and Topalov."
    ],
    date: "2026-05-20"
  },
  {
    name: "Hikaru Nakamura",
    imageUrl: "/hikaru_nakamura.jfif",
    aliases: ["hikaru", "nakamura", "hiki", "naka"],
    clues: [
      "He is one of the most famous chess streamers and content creators on YouTube and Twitch with millions of followers.",
      "A 5-time U.S. Chess Champion, he is widely regarded as one of the strongest speed chess (blitz and bullet) players of all time.",
      "His streaming catchphrase is 'I literally do not care' and he won the 2022 Bullet Chess Championship."
    ],
    date: "2026-05-21"
  },
  {
    name: "Garry Kasparov",
    imageUrl: "/garry_kasparov.jfif",
    aliases: ["kasparov", "garry", "garri kasparov"],
    clues: [
      "He became the youngest undisputed World Chess Champion in 1985 at the age of 22 by defeating Anatoly Karpov.",
      "He held the official world rank #1 active spot for a record 255 months throughout his legendary career.",
      "He was the first world champion to play a highly publicized match against a supercomputer named Deep Blue."
    ],
    date: "2026-05-22"
  },
  {
    name: "Bobby Fischer",
    imageUrl: "/bobby_fischer.jfif",
    aliases: ["fischer", "bobby", "robert fischer", "bobby fischer"],
    clues: [
      "He authored the famous, immortal work 'My 60 Memorable Games' in 1969.",
      "He defeated Boris Spassky in the historic 1972 World Championship in Reykjavik, ending Soviet dominance.",
      "He is widely known for completely walking away from professional competitive chess for decades after claiming the world crown."
    ],
    date: "2026-05-23"
  },
  {
    name: "Mikhail Tal",
    imageUrl: "/mikhail_tal.jfif",
    aliases: ["tal", "misha", "misha tal", "mikhail tal"],
    clues: [
      "He was nicknamed 'The Magician from Riga' due to his jaw-dropping, intuitive attacking masterclasses.",
      "He became the 8th World Chess Champion in 1960, utilizing highly aggressive and chaotic sacrifice combinations.",
      "He was known to play at light speed and loved to say: 'You must take your opponent into a deep dark forest where 2+2=5.'"
    ],
    date: "2026-05-24"
  },
  {
    name: "Gukesh D",
    imageUrl: "/gukesh_d.jfif",
    aliases: ["gukesh", "dommaraju gukesh", "d gukesh", "gukesh d"],
    clues: [
      "He is the third-youngest person in history to qualify for the Grandmaster title, achieving it at just 12 years of age.",
      "He won the Toronto Candidates Tournament in 2024 at just 17 years old, becoming the youngest world title challenger in history.",
      "He played Board 1 for India's historic Gold medal winning team at the 45th Chess Olympiad in Budapest, 2024."
    ],
    date: "2026-05-25"
  },
  {
    name: "Praggnanandhaa R",
    imageUrl: "/praggnanandhaa_r.jfif",
    aliases: ["pragg", "praggnanandhaa", "praggnananda", "pragg r", "r praggnanandhaa"],
    clues: [
      "He became an International Master at just 10 years and 10 months old, which was the youngest in historical records.",
      "He and his sibling Vaishali R became the first brother-sister duo in history to both achieve the full Grandmaster title.",
      "He reached the final of the 2023 FIDE World Cup in Baku, qualifying for the Candidates after an epic classical tie-break battle with Carlsen."
    ],
    date: "2026-05-26"
  },
  {
    name: "Judit Polgar",
    imageUrl: "/judit_polgar.jfif",
    aliases: ["polgar", "judit", "judith polgar"],
    clues: [
      "She is universally acknowledged as the strongest female chess player of all time.",
      "She achieved the full Grandmaster title in 1991 at 15 years old, breaking Bobby Fischer's absolute youngest GM record.",
      "She is the only woman ever to be ranked in the top 10 players in classical ELO ratings, peaking at world rank #8."
    ],
    date: "2026-05-27"
  },
  {
    name: "Fabiano Caruana",
    imageUrl: "/fabiano_caruana.jfif",
    aliases: ["caruana", "fabi", "fabiano"],
    clues: [
      "He represents the USA and achieved a historic peak rating of 2844, placing him as the third-highest rated player in history.",
      "He won the elite 2014 Sinquefield Cup by starting with an astonishing, legendary 7 consecutive wins (7/7) against a field of 2800-rated GMs.",
      "He contested Magnus Carlsen for the World Championship in London 2018, drawing all 12 classical games in a historic stalemate."
    ],
    date: "2026-05-28"
  },
  {
    name: "Ding Liren",
    imageUrl: "/ding_liren.jfif",
    aliases: ["ding", "ding liren", "liren"],
    clues: [
      "He became the first Chinese-born player to contest and win the Classical World Chess Championship in 2023.",
      "He held an elite undefeated streak of 100 classic chess games from August 2017 to November 2018, which was a record at the time.",
      "He defeated Ian Nepomniachtchi in a highly grueling, dramatic rapid playoff tiebreaker match in Astana to claim the global crown."
    ],
    date: "2026-05-29"
  },
  {
    name: "Anatoly Karpov",
    imageUrl: "/anatoly_karpov.jpg",
    aliases: ["karpov", "anatoly", "anatoli karpov"],
    clues: [
      "He was the undisputed World Chess Champion from 1975 to 1985 before his legendary multi-year rivalry with Kasparov.",
      "He is famous for his squeeze-like positional play, often described as a 'constrictor' style.",
      "He won the world title by default in 1975 when Bobby Fischer refused to defend his crown."
    ],
    date: "2026-05-30"
  },
  {
    name: "Vladimir Kramnik",
    imageUrl: "/vladimir_kramnik.jpg",
    aliases: ["kramnik", "vladimir", "vladimir kramnik"],
    clues: [
      "He became the Classical World Chess Champion in 2000 by defeating Garry Kasparov in a historical London match.",
      "He famously revived the Berlin Defense in the Ruy Lopez, using it as an impenetrable wall to neutralize Kasparov.",
      "He played a controversial World Championship match against Topalov in 2006, famously dubbed 'Toiletgate'."
    ],
    date: "2026-05-31"
  },
  {
    name: "Alireza Firouzja",
    imageUrl: "/alireza_firouzja.webp",
    aliases: ["firouzja", "alireza", "alireza firouzja"],
    clues: [
      "Born in Iran, this elite young grandmaster now represents France in international team events.",
      "He is the youngest player in chess history to cross the elite 2800 ELO rating mark, breaking Carlsen's record.",
      "He is known for his incredibly imaginative tactical blitz play and strong performances in speed chess tournaments."
    ],
    date: "2026-06-01"
  },
  {
    name: "Arjun Erigaisi",
    imageUrl: "/arjun_erigaisi.jpg",
    aliases: ["erigaisi", "arjun", "arjun erigaisi"],
    clues: [
      "He is one of the brightest young stars of Indian chess, hailing from Warangal, Telangana.",
      "He passed the historic 2800 ELO score in late 2024 through exceptional consistency in open tournaments.",
      "He won Board 3 Individual Gold for India's historic double-gold team at the 2024 Budapest Chess Olympiad."
    ],
    date: "2026-06-02"
  },
  {
    name: "Ian Nepomniachtchi",
    imageUrl: "/ian_nepomniachtchi.jpg",
    aliases: ["nepo", "nepomniachtchi", "ian", "nepomniachtchii", "ian nepo"],
    clues: [
      "He won back-to-back FIDE Candidates Tournaments in 2020-21 and 2022, earning consecutive World Championship matches.",
      "Renowned for his lightning-fast intuition, he often plays moves in mere seconds, putting immense clock pressure on opponents.",
      "He was an elite competitive DotA player before focusing completely on his chess career, climbing into the world top 5."
    ],
    date: "2026-06-03"
  },
  {
    name: "Levon Aronian",
    imageUrl: "/levon_aronian.jpg",
    aliases: ["aronian", "levon", "levon aronian"],
    clues: [
      "A national sports hero in Armenia who later joined the US federation, he led Armenia to three historic Chess Olympiad team golds.",
      "He is a two-time FIDE World Cup winner (2005 and 2017) and one of the rare players in history to exceed a 2830 classical ELO rating.",
      "Celebrated for his bohemian, deeply artistic chess style, he is universally respected as one of the most creative modern opening minds."
    ],
    date: "2026-06-04"
  },
  {
    name: "Anish Giri",
    imageUrl: "/anish_giri.jpg",
    aliases: ["giri", "anish", "anish giri"],
    clues: [
      "This Dutch Grandmaster earned his GM title at just 14 years and 7 months old, and is famous for his razor-sharp wit and banter on social media.",
      "He won the prestigious 85th Tata Steel Chess Tournament (Wijk aan Zee) in 2023 with a sensational home victory.",
      "Formerly teased by fans for drawing all 14 games at the 2016 Candidates, he is one of the world's most formidable opening theoreticians."
    ],
    date: "2026-06-05"
  },
  {
    name: "Vidit Gujrathi",
    imageUrl: "/vidit_gujrathi.jpg",
    aliases: ["vidit", "gujrathi", "vidit gujrathi"],
    clues: [
      "Hailing from Nashik, Maharashtra, he won the 2023 FIDE Grand Swiss tournament in Isle of Man with an inspired 8.5/11 score.",
      "He became the fourth Indian player in history to cross the elite 2700 ELO rating barrier and qualified for the 2024 Candidates Tournament.",
      "A key player on India's historic Gold-winning squad at the 2024 Budapest Olympiad, he is also one of chess's most popular online streamers."
    ],
    date: "2026-06-06"
  },
  {
    name: "Nodirbek Abdusattorov",
    imageUrl: "/nodirbek_abdusattorov.jpg",
    aliases: ["nodirbek", "abdusattorov", "nodirbek abdusattorov"],
    clues: [
      "At just 17 years old, he shocked the world by winning the 2021 World Rapid Championship, dethroning Magnus Carlsen and beating Nepo in tiebreaks.",
      "He led Uzbekistan to a sensational Team Gold medal on Board 1 at the 44th Chess Olympiad in Chennai in 2022.",
      "One of the fiercest and most relentless fighters of the new generation, he crossed 2780 in classical rating before his 20th birthday."
    ],
    date: "2026-06-07"
  },
  {
    name: "Wesley So",
    imageUrl: "/wesley_so.jpg",
    aliases: ["so", "wesley", "wesley so"],
    clues: [
      "Born in the Philippines and representing the USA, he became the inaugural official World Fischer Random (Chess960) Champion in 2019.",
      "A three-time United States Chess Champion (2017, 2020, 2021), he once recorded a staggering 67-game undefeated streak in classical chess.",
      "Known for his polite demeanor and incredible tactical accuracy, he reached world rank #2 with an astounding 2822 classical peak rating."
    ],
    date: "2026-06-08"
  },
  {
    name: "Alexander Alekhine",
    imageUrl: "/alexander_alekhine.jpg",
    aliases: ["alekhine", "alexander", "alexander alekhine"],
    clues: [
      "The 4th official World Chess Champion, he dethroned the supposedly invincible Capablanca in a grueling 34-game match in Buenos Aires in 1927.",
      "He invented the hypermodern defense (1.e4 Nf6) bearing his name, enticing white's central pawns forward to subsequently attack them.",
      "He is the only World Chess Champion in history to die while actively holding the title (1946 in Estoril, Portugal)."
    ],
    date: "2026-06-09"
  },
  {
    name: "Jose Raul Capablanca",
    imageUrl: "/jose_raul_capablanca.jpg",
    aliases: ["capablanca", "capa", "jose raul", "jose raul capablanca", "raul capablanca"],
    clues: [
      "Nicknamed 'The Human Chess Machine', this Cuban prodigy learned the rules of chess at age 4 simply by watching his father play.",
      "The 3rd World Chess Champion (1921-1927), he famously went undefeated in competitive chess for over 8 consecutive years (63 games).",
      "He is revered in chess history for making seemingly effortless, crystalline endgame moves that felt simple yet proved completely lethal."
    ],
    date: "2026-06-10"
  },
  {
    name: "Paul Morphy",
    imageUrl: "/paul_morphy.jpg",
    aliases: ["morphy", "paul", "paul morphy"],
    clues: [
      "The unofficial American World Champion of the mid-19th century, he traveled to Europe in 1858 and decisively defeated every master he faced.",
      "He authored the immortal 'Opera Game' in Paris in 1858 during a performance of Norma, sacrificing queen and rooks for an aesthetic checkmate.",
      "Often hailed as 'The Pride and Sorrow of Chess', he abruptly retired from the game in his early twenties to practice law in New Orleans."
    ],
    date: "2026-06-11"
  },
  {
    name: "Hou Yifan",
    imageUrl: "/hou_yifan.jpg",
    aliases: ["hou", "yifan", "hou yifan"],
    clues: [
      "A 4-time Women's World Chess Champion, she earned the full Grandmaster title at age 14 years and 6 months, the youngest female in history at the time.",
      "She is only the second woman in chess history to cross the 2680 rating barrier and break into the FIDE overall Top 100 players list.",
      "A Rhodes Scholar who studied at the University of Oxford, she subsequently became a professor at Shenzhen University."
    ],
    date: "2026-06-12"
  },
  {
    name: "Maxime Vachier-Lagrave",
    imageUrl: "/maxime_vachier_lagrave.jpg",
    aliases: ["mvl", "vachier", "lagrave", "vachier-lagrave", "maxime"],
    clues: [
      "Affectionately recognized across the globe by his initials 'MVL', he is France's most decorated modern chess grandmaster.",
      "He won the World Blitz Chess Championship in 2021, defeating Jan-Krzysztof Duda in an exhilarating playoff final in Warsaw.",
      "Widely recognized as the world's leading authority on the Sicilian Najdorf and Grünfeld Defenses, playing them faithfully at the highest levels."
    ],
    date: "2026-06-13"
  },
  {
    name: "Richard Rapport",
    imageUrl: "/richard_rapport.jpg",
    aliases: ["rapport", "richard", "richard rapport"],
    clues: [
      "Known for his flamboyant fashion and unconventional play, he regularly revives creative sidelines like 1.b3 and eccentric piece journeys.",
      "He served as Ding Liren's chief second and opening mastermind during Ding's historic 2023 World Chess Championship victory.",
      "Earning his Grandmaster title at age 13 years and 11 months, he has consistently ranked among the world's top 10 classical players."
    ],
    date: "2026-06-14"
  },
  {
    name: "Daniil Dubov",
    imageUrl: "/daniil_dubov.jpg",
    aliases: ["dubov", "daniil", "daniil dubov"],
    clues: [
      "He won the World Rapid Chess Championship in 2018 in St. Petersburg, going undefeated ahead of Carlsen, Nakamura, and Anand.",
      "He served as a principal creative opening analyst for Magnus Carlsen across multiple World Championship matches in 2018 and 2021.",
      "A cult icon for chess enthusiasts, he is renowned for fearless speculative piece sacrifices and avant-garde kingside attack concepts."
    ],
    date: "2026-06-15"
  },
  {
    name: "Hans Niemann",
    imageUrl: "/hans_niemann.jpg",
    aliases: ["niemann", "hans", "hans niemann"],
    clues: [
      "He found himself at the center of global mainstream media in September 2022 after defeating Magnus Carlsen with the black pieces in St. Louis.",
      "Following his dramatic victory, he gave an iconic post-game interview delivering the phrase: 'The chess speaks for itself'.",
      "Known for his uncompromising work ethic, he played hundreds of open classical games across the globe to surge past 2730 in live rating."
    ],
    date: "2026-06-16"
  },
  {
    name: "Emanuel Lasker",
    imageUrl: "/emanuel_lasker.jpg",
    aliases: ["lasker", "emanuel", "emanuel lasker"],
    clues: [
      "He held the World Chess Championship crown for an extraordinary 27 consecutive years (1894–1921), the longest unbroken reign in history.",
      "A doctorate-holding mathematician and philosopher, he made foundational contributions to commutative ring theory (Lasker–Noether theorem).",
      "He pioneered the psychological method in chess, deliberately picking moves that would make his specific opponent uncomfortable."
    ],
    date: "2026-06-17"
  },
  {
    name: "Tigran Petrosian",
    imageUrl: "/tigran_petrosian.jpg",
    aliases: ["petrosian", "tigran", "tigran petrosian"],
    clues: [
      "The 9th World Chess Champion (1963–1969), he earned the formidable nickname 'Iron Tigran' due to his nearly impenetrable prophylaxis.",
      "He elevated the positional exchange sacrifice to an art form—frequently surrendering a rook for a minor piece to lock down critical squares.",
      "He ended the dominant reign of Mikhail Botvinnik in 1963 and successfully defended his global title against Boris Spassky in 1966."
    ],
    date: "2026-06-18"
  },
  {
    name: "Boris Spassky",
    imageUrl: "/boris_spassky.jpg",
    aliases: ["spassky", "boris", "boris spassky"],
    clues: [
      "The 10th World Chess Champion (1969–1972), he was renowned for his universal style capable of executing both romantic attacks and calm grinds.",
      "He stood in the global spotlight opposite Bobby Fischer in the sensational 1972 World Championship in Reykjavik, known as the 'Match of the Century'.",
      "A beloved gentleman of the board, he famously stood up with the Icelandic audience to applaud Fischer after Fischer's Game 6 triumph."
    ],
    date: "2026-06-19"
  },
  {
    name: "Alexandra Kosteniuk",
    imageUrl: "/alexandra_kosteniuk.jpg",
    aliases: ["kosteniuk", "alexandra", "alexandra kosteniuk"],
    clues: [
      "Widely known as the 'Chess Queen', she reigned as the 12th Women's World Chess Champion after winning the tournament in Nalchik in 2008.",
      "In 2021, she achieved a historic double by winning both the inaugural Women's FIDE World Cup in Sochi and the Women's World Rapid crown.",
      "A tireless promoter of the game worldwide, she has authored popular books including 'How I Became Grandmaster at Age 14'."
    ],
    date: "2026-06-20"
  },
  {
    name: "Anna Muzychuk",
    imageUrl: "/anna_muzychuk.jpg",
    aliases: ["muzychuk", "anna", "anna muzychuk"],
    clues: [
      "One of Ukraine's greatest players, she is only the fourth female player in chess history to cross the 2600 classical FIDE rating mark.",
      "She achieved the legendary speed chess double in 2016 in Doha by claiming both the Women's World Rapid and World Blitz titles in the same week.",
      "Together with sister Mariya, they represent the most successful sibling grandmaster pairing in women's chess history."
    ],
    date: "2026-06-21"
  },
  {
    name: "Vaishali Rameshbabu",
    imageUrl: "/vaishali_rameshbabu.jpg",
    aliases: ["vaishali", "rameshbabu vaishali", "vaishali r", "r vaishali"],
    clues: [
      "She clinched her Grandmaster title in 2023, making her and brother Praggnanandhaa the first sibling grandmaster duo in chess history.",
      "She won the prestigious FIDE Women's Grand Swiss in 2023 to qualify directly for the 2024 Candidates Tournament in Toronto.",
      "She played Board 2 for India's historic Gold-winning Women's team at the 45th Chess Olympiad in Budapest, securing individual gold as well."
    ],
    date: "2026-06-22"
  },
  {
    name: "Vassily Ivanchuk",
    imageUrl: "/vassily_ivanchuk.jpg",
    aliases: ["ivanchuk", "chucky", "vassily", "vasyl ivanchuk"],
    clues: [
      "Affectionately dubbed 'Chucky' or 'Planet Ivanchuk', this Ukrainian maestro is universally revered as one of the most brilliant minds to ever play chess.",
      "At the 2016 World Rapid Championship in Doha, he stormed to gold at age 47 ahead of Carlsen, famously playing checkers while waiting on stage.",
      "Garry Kasparov once declared that when Ivanchuk is on top of his game, his chess depth and intuition are second to absolutely nobody."
    ],
    date: "2026-06-23"
  },
  {
    name: "Koneru Humpy",
    imageUrl: "/koneru_humpy.jpg",
    aliases: ["humpy", "koneru", "koneru humpy", "humpy koneru"],
    clues: [
      "In 2002, this prodigy from Andhra Pradesh became the youngest woman in history to earn the full Grandmaster title at age 15 years and 1 month.",
      "She captured the Women's World Rapid Chess Championship in Moscow in 2019 after a dramatic Armageddon playoff.",
      "Reaching an elite peak classical rating of 2623, she has served as India's highest-ranked female player and role model for over two decades."
    ],
    date: "2026-06-24"
  },
  {
    name: "Shakhriyar Mamedyarov",
    imageUrl: "/shakhriyar_mamedyarov.jpg",
    aliases: ["mamedyarov", "shakh", "shakhriyar"],
    clues: [
      "Affectionately nicknamed 'Shakh', this Azerbaijani superstar is the sixth-highest rated player in chess history with a 2820 peak rating.",
      "World Rapid Champion in 2013, he is famed across the chess world for his devastating kingside attacks and intuitive tactical pawn assaults.",
      "He is the only competitor in history to win the World Junior Chess Championship two times (2003 and 2005)."
    ],
    date: "2026-06-25"
  },
  {
    name: "Teimour Radjabov",
    imageUrl: "/teimour_radjabov.jpg",
    aliases: ["radjabov", "teimour", "teimour radjabov"],
    clues: [
      "In 2003 at just 15 years old, he defeated Garry Kasparov with black in Linares, becoming the youngest player to defeat a reigning world #1 in rated chess.",
      "He won the grueling 128-player FIDE World Cup in 2019 in Khanty-Mansiysk, knocking out Ding Liren in the tiebreak finals.",
      "A renowned grandmaster of the King's Indian Defense, he secured 3rd place in the 2022 Candidates Tournament in Madrid."
    ],
    date: "2026-06-26"
  },
  {
    name: "Peter Svidler",
    imageUrl: "/peter_svidler.jpg",
    aliases: ["svidler", "peter", "peter svidler"],
    clues: [
      "An 8-time Russian Chess Champion, establishing an unmatched record of national titles in modern chess history.",
      "He captured the FIDE World Cup in 2011 in Khanty-Mansiysk and has competed in three World Championship Candidates Tournaments.",
      "Widely treasured by chess enthusiasts as one of the most erudite, entertaining, and witty grandmaster commentators in the world."
    ],
    date: "2026-06-27"
  },
  {
    name: "Wilhelm Steinitz",
    imageUrl: "/wilhelm_steinitz.jpg",
    aliases: ["steinitz", "wilhelm", "wilhelm steinitz"],
    clues: [
      "The 1st official World Chess Champion (1886–1894), defeating Johannes Zukertort in the inaugural world title match.",
      "Regarded as the 'Father of Modern Positional Chess', he revolutionized the game by replacing reckless attacks with objective strategic laws.",
      "He demonstrated that attacks must be grounded in concrete positional advantages, and showed that the king is a potent weapon in endgames."
    ],
    date: "2026-06-28"
  }
];
