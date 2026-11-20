export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  difficulty: 'level_1' | 'level_2' | 'level_3' | 'level_4' | 'level_5';
  category: 'World Champions' | 'Chess History' | 'Openings' | 'Famous Games' | 'Modern Chess' | 'Indian Chess' | 'Chess Culture';
  points: number;
}

export const DIFFICULTY_LEVELS = [
  { id: 'level_1', label: 'Level 1', points: 5, minPointsRequired: 0, text: 'Friendly introductions and fundamental chess lore.' },
  { id: 'level_2', label: 'Level 2', points: 7, minPointsRequired: 150, text: 'Legends, classic tournaments, and opening structures.' },
  { id: 'level_3', label: 'Level 3', points: 10, minPointsRequired: 450, text: 'Obscure world champion facts and intricate history.' },
  { id: 'level_4', label: 'Level 4', points: 12, minPointsRequired: 1000, text: 'Deep chess culture, dates, and historical records.' },
  { id: 'level_5', label: 'Level 5', points: 15, minPointsRequired: 2000, text: 'Legendary trivia only certified historic grandmasters recall.' },
];

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  // --- CATEGORY: World Champions (15 Questions) ---
  {
    id: 'wc_1',
    question: 'Who was the official first Undisputed World Chess Champion in history?',
    options: ['Paul Morphy', 'Adolf Anderssen', 'Wilhelm Steinitz', 'Johannes Zukertor'],
    correctAnswerIndex: 2,
    explanation: 'Wilhelm Steinitz became the first official World Champion in 1886 after defeating Johannes Zukertort in their historic match.',
    difficulty: 'level_1',
    category: 'World Champions',
    points: 30
  },
  {
    id: 'wc_2',
    question: 'Garry Kasparov became the youngest undisputed World Champion in 1985 by defeating which legendary positional master?',
    options: ['Anatoly Karpov', 'Boris Spassky', 'Mikhail Tal', 'Bobby Fischer'],
    correctAnswerIndex: 0,
    explanation: 'Garry Kasparov defeated Anatoly Karpov in the 1985 World Chess Championship match at age 22, launching a historic 15-year reign.',
    difficulty: 'level_2',
    category: 'World Champions',
    points: 60
  },
  {
    id: 'wc_3',
    question: 'Who was the 10th World Chess Champion, celebrated for his pioneering preventative and positional defensive systems?',
    options: ['Mikhail Botvinnik', 'Tigran Petrosian', 'Vasily Smyslov', 'Boris Spassky'],
    correctAnswerIndex: 1,
    explanation: 'Tigran Petrosian was the 10th World Champion (1963-1969), famous for his prophylactic chess approach and exchange sacrifices.',
    difficulty: 'level_4',
    category: 'World Champions',
    points: 250
  },
  {
    id: 'wc_4',
    question: 'Five-time World Chess Champion Magnus Carlsen representing which country has dominated classical chess ratings?',
    options: ['Sweden', 'Norway', 'Denmark', 'Iceland'],
    correctAnswerIndex: 1,
    explanation: 'Born in Tønsberg in 1990, Magnus Carlsen represents Norway and has maintained the number one world rating rank since 2011.',
    difficulty: 'level_1',
    category: 'World Champions',
    points: 30
  },
  {
    id: 'wc_5',
    question: 'Which prodigy from Cuba was nicknamed the "Mozart of Chess" and held the World Champion title from 1921 to 1927?',
    options: ['Emanuel Lasker', 'Alexander Alekhine', 'Jose Raul Capablanca', 'Max Euwe'],
    correctAnswerIndex: 2,
    explanation: 'Jose Raul Capablanca is legendary for his endgame mastery, rapid speed, and incredible positional intuition.',
    difficulty: 'level_2',
    category: 'World Champions',
    points: 60
  },
  {
    id: 'wc_6',
    question: 'Who was the first American-born World Chess Champion, winning the famous match in Reykjavik, Iceland?',
    options: ['Bobby Fischer', 'Paul Morphy', 'Samuel Reshevsky', 'Frank Marshall'],
    correctAnswerIndex: 0,
    explanation: 'Bobby Fischer conquered Soviet dominance by defeating Boris Spassky in 1972, gaining immortal world recognition.',
    difficulty: 'level_1',
    category: 'World Champions',
    points: 30
  },
  {
    id: 'wc_7',
    question: 'What iconic nickname was bestowed upon the aggressive 8th World Champion Mikhail Tal due to his creative, chaotic sacrifices?',
    options: ['The Tiger of Madras', 'The Magician from Riga', 'The Iron Tiger', 'The positional wizard'],
    correctAnswerIndex: 1,
    explanation: 'Born in Latvia, Mikhail Tal was celebrated as "The Magician from Riga" due to his astonishing attacking genius and intuitive sacrifices.',
    difficulty: 'level_2',
    category: 'World Champions',
    points: 60
  },
  {
    id: 'wc_8',
    question: 'Which legendary French-Russian tactician is the only World Champion to have died while holding the official active title?',
    options: ['Max Euwe', 'Alexander Alekhine', 'Wilhelm Steinitz', 'Mikhail Botvinnik'],
    correctAnswerIndex: 1,
    explanation: 'Alexander Alekhine died in Portugal in 1946 while still holding the crown, which subsequently led FIDE to organize the 1948 championship tournament.',
    difficulty: 'level_3',
    category: 'World Champions',
    points: 120
  },
  {
    id: 'wc_9',
    question: 'Which world champion was a professional electrical engineer and is considered the patriarch of the state Soviet chess school?',
    options: ['Mikhail Botvinnik', 'Vasily Smyslov', 'Anatoly Karpov', 'Boris Spassky'],
    correctAnswerIndex: 0,
    explanation: 'Mikhail Botvinnik won the championship three times and was a PhD in electrical engineering who designed early computer chess algorithms.',
    difficulty: 'level_5',
    category: 'World Champions',
    points: 500
  },
  {
    id: 'wc_10',
    question: 'Professor Max Euwe, who shocked the chess world by defeating Alekhine for the crown in 1935, belonged to which country?',
    options: ['Belgium', 'Germany', 'Netherlands', 'Austria'],
    correctAnswerIndex: 2,
    explanation: 'Max Euwe was the 5th World Champion and later served as FIDE President. He was Dutch.',
    difficulty: 'level_5',
    category: 'World Champions',
    points: 500
  },
  {
    id: 'wc_11',
    question: 'Who defeated Viswanathan Anand in Chennai, India in 2013 to claim the undisputed World Champion title?',
    options: ['Magnus Carlsen', 'Levon Aronian', 'Vladimir Kramnik', 'Sergey Karjakin'],
    correctAnswerIndex: 0,
    explanation: 'Magnus Carlsen defeated Anand in 2013 by a score of 6.5 - 3.5, ushering in the modern era of Carlsen dominance.',
    difficulty: 'level_1',
    category: 'World Champions',
    points: 30
  },
  {
    id: 'wc_12',
    question: 'Vladimir Kramnik ended whose legendary 15-year world championship reign in London, 2000?',
    options: ['Garry Kasparov', 'Anatoly Karpov', 'Viswanathan Anand', 'Gata Kamsky'],
    correctAnswerIndex: 0,
    explanation: 'Kramnik used the famous Berlin Defense in the Ruy Lopez to neutralize Garry Kasparov and claim the classic crown in 2000.',
    difficulty: 'level_3',
    category: 'World Champions',
    points: 120
  },
  {
    id: 'wc_13',
    question: 'Who became the FIDE Classical World Chess Champion in 2023 by defeating Ian Nepomniachtchi in Astana?',
    options: ['Liren Ding', 'Magnus Carlsen', 'Alireza Firouzja', 'Hikaru Nakamura'],
    correctAnswerIndex: 0,
    explanation: 'Ding Liren won the tense rapid tie-breaks in April 2023 to become China\'s first-ever Classical World Chess Champion.',
    difficulty: 'level_2',
    category: 'World Champions',
    points: 60
  },
  {
    id: 'wc_14',
    question: 'Emanuel Lasker holds the record for holding the World Chess Champion title for how many consecutive years?',
    options: ['12 Years', '18 Years', '27 Years', '31 Years'],
    correctAnswerIndex: 2,
    explanation: 'Emanuel Lasker defended his crown from 1894 to 1921, lasting exactly 27 years as the world chess champion.',
    difficulty: 'level_4',
    category: 'World Champions',
    points: 250
  },
  {
    id: 'wc_15',
    question: 'Boris Spassky, who contested Bobby Fischer in Reykjavik, represented which mighty nation?',
    options: ['Soviet Union', 'United States', 'Yugoslavia', 'Poland'],
    correctAnswerIndex: 0,
    explanation: 'Spassky was the crown jewel of the Soviet Union Chess School but displayed immense sportsmanship and class throughout the cold war duel.',
    difficulty: 'level_3',
    category: 'World Champions',
    points: 120
  },

  // --- CATEGORY: Chess History (15 Questions) ---
  {
    id: 'ch_1',
    question: 'In which century were the modern powerful movement rules for the Queen officially established?',
    options: ['10th Century', '13th Century', '15th Century', '18th Century'],
    correctAnswerIndex: 2,
    explanation: 'The Queen went from a weak piece moving one square diagonally to the most powerful piece in the late 15th Century in Europe.',
    difficulty: 'level_4',
    category: 'Chess History',
    points: 250
  },
  {
    id: 'ch_2',
    question: 'What is the ancestral precursor of chess originating in Gupta-era India?',
    options: ['Chaturanga', 'Shogi', 'Go', 'Xianqi'],
    correctAnswerIndex: 0,
    explanation: 'Chaturanga dates back to the 6th century AD. It featured divisions of military: infantry, cavalry, elephants, and chariotry.',
    difficulty: 'level_1',
    category: 'Chess History',
    points: 30
  },
  {
    id: 'ch_3',
    question: 'Which European country is widely considered the birthplace of early modern chess theory during the Renaissance era?',
    options: ['Italy', 'Spain', 'France', 'England'],
    correctAnswerIndex: 1,
    explanation: 'Spain was home to Lucena, who published the earliest surviving printed chess book in 1497 containing modern rules.',
    difficulty: 'level_3',
    category: 'Chess History',
    points: 120
  },
  {
    id: 'ch_4',
    question: 'In which year and city was the first official Chess Olympiad organized by FIDE?',
    options: ['1924 in Paris', '1927 in London', '1930 in Hamburg', '1950 in Dubrovnik'],
    correctAnswerIndex: 1,
    explanation: 'The first official International Chess Olympiad was held in July 1927 in London, featuring 16 competing countries.',
    difficulty: 'level_5',
    category: 'Chess History',
    points: 500
  },
  {
    id: 'ch_5',
    question: 'Which 2021 game set the record for the longest individual World Chess Championship game ever played by moves?',
    options: ['Anand vs Kramnik (Game 9)', 'Carlsen vs Nepomniachtchi (Game 6)', 'Kasparov vs Karpov (Game 24)', 'Fischer vs Spassky (Game 3)'],
    correctAnswerIndex: 1,
    explanation: 'Game 6 of the 2021 World Championship match was an epic duel lasting 136 moves, taking 7 hours and 45 minutes.',
    difficulty: 'level_5',
    category: 'Chess History',
    points: 500
  },
  {
    id: 'ch_6',
    question: 'Where was the famous Cold War duel "Match of the Century" between Fischer and Spassky staged in 1972?',
    options: ['Reykjavik, Iceland', 'London, UK', 'Moscow, Russia', 'Havana, Cuba'],
    correctAnswerIndex: 0,
    explanation: 'The match was played in the Laugardalshöll arena in Reykjavik, Iceland, following months of political negotiations.',
    difficulty: 'level_2',
    category: 'Chess History',
    points: 60
  },
  {
    id: 'ch_7',
    question: 'What year was FIDE—the International Chess Federation—founded in Paris, France?',
    options: ['1896', '1914', '1924', '1945'],
    correctAnswerIndex: 2,
    explanation: 'FIDE was founded on July 20, 1924, in Paris during the summer Olympic Games.',
    difficulty: 'level_4',
    category: 'Chess History',
    points: 250
  },
  {
    id: 'ch_8',
    question: 'Which 19th-century American genius was referred to as "The Pride and Sorrow of Chess"?',
    options: ['Paul Morphy', 'Wilhelm Steinitz', 'Howard Staunton', 'Adolf Anderssen'],
    correctAnswerIndex: 0,
    explanation: 'Paul Morphy dominated global chess for several years but abandoned chess at a young age, earning him this poignant title.',
    difficulty: 'level_2',
    category: 'Chess History',
    points: 60
  },
  {
    id: 'ch_9',
    question: 'Which chess organization was founded in 1986 by outstanding GMs to represent professional tournament conditions directly?',
    options: ['Grandmaster Association (GMA)', 'FIDE Elite Club', 'PCA (Professional Chess Association)', 'ACP (Association of Chess Professionals)'],
    correctAnswerIndex: 0,
    explanation: 'Garry Kasparov led the creation of the GMA in 1986 to give professional grandmasters a voice alongside FIDE.',
    difficulty: 'level_5',
    category: 'Chess History',
    points: 500
  },
  {
    id: 'ch_10',
    question: 'In a standard game of chess, which side traditionally makes the first move?',
    options: ['Black', 'White', 'The player with higher rating', 'Decided by flip of a coin'],
    correctAnswerIndex: 1,
    explanation: 'White historically and universally starts the turn-based action in all standard classical chess rules.',
    difficulty: 'level_1',
    category: 'Chess History',
    points: 30
  },
  {
    id: 'ch_11',
    question: 'The first international modern grandmaster chess tournament in 1851 was held where alongside the Great Exhibition?',
    options: ['Paris, France', 'London, England', 'Berlin, Germany', 'New York, USA'],
    correctAnswerIndex: 1,
    explanation: 'The historic London 1851 tournament was won by Adolf Anderssen of Germany, asserting his status as the informal world champion.',
    difficulty: 'level_3',
    category: 'Chess History',
    points: 120
  },
  {
    id: 'ch_12',
    question: 'Francois-Andre Danican Philidor, the key 18th-century theorist who declared "Pawns are the soul of Chess," was also famous as a composer of what?',
    options: ['Opera Comique', 'Military marches', 'Piano symphonies', 'Cathedral choirs'],
    correctAnswerIndex: 0,
    explanation: 'Philidor was a prominent composer of comic opera in Paris, finding equal fame in artistic music circles and chess clubs.',
    difficulty: 'level_5',
    category: 'Chess History',
    points: 500
  },
  {
    id: 'ch_13',
    question: 'Hungarian-American physicist Arpad Elo designed which revolutionized rating system in 1960?',
    options: ['Swiss Pairing System', 'ELO Rating System', 'Pawn structure diagrams', 'Anti-cheating sensors'],
    correctAnswerIndex: 1,
    explanation: 'Arpad Elo developed the statistical rating system for evaluating player chess skills which was officially adopted by FIDE in 1970.',
    difficulty: 'level_1',
    category: 'Chess History',
    points: 30
  },
  {
    id: 'ch_14',
    question: 'Howard Staunton, who gave his name to standard pieces, was of which nationality?',
    options: ['British', 'French', 'Russian', 'Austrian'],
    correctAnswerIndex: 0,
    explanation: 'Howard Staunton was an English champion who published the first chess columnar journals and standardized chess pieces to prevent game confusion.',
    difficulty: 'level_3',
    category: 'Chess History',
    points: 120
  },
  {
    id: 'ch_15',
    question: 'In which decade did the Chess Clock first get designed and integrated into professional tournament matches?',
    options: ['1850s', '1880s', '1920s', '1950s'],
    correctAnswerIndex: 1,
    explanation: 'The mechanical tumbling double chess clock made its debut in London 1883 to solve the problem of excessively long match durations.',
    difficulty: 'level_2',
    category: 'Chess History',
    points: 60
  },

  // --- CATEGORY: Openings (15 Questions) ---
  {
    id: 'op_1',
    question: 'Which chess opening sequence is defined by the starting move 1.e4 c5?',
    options: ['The French Defense', 'The Sicilian Defense', 'The Caro-Kann Defense', 'The Italian Game'],
    correctAnswerIndex: 1,
    explanation: 'The Sicilian Defense is the most popular asymmetrical defence to 1.e4, fighting immediately for control of the d4 square.',
    difficulty: 'level_1',
    category: 'Openings',
    points: 30
  },
  {
    id: 'op_2',
    question: 'What opening sequence begins with the moves 1.d4 d5 2.c4?',
    options: ['The Slav Defense', 'The King\'s Indian Defense', 'The Queen\'s Gambit', 'The Reti Opening'],
    correctAnswerIndex: 2,
    explanation: '1.d4 d5 2.c4 defines the classic Queen\'s Gambit, offering white immediate center development pressure.',
    difficulty: 'level_1',
    category: 'Openings',
    points: 30
  },
  {
    id: 'op_3',
    question: 'What defense is defined by the starting pawn placement of 1.e4 e6?',
    options: ['French Defense', 'Sicilian Defense', 'Caro-Kann Defense', 'Nimzowitsch Defense'],
    correctAnswerIndex: 0,
    explanation: 'The French Defense blocks active white light-squared bishops, preparing a counter-strike on d5.',
    difficulty: 'level_1',
    category: 'Openings',
    points: 30
  },
  {
    id: 'op_4',
    question: 'Which classic opening is defined by the moves 1.e4 e5 2.Nf3 Nc6 3.Bb5?',
    options: ['The Italian Game', 'The Spanish Game (Ruy Lopez)', 'The Scotch Game', 'The Vienna Game'],
    correctAnswerIndex: 1,
    explanation: 'The Spanish Game or Ruy Lopez, named after the 16th-century Spanish priest, is one of the oldest and most analyzed openings.',
    difficulty: 'level_2',
    category: 'Openings',
    points: 60
  },
  {
    id: 'op_5',
    question: 'Which solid defensive structure starts with 1.e4 c6 and prepares ...d5 on the next move?',
    options: ['Caro-Kann Defense', 'French Defense', 'Scandinavian Defense', 'Pirc Defense'],
    correctAnswerIndex: 0,
    explanation: 'The Caro-Kann Defense is a remarkably resilient response, keeping the light-squared bishop active.',
    difficulty: 'level_2',
    category: 'Openings',
    points: 60
  },
  {
    id: 'op_6',
    question: 'What counter-attacking option against 1.d4 starts with 1...Nf6 2.c4 g6 3.Nc3 Bg7?',
    options: ['The Queen\'s Indian', 'The Gruenfeld Defense', 'The King\'s Indian Defense', 'The Nimzo-Indian'],
    correctAnswerIndex: 2,
    explanation: 'The King\'s Indian is a hypermodern opening where black accepts white control of the center initially to assault it dynamically later.',
    difficulty: 'level_3',
    category: 'Openings',
    points: 120
  },
  {
    id: 'op_7',
    question: 'Which hypermodern opening option starts with the single knight move 1.Nf3?',
    options: ['Reti Opening', 'English Opening', 'Bird\'s Opening', 'Larsen\'s Opening'],
    correctAnswerIndex: 0,
    explanation: 'Named after Richard Reti, 1.Nf3 fights for key central fields without immediately committing a center pawn.',
    difficulty: 'level_4',
    category: 'Openings',
    points: 250
  },
  {
    id: 'op_8',
    question: 'Which opening starts with 1.e4 d5 immediately challenging white\'s central pawn?',
    options: ['Scandinavian Defense', 'Sicilian Defense', 'Caro-Kann Defense', 'French Defense'],
    correctAnswerIndex: 0,
    explanation: 'The Scandinavian Defense forces white to capture or advance, leading to active positions for black\'s queen.',
    difficulty: 'level_1',
    category: 'Openings',
    points: 30
  },
  {
    id: 'op_9',
    question: 'Which provocative defense in reply to 1.e4 features the knight jump 1...Nf6?',
    options: ['Alekhine\'s Defense', 'Pirc Defense', 'Modern Defense', 'Budapest Gambit'],
    correctAnswerIndex: 0,
    explanation: 'Alekhine\'s Defense entices white to push e5, overextending center pawns for long-term targets.',
    difficulty: 'level_4',
    category: 'Openings',
    points: 250
  },
  {
    id: 'op_10',
    question: 'What opening is characterized by white making the unconventional flank advance 1.f4?',
    options: ['Bird\'s Opening', 'Sokolsky Opening', 'Grobs Opening', 'Reti Opening'],
    correctAnswerIndex: 0,
    explanation: 'Named after Henry Bird, 1.f4 controls the e5 square from the first move but slightly weakens white\'s king safety.',
    difficulty: 'level_3',
    category: 'Openings',
    points: 120
  },
  {
    id: 'op_11',
    question: 'What romantic gambit is defined by the sequence 1.e4 e5 2.f4?',
    options: ['King\'s Gambit', 'Queen\'s Gambit', 'Evans Gambit', 'Danube Gambit'],
    correctAnswerIndex: 0,
    explanation: 'The King\'s Gambit was a centerpiece of 19th-century attacking chess, sacrificing the f-pawn for rapid central dominance.',
    difficulty: 'level_3',
    category: 'Openings',
    points: 120
  },
  {
    id: 'op_12',
    question: 'What hypermodern opening starts with 1.g3 and prepares to fianchetto White\'s king bishop?',
    options: ['Lasker Opening', 'Benko Opening (King\'s Fianchetto)', 'Polish Opening', 'Mieses Opening'],
    correctAnswerIndex: 1,
    explanation: '1.g3 creates a flexible system where white waits to see opponent commitments before deciding on d4 or e4 thrusts.',
    difficulty: 'level_5',
    category: 'Openings',
    points: 500
  },
  {
    id: 'op_13',
    question: 'Which hypermobile chess system starts with 1.e4 g6, similar to the King\'s Indian?',
    options: ['Modern Defense', 'Scandinavian Defense', 'Lasker Defense', 'Alekhine Defense'],
    correctAnswerIndex: 0,
    explanation: 'The Modern Defense is highly dynamic, often transposing into the Pirc or King\'s Indian with extreme flexibility.',
    difficulty: 'level_2',
    category: 'Openings',
    points: 60
  },
  {
    id: 'op_14',
    question: 'What opening is defined by the pawn move 1.b4, named after the prominent Polish grandmaster?',
    options: ['Sokolsky (Polish or Orangutan) Opening', 'Reti Opening', 'Nimzowitsch Defense', 'English Opening'],
    correctAnswerIndex: 0,
    explanation: '1.b4 is also nicknamed "The Orangutan" (coined by Tartakower after visiting a zoo). It prepares a quick Bb2.',
    difficulty: 'level_5',
    category: 'Openings',
    points: 500
  },
  {
    id: 'op_15',
    question: 'What opening sequence is defined by 1.d4 Nf6 2.c4 e6 3.Nf3 b6?',
    options: ['Queen\'s Indian Defense', 'King\'s Indian Defense', 'Grünfeld Defense', 'Nimzo-Indian Defense'],
    correctAnswerIndex: 0,
    explanation: 'The Queen\'s Indian is a solid hypermodern response to 1.d4, aiming to control e4 using the b7-bishop.',
    difficulty: 'level_4',
    category: 'Openings',
    points: 250
  },

  // --- CATEGORY: Famous Games (15 Questions) ---
  {
    id: 'fg_1',
    question: 'What immortal name is given to the spectacular 1956 game between 13-year-old Bobby Fischer and Donald Byrne?',
    options: ['The Evergreen Game', 'The Game of the Century', 'The Opera Game', 'The Immortal Game'],
    correctAnswerIndex: 1,
    explanation: 'Playing Black, teenager Bobby Fischer sacrificed his queen to unleash a devastating mating net on Byrne\'s exposed king.',
    difficulty: 'level_3',
    category: 'Famous Games',
    points: 120
  },
  {
    id: 'fg_2',
    question: 'Which 1851 game between Adolf Anderssen and Lionel Kieseritzky is famous for sacrificing a queen, two rooks, and a bishop?',
    options: ['The Immortal Game', 'The Evergreen Game', 'The Polish Masterclass', 'The Gold Coins Game'],
    correctAnswerIndex: 0,
    explanation: 'Staged in London as an informal match, "The Immortal Game" remains an artistic high-water mark of romantic sacrificial chess.',
    difficulty: 'level_2',
    category: 'Famous Games',
    points: 60
  },
  {
    id: 'fg_3',
    question: 'Paul Morphy played his famous "Opera Game" in 1858 at an opera house in which historic city?',
    options: ['New Orleans', 'London', 'Paris', 'Vienna'],
    correctAnswerIndex: 2,
    explanation: 'Morphy played this quick masterpiece in Paris against the Duke of Brunswick and Count Isouard during a performance of Norma.',
    difficulty: 'level_1',
    category: 'Famous Games',
    points: 30
  },
  {
    id: 'fg_4',
    question: 'In 1912, Frank Marshall played of the most famous moves in history against Levitsky, prompting spectators to rain what onto the board?',
    options: ['Gold Coins', 'Cigars', 'Silver dollars', 'Apples'],
    correctAnswerIndex: 0,
    explanation: 'Spectators were so dazzled by Marshall\'s stunning queen sacrifice Qg3 that they literally showered the chessboard with gold coins.',
    difficulty: 'level_4',
    category: 'Famous Games',
    points: 250
  },
  {
    id: 'fg_5',
    question: 'The "Evergreen Game" of 1852 featured which romantic master defeating Jean Dufresne with a spectacular combination?',
    options: ['Adolf Anderssen', 'Paul Morphy', 'Wilhelm Steinitz', 'Howard Staunton'],
    correctAnswerIndex: 0,
    explanation: 'Defeating Dufresne with a cascade of sacrifices, Adolf Anderssen secured yet another historically immortal masterpiece.',
    difficulty: 'level_5',
    category: 'Famous Games',
    points: 500
  },
  {
    id: 'fg_6',
    question: 'What was the historic result of Game 1 in the 1996 match between Garry Kasparov and IBM\'s Deep Blue?',
    options: ['Deep Blue won the game', 'Kasparov won easily', 'A quick positional draw', 'Kasparov forfeited due to chess clock bug'],
    correctAnswerIndex: 0,
    explanation: 'This was the first time a computer defeated a reigning classical world champion under regular tournament controls.',
    difficulty: 'level_2',
    category: 'Famous Games',
    points: 60
  },
  {
    id: 'fg_7',
    question: 'The famous "Lake Hopatcong 1926" exhibition is remembered as a positional masterpiece by which undefeated world champion?',
    options: ['Jose Raul Capablanca', 'Emanuel Lasker', 'Alexander Alekhine', 'Max Euwe'],
    correctAnswerIndex: 0,
    explanation: 'Capablanca displayed pristine endgame technique at Lake Hopatcong, cementing his reputation as a machine-like endgame wizard.',
    difficulty: 'level_5',
    category: 'Famous Games',
    points: 500
  },
  {
    id: 'fg_8',
    question: 'The oldest recorded complete game of chess in history is contained in a 1475 poem written by authors in which nation?',
    options: ['Italy', 'Spain', 'Persia', 'Egypt'],
    correctAnswerIndex: 1,
    explanation: 'The poem "Scachs d\'amor" from Valencia, Spain, documents a game played with the modern rules of chess.',
    difficulty: 'level_5',
    category: 'Famous Games',
    points: 500
  },
  {
    id: 'fg_9',
    question: 'What was the result of the highly anticipated "Peace Match" of 1918 played between Emanuel Lasker and Akiba Rubinstein?',
    options: ['Emanuel Lasker won', 'Akiba Rubinstein won', 'Drawn', 'Never took place due to illness'],
    correctAnswerIndex: 2,
    explanation: 'The game was a highly polished draw, illustrating theoretical perfection between two historic positional titans.',
    difficulty: 'level_4',
    category: 'Famous Games',
    points: 250
  },
  {
    id: 'fg_10',
    question: 'What 1970 duel became famous for Bent Larsen of Denmark defeating world champion Spassky in how many moves?',
    options: ['Only 17 moves', '23 moves', '41 moves', '96 moves'],
    correctAnswerIndex: 0,
    explanation: 'Spassky completely demolished Larsen\'s experimental flank opening in just 17 moves during the USSR vs World match.',
    difficulty: 'level_5',
    category: 'Famous Games',
    points: 500
  },
  {
    id: 'fg_11',
    question: 'Who was Anatoly Karpov\'s defector opponent in the intense, politically charged 1978 World Championship match in Baguio City?',
    options: ['Viktor Korchnoi', 'Boris Spassky', 'Bobby Fischer', 'Mikhail Tal'],
    correctAnswerIndex: 0,
    explanation: 'Korchnoi defected from the USSR in 1976. The 1978 match was plagued by accusations of yogurt signals, hypnosis, and espionage.',
    difficulty: 'level_3',
    category: 'Famous Games',
    points: 120
  },
  {
    id: 'fg_12',
    question: 'In which year did IBM\'s computer "Deep Blue" defeat Garry Kasparov in a match, signaling a victory for AI?',
    options: ['1993', '1995', '1997', '2001'],
    correctAnswerIndex: 2,
    explanation: 'Deep Blue defeated Kasparov in their 1997 rematch by 3.5 - 2.5, sending shockwaves through the global chess fraternity.',
    difficulty: 'level_1',
    category: 'Famous Games',
    points: 30
  },
  {
    id: 'fg_13',
    question: 'Against whom did Bobby Fischer play his iconic "Game 6" of the 1972 match, which was so perfect Spassky joined the standing ovation?',
    options: ['Boris Spassky', 'Eufim Geller', 'Tigran Petrosian', 'Mark Taimanov'],
    correctAnswerIndex: 0,
    explanation: 'Fischer opened with 1.c4, abandoning his lifetime 1.e4 opening system to produce a clean positional gem.',
    difficulty: 'level_2',
    category: 'Famous Games',
    points: 60
  },
  {
    id: 'fg_14',
    question: 'In 2012, Levon Aronian won a legendary tactical masterpiece utilizing multiple heavy rook sacrifices at which elite location?',
    options: ['Wijk aan Zee', 'Reykjavik', 'St. Louis', 'London'],
    correctAnswerIndex: 0,
    explanation: 'Aronian defeated Sergei Karjakin in a stunning attacking match that earned unanimous praises in Tata Steel Chess at Wijk aan Zee.',
    difficulty: 'level_5',
    category: 'Famous Games',
    points: 500
  },
  {
    id: 'fg_15',
    question: 'In 1960, which attacking genius unleashed the historic "Game of 1000 sacrifice combinations" in Sweden?',
    options: ['Mikhail Tal', 'Bobby Fischer', 'Garry Kasparov', 'David Bronstein'],
    correctAnswerIndex: 0,
    explanation: 'Mikhail Tal routinely baffled Swedish masters with intuitive sacrifices that computers took years to evaluate fully.',
    difficulty: 'level_3',
    category: 'Famous Games',
    points: 120
  },

  // --- CATEGORY: Modern Chess (15 Questions) ---
  {
    id: 'mc_1',
    question: 'Who is the youngest player in modern chess history to cross the elite 2800 rating threshold?',
    options: ['Magnus Carlsen', 'Alireza Firouzja', 'Gukesh D', 'Garry Kasparov'],
    correctAnswerIndex: 1,
    explanation: 'Iranian-born French Grandmaster Alireza Firouzja crossed 2800 ELO in November 2021 at the age of 18 years and 5 months.',
    difficulty: 'level_4',
    category: 'Modern Chess',
    points: 250
  },
  {
    id: 'mc_2',
    question: 'Who currently holds the official world record as the youngest Grandmaster in chess history?',
    options: ['Sergey Karjakin', 'Abhimanyu Mishra', 'Gukesh D', 'Praggnanandhaa R'],
    correctAnswerIndex: 1,
    explanation: 'Abhimanyu Mishra achieved the title of Grandmaster at age 12 years, 4 months, and 25 days in June 2021.',
    difficulty: 'level_5',
    category: 'Modern Chess',
    points: 500
  },
  {
    id: 'mc_3',
    question: 'What is the highest-ever classical Elo rating achieved by Magnus Carlsen in history?',
    options: ['2851', '2872', '2882', '2900'],
    correctAnswerIndex: 2,
    explanation: 'Magnus Carlsen achieved a peak Elo rating of 2882 in May 2014 and repeated it in August 2019.',
    difficulty: 'level_3',
    category: 'Modern Chess',
    points: 120
  },
  {
    id: 'mc_4',
    question: 'Who became the youngest challenger in chess history by winning the 2024 FIDE Candidates Tournament in Toronto?',
    options: ['Gukesh D', 'Praggnanandhaa R', 'Ian Nepomniachtchi', 'Fabiano Caruana'],
    correctAnswerIndex: 0,
    explanation: 'Seventeen-year-old Dommaraju Gukesh of India scored 9/14 to win the Candidates in March 2024.',
    difficulty: 'level_1',
    category: 'Modern Chess',
    points: 30
  },
  {
    id: 'mc_5',
    question: 'Which country won both the Open and Women\'s Gold medals at the 45th Chess Olympiad in Budapest, 2024?',
    options: ['United States', 'India', 'China', 'Uzbekistan'],
    correctAnswerIndex: 1,
    explanation: 'India made history by winning gold in both the Open team championship and the Women\'s championship sections.',
    difficulty: 'level_1',
    category: 'Modern Chess',
    points: 30
  },
  {
    id: 'mc_6',
    question: 'Which of the following elite grandmasters is widely known as a champion streamer and the speed chess titan representing USA?',
    options: ['Hikaru Nakamura', 'Levon Aronian', 'Wesley So', 'Hans Niemann'],
    correctAnswerIndex: 0,
    explanation: 'Hikaru Nakamura has popularized online blitz chess through top-tier stream analysis and YouTube content.',
    difficulty: 'level_1',
    category: 'Modern Chess',
    points: 30
  },
  {
    id: 'mc_7',
    question: 'Which company acquired Chess24 and Play Magnus Group to consolidate modern chess platforms?',
    options: ['FIDE', 'Chess.com', 'Lichess', 'Microsoft'],
    correctAnswerIndex: 1,
    explanation: 'Chess.com acquired Play Magnus Group in 100% stock deal in 2022 to unify chess broadcasting and chess education.',
    difficulty: 'level_1',
    category: 'Modern Chess',
    points: 30
  },
  {
    id: 'mc_8',
    question: 'What open-source neural network chess engine was inspired by DeepMind\'s AlphaZero?',
    options: ['Stockfish', 'Leela Chess Zero (Lc0)', 'Komodo Dragon', 'Fritz'],
    correctAnswerIndex: 1,
    explanation: 'Leela Chess Zero (Lc0) learns chess from scratch via reinforcement learning, producing highly artistic positional ideas.',
    difficulty: 'level_4',
    category: 'Modern Chess',
    points: 250
  },
  {
    id: 'mc_9',
    question: 'Which Dutch coastal town is home to the annual Tata Steel Chess Super-Tournament?',
    options: ['Wijk aan Zee', 'Rotterdam', 'The Hague', 'Utrecht'],
    correctAnswerIndex: 0,
    explanation: 'Often referred to as the "Wimbledon of Chess," Tata Steel Chess is played in the winter of Wijk aan Zee.',
    difficulty: 'level_3',
    category: 'Modern Chess',
    points: 120
  },
  {
    id: 'mc_10',
    question: 'Who won the prestigious FIDE Grand Swiss tournament in late 2023, sealing a Candidates spot alongside Arjun Erigaisi?',
    options: ['Vidit Gujrathi', 'Praggnanandhaa R', 'Fabiano Caruana', 'Hikaru Nakamura'],
    correctAnswerIndex: 0,
    explanation: 'Vidit Gujrathi played an exceptional tournament in Isle of Man to win the FIDE Grand Swiss under high pressure.',
    difficulty: 'level_3',
    category: 'Modern Chess',
    points: 120
  },
  {
    id: 'mc_11',
    question: 'What is the name of the annual speed chess duel knockout Championship established by Chess.com?',
    options: ['Speed Chess Championship (SCC)', 'Bullet Brawl', 'FIDE Blitz Cup', 'Pro Chess League'],
    correctAnswerIndex: 0,
    explanation: 'The Speed Chess Championship is the peak annual blitz and bullet knockout arena where top speed players battle.',
    difficulty: 'level_2',
    category: 'Modern Chess',
    points: 60
  },
  {
    id: 'mc_12',
    question: 'In modern chess tournaments, what is the color tiebreak "Armageddon" rule?',
    options: ['Decided by simple dice roll', 'Black has less time but wins the match if the game is drawn', 'White has less time but wins on draws', 'Replayed until someone wins'],
    correctAnswerIndex: 1,
    explanation: 'In Armageddon, White typically gets 5 minutes to Black\'s 4 but is forced to win, whereas a Draw awards the match to Black.',
    difficulty: 'level_2',
    category: 'Modern Chess',
    points: 60
  },
  {
    id: 'mc_13',
    question: 'Which Polish grandmaster won the 2021 FIDE World Cup, earning world acclaim?',
    options: ['Jan-Krzysztof Duda', 'Radoslaw Wojtaszek', 'Mateusz Bartel', 'Bartosz Socko'],
    correctAnswerIndex: 0,
    explanation: 'Duda defeated Sergey Karjakin in the finals to lift the prestigious FIDE World Cup in Sochi.',
    difficulty: 'level_4',
    category: 'Modern Chess',
    points: 250
  },
  {
    id: 'mc_14',
    question: 'Who won the FIDE Candidates tournament in both 2018 and 2020/2021 to challenge Carlsen twice?',
    options: ['Ian Nepomniachtchi', 'Fabiano Caruana', 'Ding Liren', 'Teimour Radjabov'],
    correctAnswerIndex: 0,
    explanation: 'Ian Nepomniachtchi achieved consecutive dominant victories in the Candidates tournaments, showing extreme consistency.',
    difficulty: 'level_5',
    category: 'Modern Chess',
    points: 500
  },
  {
    id: 'mc_15',
    question: 'What is the standard increments time system introduced in modern chess called?',
    options: ['Fischer Delay / Increment', 'Staunton Addition', 'Lasker Bonus', 'Olympiad cushion'],
    correctAnswerIndex: 0,
    explanation: 'Invented by Bobby Fischer, the addition of small set seconds (e.g. 30 seconds) per move keeps games from dying on pure clock scrambles.',
    difficulty: 'level_2',
    category: 'Modern Chess',
    points: 60
  },

  // --- CATEGORY: Indian Chess (15 Questions) ---
  {
    id: 'ic_1',
    question: 'In which historic year did Viswanathan Anand officially become India\'s first Grandmaster?',
    options: ['1982', '1985', '1988', '1991'],
    correctAnswerIndex: 2,
    explanation: 'Viswanathan Anand secured his third GM norm in Belgrade 1988 to become India\'s pioneer Chess Grandmaster at age 18.',
    difficulty: 'level_2',
    category: 'Indian Chess',
    points: 60
  },
  {
    id: 'ic_2',
    question: 'What iconic nickname was Anand given due to his lightning fast speed and sharp tactics from Chennai?',
    options: ['The Tiger of Madras', 'The Chess King', 'The Lightning Player', 'The Indian Giant'],
    correctAnswerIndex: 0,
    explanation: 'Viswanathan Anand is famously known as the "Tiger of Madras", honoring his hometown (Chennai, formerly Madras).',
    difficulty: 'level_2',
    category: 'Indian Chess',
    points: 60
  },
  {
    id: 'ic_3',
    question: 'Who was the first Indian female player to earn the full Grandmaster title from FIDE?',
    options: ['Koneru Humpy', 'Dronavalli Harika', 'Tania Sachdev', 'R Vaishali'],
    correctAnswerIndex: 0,
    explanation: 'Koneru Humpy became India\'s first woman Grandmaster, achieving the title in 2002 at a record-breaking age of 15.',
    difficulty: 'level_1',
    category: 'Indian Chess',
    points: 30
  },
  {
    id: 'ic_4',
    question: 'At age 17, who became the youngest Indian challenger to qualify for a World Classical Chess Championship match?',
    options: ['Gukesh D', 'Praggnanandhaa R', 'Arjun Erigaisi', 'Nihal Sarin'],
    correctAnswerIndex: 0,
    explanation: 'Dommaraju Gukesh qualified to face Ding Liren for the world title after winning the Toronto Candidates in 2024.',
    difficulty: 'level_1',
    category: 'Indian Chess',
    points: 30
  },
  {
    id: 'ic_5',
    question: 'Which famous Indian sibling duo made history by both holding the prestigious Grandmaster titles?',
    options: ['Praggnanandhaa & Vaishali R', 'Nihal Sarin & Divya Deshmukh', 'Vidit & Soumya', 'Aryan & Vantika'],
    correctAnswerIndex: 0,
    explanation: 'Praggnanandhaa R and his older sister Vaishali R are the first brother-sister duo in history to both achieve the elite GM title.',
    difficulty: 'level_1',
    category: 'Indian Chess',
    points: 30
  },
  {
    id: 'ic_6',
    question: 'Which Indian city successfully hosted the massive 44th FIDE Chess Olympiad in mamallapuram in 2022?',
    options: ['Chennai', 'New Delhi', 'Mumbai', 'Kolkata'],
    correctAnswerIndex: 0,
    explanation: 'Chennai stepped up to host the 2022 Olympiad after the event was moved from Russia, delivering a world-class cultural festival.',
    difficulty: 'level_1',
    category: 'Indian Chess',
    points: 30
  },
  {
    id: 'ic_7',
    question: 'Viswanathan Anand earned India’s first World Junior Chess Championship in which year?',
    options: ['1983', '1987', '1990', '1995'],
    correctAnswerIndex: 1,
    explanation: 'Anand won the World Junior Chess Championship in Baguio City, Philippines, in 1987.',
    difficulty: 'level_3',
    category: 'Indian Chess',
    points: 120
  },
  {
    id: 'ic_8',
    question: 'Which female Indian Grandmaster won the FIDE Grand Swiss Women\'s Championship in Isle of Man in 2023?',
    options: ['Vaishali R', 'Koneru Humpy', 'Dronavalli Harika', 'Divya Deshmukh'],
    correctAnswerIndex: 0,
    explanation: 'Vaishali R won the Grand Swiss Women\'s section dynamically, securing both a Candidates spot and her final GM norm.',
    difficulty: 'level_3',
    category: 'Indian Chess',
    points: 120
  },
  {
    id: 'ic_9',
    question: 'Who was India’s second Grandmaster in history, achieving the feat in 1991, following Anand?',
    options: ['Dibyendu Barua', 'Praveen Thipsay', 'Abhijit Kunte', 'Pentala Harikrishna'],
    correctAnswerIndex: 0,
    explanation: 'Dibyendu Barua from Kolkata became India\'s second GM in 1991, confirming the country\'s steady chess rise.',
    difficulty: 'level_5',
    category: 'Indian Chess',
    points: 500
  },
  {
    id: 'ic_10',
    question: 'Which Indian player reached a peak world ranking of No. 10 and Elo rating of 2769 in the late 2010s?',
    options: ['Pentala Harikrishna', 'Vidit Gujrathi', 'Sasikiran Krishnan', 'Surya Shekhar Ganguly'],
    correctAnswerIndex: 0,
    explanation: 'Hailing from Guntur, Pentala Harikrishna has been a pillar of Indian chess, maintaining a 2700+ ELO for over a decade.',
    difficulty: 'level_4',
    category: 'Indian Chess',
    points: 250
  },
  {
    id: 'ic_11',
    question: 'What exceptionally creative Grandmaster from Warangal passed the elite 2800 ELO score in late 2024?',
    options: ['Arjun Erigaisi', 'Gukesh D', 'Praggnanandhaa R', 'SL Narayanan'],
    correctAnswerIndex: 0,
    explanation: 'Arjun Erigaisi reached the historic 2802 rating landmark in 2024 through consistent open tour triumphs.',
    difficulty: 'level_3',
    category: 'Indian Chess',
    points: 120
  },
  {
    id: 'ic_12',
    question: 'Which Indian GM won the Biel Chess Festival Grandmaster Tournament in Switzerland in 2019?',
    options: ['Vidit Gujrathi', 'Arjun Erigaisi', 'Adhiban Baskaran', 'Chithambaram Aravindh'],
    correctAnswerIndex: 0,
    explanation: 'Vidit Gujrathi secured top spot, defeating several world-class players in the rapid and classical formats at Biel in 2019.',
    difficulty: 'level_4',
    category: 'Indian Chess',
    points: 250
  },
  {
    id: 'ic_13',
    question: 'At what astonishing age did Praggnanandhaa R become the youngest International Master (IM) in history in 2016?',
    options: ['10 Years and 10 months', '11 Years and 4 months', '12 Years and 2 months', '13 Years flat'],
    correctAnswerIndex: 0,
    explanation: 'Praggnanandhaa achieved his IM title at 10 years, 10 months, and 19 days, signaling his absolute genius.',
    difficulty: 'level_5',
    category: 'Indian Chess',
    points: 500
  },
  {
    id: 'ic_14',
    question: 'What is the academy called pioneered by Viswanathan Anand and Westbridge Capital in 2020?',
    options: ['Westbridge Anand Chess Academy (WACA)', 'India Chess Gurukul', 'Anand chess masters school', 'Indian Tigers Academy'],
    correctAnswerIndex: 0,
    explanation: 'WACA (Westbridge Anand Chess Academy) mentors top young Indian prodigies including Gukesh, Praggnanandhaa, Vaishali, and Leon Mendonca.',
    difficulty: 'level_2',
    category: 'Indian Chess',
    points: 60
  },
  {
    id: 'ic_15',
    question: 'In which year was the All India Chess Federation (AICF) officially founded?',
    options: ['1947', '1951', '1962', '1975'],
    correctAnswerIndex: 1,
    explanation: 'The AICF was established in 1951 in YMCA Madras to govern state associations and build national chess development.',
    difficulty: 'level_5',
    category: 'Indian Chess',
    points: 500
  },

  // --- CATEGORY: Chess Culture (15 Questions) ---
  {
    id: 'cc_1',
    question: 'Which award-winning 2020 Netflix mini-series sparked a massive global chess boom?',
    options: ['Pawns of the Palace', 'The Queen\'s Gambit', 'Double Check', 'The King\'s Gambit'],
    correctAnswerIndex: 1,
    explanation: 'The Queen\'s Gambit, starring Anya Taylor-Joy as Beth Harmon, became a massive global phenomenon, introducing millions to chess culture.',
    difficulty: 'level_1',
    category: 'Chess Culture',
    points: 30
  },
  {
    id: 'cc_2',
    question: 'Which is the only chess piece allowed to jump or bypass over other pieces currently occupying squares?',
    options: ['The Bishop', 'The Rook', 'The Knight', 'The Queen'],
    correctAnswerIndex: 2,
    explanation: 'The Knight moves in an "L" shape and can leap over both friendly and enemy pieces easily.',
    difficulty: 'level_1',
    category: 'Chess Culture',
    points: 30
  },
  {
    id: 'cc_3',
    question: 'What was the chess bishop historically referred to in Arabic and Spanish, meaning "the elephant"?',
    options: ['The Vizier', 'The Alfil', 'The Chariot', 'The General'],
    correctAnswerIndex: 1,
    explanation: 'In early chess ancestors, the bishop was "Alfil" (elephant), which explains why the piece is styled as a miter or elephant horn today.',
    difficulty: 'level_3',
    category: 'Chess Culture',
    points: 120
  },
  {
    id: 'cc_4',
    question: 'What is the precise term for chess problem compositions where both sides cooperate with each other to deliver a checkmate on Black?',
    options: ['Helpmate', 'Selfmate', 'Co-operative puzzle', 'Retrograde analysis'],
    correctAnswerIndex: 0,
    explanation: 'A helpmate is a puzzle where Black moves first and assists White in delivering mate in a specified number of moves.',
    difficulty: 'level_5',
    category: 'Chess Culture',
    points: 500
  },
  {
    id: 'cc_5',
    question: 'What is the name of the Disney movie chronicling Phiona Mutesi, the Ugandan chess prodigy from Katwe slums?',
    options: ['Slumdog Chess Master', 'Queen of Katwe', 'Slum Queen', 'The Katwe Shield'],
    correctAnswerIndex: 1,
    explanation: 'Queen of Katwe stars Madina Nalwanga and Lupita Nyong\'o, chronicling Phiona\'s journey to becoming a Woman Candidate Master.',
    difficulty: 'level_2',
    category: 'Chess Culture',
    points: 60
  },
  {
    id: 'cc_6',
    question: 'Which German word is used in chess to describe a situation where a player is forced to make a move, but any move worsens their position?',
    options: ['Zugzwang', 'Zwischenzug', 'Fianchetto', 'Zeitnot'],
    correctAnswerIndex: 0,
    explanation: 'Zugzwang translates to "compulsion to move." In this situation, having any turn becomes a severe disadvantage.',
    difficulty: 'level_2',
    category: 'Chess Culture',
    points: 60
  },
  {
    id: 'cc_7',
    question: 'The famous musical titled "Chess" (1986), written by ABBA composers, features which classic chart-topping hit?',
    options: ['One Night in Bangkok', 'Dancing Queen', 'Icelandic Symphony', 'Match of the century'],
    correctAnswerIndex: 0,
    explanation: '"One Night in Bangkok" became an international pop success, detailing the glamorous and tense world of chess tournaments.',
    difficulty: 'level_3',
    category: 'Chess Culture',
    points: 120
  },
  {
    id: 'cc_8',
    question: 'In French chess culture, the tactical rule "En Passant" literally translates to what in English?',
    options: ['In passing', 'By force', 'The modern way', 'Illegal move'],
    correctAnswerIndex: 0,
    explanation: '"En Passant" means "In passing." It is a special pawn capture rule introduced in 15th-century chess laws.',
    difficulty: 'level_2',
    category: 'Chess Culture',
    points: 60
  },
  {
    id: 'cc_9',
    question: 'What title is given to chess compositions where a player intentionally gives up material or position to gain a checkmate?',
    options: ['A Gambit', 'A Sacrifice', 'A Blunder', 'A Prophylaxis'],
    correctAnswerIndex: 1,
    explanation: 'Chess sacrifices are celebrated for their pure beauty and mathematical precision, giving up a valuable piece in return for mate or positional advantages.',
    difficulty: 'level_1',
    category: 'Chess Culture',
    points: 30
  },
  {
    id: 'cc_10',
    question: 'Which legendary 19th-century World Champion published the classic tactical textbook titled "Lasker\'s Manual of Chess"?',
    options: ['Emanuel Lasker', 'Alexander Alekhine', 'Wilhelm Steinitz', 'Max Euwe'],
    correctAnswerIndex: 0,
    explanation: 'Emanuel Lasker, who was also a brilliant mathematician, wrote this treatise containing profound philosophical ideas on chess struggle.',
    difficulty: 'level_4',
    category: 'Chess Culture',
    points: 250
  },
  {
    id: 'cc_11',
    question: 'Which fictional board game from Star Wars (specifically played by R2-D2 and Chewbacca) is modelled on chess-like grid rules?',
    options: ['Dejarik', 'Sabacc', 'Pazaak', 'Coruscant Duel'],
    correctAnswerIndex: 0,
    explanation: 'Dejarik is a holo-chess game played on a circular table where holographic beasts execute moves and battle.',
    difficulty: 'level_4',
    category: 'Chess Culture',
    points: 250
  },
  {
    id: 'cc_12',
    question: 'Which of the following is an expanded Chess variant designed on a 10x8 board containing two extra fairy pieces: the Chancellor and Archbishop?',
    options: ['Capablanca Chess', 'Fischer Random', 'Crazyhouse', 'Alice Chess'],
    correctAnswerIndex: 0,
    explanation: 'Jose Raul Capablanca proposed this grid variant in 1920 to add complexity and avoid the risk of draw deaths in classical chess lines.',
    difficulty: 'level_5',
    category: 'Chess Culture',
    points: 500
  },
  {
    id: 'cc_13',
    question: 'What is the highest title bestowed by FIDE upon designers of beautiful chess problems and puzzle compositions?',
    options: ['Grandmaster of Chess Composition', 'International Master of Puzzles', 'Sovereign Chess Designer', 'Master of Chess Art'],
    correctAnswerIndex: 0,
    explanation: 'The International Grandmaster of Chess Composition is awarded to creators who publish outstanding artistic chess problems.',
    difficulty: 'level_5',
    category: 'Chess Culture',
    points: 500
  },
  {
    id: 'cc_14',
    question: 'The iconic Indian short story and Satyajit Ray film "Shatranj Ke Khilari" (The Chess Players) was written by which legend?',
    options: ['Munshi Premchand', 'Rabindranath Tagore', 'Satyajit Ray himself', 'Mulraj Anand'],
    correctAnswerIndex: 0,
    explanation: 'Munshi Premchand wrote this famous Urdu story, satirizing decadent rulers obsessed with chess while colonial British forces took over Oudh.',
    difficulty: 'level_5',
    category: 'Chess Culture',
    points: 500
  },
  {
    id: 'cc_15',
    question: 'The Persian phrase "Shah mat", from which "Checkmate" originates, literally translates to what in English?',
    options: ['The King is left helpless', 'The battle is won', 'The game restarts', 'Queen takes power'],
    correctAnswerIndex: 0,
    explanation: '"Shah mat" translates to "The King is left helpless" or "The King is dead" from historical Persian rules.',
    difficulty: 'level_1',
    category: 'Chess Culture',
    points: 30
  }
];
