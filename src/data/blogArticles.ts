// Full blog articles. The /blog list and /blog/:slug pages both read from here.
export type Block =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'tip'; text: string };

export interface BlogArticle {
  slug: string;
  title: string;
  excerpt: string;
  description: string;
  author: string;
  date: string; // display date
  isoDate: string; // for structured data
  category: string;
  image: string;
  readMinutes: number;
  body: Block[];
}

const TEAM = 'ChessMed Coaching Team';

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: 'best-age-to-start-chess',
    title: 'What Is the Best Age for a Child to Start Chess?',
    excerpt: 'Most children are ready to learn chess between 4 and 7. Here are the signs your child is ready, how long lessons should be, and how to make the first months fun.',
    description: 'The best age for kids to start chess, signs of readiness, ideal lesson length for 4 to 10 year olds, and simple ways parents can help a child enjoy learning chess.',
    author: TEAM,
    date: 'November 27, 2026',
    isoDate: '2026-11-27',
    category: 'Parenting',
    image: 'https://images.unsplash.com/photo-1586165368502-1bad197a6461?auto=format&fit=crop&q=80&w=1200',
    readMinutes: 6,
    body: [
      { type: 'p', text: "Parents often ask us the same question: is my child too young for chess? The honest answer is that there is no single perfect age. Most children can start learning the moves somewhere between 4 and 7 years old, and many strong players began in that window. What matters more than the number is whether your child is ready, and whether the first lessons are short, playful and encouraging." },
      { type: 'h2', text: 'Signs your child is ready' },
      { type: 'ul', items: [
        'They can sit and focus on one activity for 10 to 15 minutes.',
        'They enjoy puzzles, building blocks or simple board games.',
        'They can follow a rule like "the bishop only moves diagonally" and remember it the next day.',
        'They can handle losing a game without giving up completely (with a little help).',
        'They are curious: they ask about the pieces or want to play with an older sibling or parent.'
      ] },
      { type: 'p', text: "If your child shows three or four of these, they are probably ready to start. If not, wait a few months and try again. Pushing too early is the most common reason children decide they do not like chess." },
      { type: 'h2', text: 'Ages 4 to 5: learn through stories and mini-games' },
      { type: 'p', text: "At this age, a full game of chess is too long and too complicated. Instead, teach one piece at a time with small games: a pawn race, \"capture all the pawns with your rook\", or a knight hopping to collect stars. Give the pieces personalities and stories. Ten to fifteen minutes is plenty, and it is fine to stop while they are still enjoying it." },
      { type: 'h2', text: 'Ages 6 to 8: the sweet spot for structured lessons' },
      { type: 'p', text: "Most children in this age group can learn all the rules, play full games, and start learning basic tactics like forks and pins. Short, regular lessons work best. At ChessMed we use 25-minute 1-on-1 sessions for younger students because attention stays high and every minute is used well. Two or three short sessions a week usually beat one long one." },
      { type: 'h2', text: 'Ages 9 and up: never too late' },
      { type: 'p', text: "Children who start at 9, 10 or even later often progress very quickly, because they can concentrate for longer and understand plans and ideas, not just rules. Many students in this group are ready for 50-minute sessions, regular tactics practice and their first tournaments within a year." },
      { type: 'h2', text: 'How parents can help' },
      { type: 'ul', items: [
        'Play together, and let them win sometimes, especially at the beginning.',
        'Praise good thinking ("great idea to protect your queen!"), not only results.',
        'Keep practice short and regular: 10 to 15 minutes of puzzles a day is better than two hours once a week.',
        'Use apps and puzzles as practice, but keep some games on a real board too.',
        'Do not compare them with other children. Every child learns at a different pace.'
      ] },
      { type: 'h2', text: 'What a good first month looks like' },
      { type: 'p', text: "By the end of the first month, most young beginners can name and move every piece, understand check and checkmate, and finish a full game with a little help. That is a great start. Tactics, openings and tournaments come later, once the basics feel easy and the child is having fun." },
      { type: 'tip', text: 'Not sure if your child is ready? Book a free demo class. Our coaches will play a few games, check what your child already knows and suggest the right starting point, with no pressure to sign up.' }
    ]
  },
  {
    slug: 'how-to-get-fide-rating-india',
    title: 'How to Get Your First FIDE Rating in India: A Step-by-Step Guide',
    excerpt: 'Register with AICF, get a FIDE ID, play rated tournaments and score against rated players. Here is exactly how a first FIDE rating works under the current rules.',
    description: 'How to get a FIDE rating in India: AICF registration, FIDE ID, choosing rated tournaments, the 5-game rule, the 1400 rating floor and tips for your first rated event.',
    author: TEAM,
    date: 'November 27, 2026',
    isoDate: '2026-11-27',
    category: 'Tournaments',
    image: 'https://images.unsplash.com/photo-1611195974226-a6a9be9dd763?auto=format&fit=crop&q=80&w=1200',
    readMinutes: 7,
    body: [
      { type: 'p', text: "A FIDE rating is the official international chess rating. It tells you (and every tournament organiser in the world) how strong you are, and it is the first big goal for many young players. Getting one in India is simpler than most parents think. Here is the process step by step, based on the FIDE Rating Regulations in force since 1 March 2024." },
      { type: 'h2', text: 'Step 1: Register with the All India Chess Federation (AICF)' },
      { type: 'p', text: "To play rated events in India you need an AICF player registration. Registration is done online through the AICF player registration system (prs.aicf.in), and one registration now covers the whole country. You will need basic details and a photo ID, and there is a small registration fee shared between AICF and your state association. Check the AICF website for the current fee and documents before you apply." },
      { type: 'h2', text: 'Step 2: Get your FIDE ID' },
      { type: 'p', text: "Your FIDE ID is your permanent number in the FIDE rating system. In India, new players usually get one through AICF and the organiser of their first FIDE-rated tournament. Ask the organiser when you register for the event; they will tell you what is needed." },
      { type: 'h2', text: 'Step 3: Choose FIDE-rated tournaments' },
      { type: 'p', text: "Not every tournament is rated. Look for events marked \"FIDE Rated\" on the AICF calendar or your state association website. For a first rated event, choose one with plenty of rated players in the field, because only games against rated opponents count towards your first rating." },
      { type: 'h2', text: 'How your first rating is calculated' },
      { type: 'ul', items: [
        'You need at least 5 games against FIDE-rated opponents. They can come from more than one tournament, as long as they fall within a period of up to 26 months.',
        'Your initial rating is based on your performance against those rated opponents. FIDE also adds two imaginary opponents rated 1800, counted as draws, which smooths out the result.',
        'The minimum published rating (the "rating floor") is 1400, and the maximum initial rating is 2200.',
        'If you score zero in your very first rated event, that event is ignored, so a tough start does not count against you.'
      ] },
      { type: 'h2', text: 'Tips for your first rated tournament' },
      { type: 'ul', items: [
        'Play classical games regularly before the event so long time controls feel normal.',
        'Practise writing your moves on a scoresheet. In classical games you must record every move.',
        'Learn the basic rules of touch-move, claiming a draw and using the clock.',
        'Prepare one simple opening as White and one defence each against 1.e4 and 1.d4.',
        'Rest well, eat properly and treat every game as a learning experience. The first rating is a starting point, not a final grade.'
      ] },
      { type: 'h2', text: 'When will the rating appear?' },
      { type: 'p', text: "FIDE publishes rating lists every month. Once you have played at least 5 games against rated opponents and the tournament has been submitted and rated, your rating will appear on your FIDE profile in a following monthly list. You can search for your name on ratings.fide.com." },
      { type: 'tip', text: 'Rules and fees can change, so always confirm the latest details on the AICF and FIDE websites before registering. Our coaches help students prepare for their first rated events, from openings to tournament routines.' }
    ]
  },
  {
    slug: 'online-vs-offline-chess-classes-for-kids',
    title: 'Online vs Offline Chess Classes for Kids: Which Is Better?',
    excerpt: 'Both can work well. We compare online and in-person chess classes on attention, cost, coach quality, convenience and over-the-board practice, so you can choose what suits your child.',
    description: 'Online vs offline chess classes for children compared: learning quality, 1-on-1 attention, cost, travel, coach choice, screen time and how to combine both for the best results.',
    author: TEAM,
    date: 'November 27, 2026',
    isoDate: '2026-11-27',
    category: 'Parenting',
    image: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&q=80&w=1200',
    readMinutes: 6,
    body: [
      { type: 'p', text: "When parents decide their child should learn chess properly, the next question is usually: online or at a local academy? Both can produce strong, happy players. The right choice depends on your child's age, your schedule and what is available near you. Here is a fair comparison." },
      { type: 'h2', text: 'Where online classes shine' },
      { type: 'ul', items: [
        'Choice of coach: you are not limited to whoever teaches nearby. You can choose an experienced, certified coach from anywhere.',
        'Real 1-on-1 attention: online, it is easy to have private lessons where the coach focuses only on your child\'s games and mistakes.',
        'No travel: a 25-minute lesson takes 25 minutes, not an hour with traffic. This makes regular lessons much easier to keep up.',
        'Built-in tools: coaches can share boards, analyse your child\'s own games instantly and set puzzles right after the lesson.',
        'Easy to fit around school: lessons can happen in the evening or on weekends without disrupting the family routine.'
      ] },
      { type: 'h2', text: 'Where offline classes shine' },
      { type: 'ul', items: [
        'Over-the-board feel: children get used to a real board, real pieces and a real clock, which matters for tournaments.',
        'Social learning: playing with other children of the same age can be motivating and fun.',
        'Less screen time: some families prefer to keep chess away from screens completely.',
        'Tournament culture: local clubs often take children to nearby tournaments as a group.'
      ] },
      { type: 'h2', text: 'What matters more than the format' },
      { type: 'p', text: "In our experience, three things decide how much a child improves, whatever the format: a coach who adapts to the child, regular short practice between lessons, and actually playing games and reviewing them. A great online coach beats a poor local class, and the reverse is also true." },
      { type: 'h2', text: 'Screen time: a fair concern' },
      { type: 'p', text: "Chess lessons are active thinking, not passive watching, but screen time still adds up. Keep online lessons short (25 minutes works well for younger children), use a laptop or tablet rather than a small phone, and balance online puzzles with games on a real board at home." },
      { type: 'h2', text: 'The best of both worlds' },
      { type: 'p', text: "Many families combine the two: 1-on-1 online lessons for focused coaching, plus a real board at home and occasional local tournaments for over-the-board experience. This gives the personal attention of private coaching and the practical skills of in-person play." },
      { type: 'tip', text: 'Want to see if online coaching suits your child? Book a free demo class with ChessMed. It is a short, friendly session with a coach, and you can decide afterwards with no commitment.' }
    ]
  },
  {
    slug: 'effective-openings-2026',
    title: 'The 5 Most Effective Chess Openings for Beginners',
    excerpt: 'Five simple, sound openings that teach the right ideas from move one, plus the two beginner traps every new player should know.',
    description: 'The best chess openings for beginners and kids: Italian Game, Scotch, Queen’s Gambit, London System and Caro-Kann, with key ideas and common traps to avoid.',
    author: TEAM,
    date: 'November 22, 2026',
    isoDate: '2026-11-22',
    category: 'Strategy',
    image: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&q=80&w=1200',
    readMinutes: 7,
    body: [
      { type: 'p', text: 'Beginners do not need to memorise long opening lines. What matters is learning three principles and a few reliable setups that follow them: control the centre with pawns and pieces, develop your knights and bishops quickly, and castle early so your king is safe. The five openings below do exactly that, which is why our coaches teach them first.' },
      { type: 'h2', text: '1. The Italian Game (for White)' },
      { type: 'p', text: 'Moves: 1.e4 e5 2.Nf3 Nc6 3.Bc4. White puts a pawn in the centre, develops a knight that attacks e5, and points the bishop at f7, the weakest square near Black’s king. After 3...Bc5, a calm plan is c3, d3, castling and slowly preparing d4. The Italian is ideal for beginners because every move develops a piece with a clear purpose.' },
      { type: 'h2', text: '2. The Scotch Game (for White)' },
      { type: 'p', text: 'Moves: 1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Nxd4. White opens the centre straight away. The positions are open and active, which suits players who like quick development and tactics. The key lesson: after the exchange on d4, keep developing (Nc3, Bc4 or Be2, castle) rather than moving the same piece twice.' },
      { type: 'h2', text: '3. The Queen’s Gambit (for White)' },
      { type: 'p', text: 'Moves: 1.d4 d5 2.c4. White offers the c-pawn to pull Black’s d-pawn away from the centre. It is not a real gambit: if Black takes with 2...dxc4, White usually wins the pawn back with e3 and Bxc4. Beginners learn pawn structure and piece coordination here. A common mistake for Black is trying to hold the extra pawn with ...b5, which often loses material.' },
      { type: 'h2', text: '4. The London System (for White)' },
      { type: 'p', text: 'Moves: 1.d4 d5 2.Bf4 followed by e3, Nf3, c3, Nbd2, Bd3 and castling. The London is a setup rather than a memorised line, so beginners can play it against almost anything. Watch out for one trick: when your dark-squared bishop leaves c1 early, Black’s queen can attack b2 with ...Qb6. Have an answer ready, such as Qb3 or Qc1.' },
      { type: 'h2', text: '5. The Caro-Kann Defence (for Black)' },
      { type: 'p', text: 'Moves: 1.e4 c6 2.d4 d5. Black prepares to challenge White’s centre with a pawn backed up by another pawn. The Caro-Kann gives solid, safe positions where Black’s light-squared bishop usually develops before ...e6. It suits patient players who want a sound answer to 1.e4 without a lot of theory.' },
      { type: 'h2', text: 'Two traps every beginner should know' },
      { type: 'ul', items: [
        'Scholar’s Mate: after 1.e4 e5 2.Qh5 Nc6 3.Bc4, the natural-looking 3...Nf6?? loses to 4.Qxf7 checkmate. Defend f7 with 3...g6 (attacking the queen) or 3...Qe7.',
        'Fried Liver Attack: in the Italian, after 3...Nf6 4.Ng5 d5 5.exd5, recapturing with 5...Nxd5 allows the sacrifice 6.Nxf7. The safer and stronger move for Black is 5...Na5.'
      ] },
      { type: 'tip', text: 'Coach’s tip: pick one opening for White and one defence for Black, and play them for a few months. Review every game afterwards and look at where you left the principles of centre, development and king safety.' }
    ]
  },
  {
    slug: 'chess-cognitive-focus',
    title: 'Does Chess Improve Focus in Children Aged 5–10? What the Research Says',
    excerpt: 'Chess is often sold as a brain booster. Here is what the research actually shows, and the real, everyday benefits parents can expect.',
    description: 'An honest look at chess and children’s concentration: what studies show about chess and academic skills, and the practical habits chess builds in kids aged 5–10.',
    author: TEAM,
    date: 'November 22, 2026',
    isoDate: '2026-11-22',
    category: 'Parenting',
    image: 'https://images.unsplash.com/photo-1586165368502-1bad197a6461?auto=format&fit=crop&q=80&w=1200',
    readMinutes: 6,
    body: [
      { type: 'p', text: 'Many parents enrol their children in chess hoping it will make them better at maths or more focused at school. It is a fair question to ask whether that is true, and the honest answer is more interesting than the marketing.' },
      { type: 'h2', text: 'What the research shows' },
      { type: 'p', text: 'A widely cited meta-analysis by Giovanni Sala and Fernand Gobet (2016), which pooled studies of chess instruction in schools, found small positive effects on cognitive and academic skills overall, but the effects tended to shrink in the better-designed studies. A large randomised trial of a Chess in Schools programme in England, published by the Education Endowment Foundation in 2016, found no evidence that a year of chess lessons improved children’s maths, reading or science results.' },
      { type: 'p', text: 'So chess is not a shortcut to higher marks, and any academy that promises that is overselling. What the evidence does not rule out, and what coaches and parents see every week, are the everyday habits that regular chess practice demands.' },
      { type: 'h2', text: 'The habits chess actually trains' },
      { type: 'ul', items: [
        'Sustained attention: a game asks a child to stay with one problem for 10, 20 or 30 minutes without a screen telling them what to do next.',
        'Waiting and impulse control: touch-move rules mean you think before you act. Children learn, often painfully, that the first idea is not always the best one.',
        'Planning: even simple plans such as “develop, castle, then attack” teach children to think a few steps ahead.',
        'Handling losses: every player loses often. Learning to shake hands, review the game and try again is one of the most valuable things chess teaches.',
        'Taking responsibility: there is no luck in chess. Mistakes are your own, and so are improvements.'
      ] },
      { type: 'h2', text: 'Getting the most out of chess at ages 5–10' },
      { type: 'ul', items: [
        'Keep sessions short and regular: 20–30 minutes a few times a week works better than one long session.',
        'Prefer longer games to blitz: slow games train patience; very fast games train reflexes.',
        'Ask questions instead of giving answers: “What is your opponent threatening?” builds the habit of checking before moving.',
        'Praise effort and thinking, not results: a well-fought loss is a good game.',
        'Play together: children enjoy chess more when a parent plays, even badly.'
      ] },
      { type: 'tip', text: 'The bottom line: choose chess because it is a rich, social, endlessly challenging game that builds patience and resilience, not because it promises better exam results. Those habits are worth having on their own.' }
    ]
  },
  {
    slug: 'tournament-prep-secrets',
    title: 'How to Prepare for Your First FIDE-Rated Chess Tournament',
    excerpt: 'Registration, rules, the clock, food, sleep and nerves: a practical checklist for a child’s (or adult’s) first rated tournament.',
    description: 'A practical guide to your first FIDE-rated chess tournament: registration, scoresheets, touch-move, clock use, phones, food, sleep and handling nerves.',
    author: TEAM,
    date: 'November 22, 2026',
    isoDate: '2026-11-22',
    category: 'Tournaments',
    image: 'https://images.unsplash.com/photo-1611195974226-a6a9be9dd763?auto=format&fit=crop&q=80&w=1200',
    readMinutes: 7,
    body: [
      { type: 'p', text: 'A first rated tournament is a big step. The chess is only part of it; knowing the rules and routines of a tournament hall removes a lot of the stress. Use this checklist in the weeks and days before the event.' },
      { type: 'h2', text: 'Weeks before: registration and practice' },
      { type: 'ul', items: [
        'Check the event circular carefully: dates, time control, number of rounds, entry deadline and age categories.',
        'In India, players need to be registered with the All India Chess Federation (AICF) to play rated events. Do this well before the entry deadline.',
        'Practise at the same time control as the tournament. If games are 90 minutes each, play some long games online or at your club.',
        'Practise writing your moves in algebraic notation while playing, so it feels natural on the day.'
      ] },
      { type: 'h2', text: 'Rules that catch beginners out' },
      { type: 'ul', items: [
        'Touch-move: if you deliberately touch a piece, you must move it if you legally can. To adjust a piece, say “I adjust” (or “j’adoube”) first.',
        'Scoresheets: in most classical games you must record every move. Write the move, then press the clock.',
        'The clock: press it with the same hand you moved with. Your opponent’s time only runs after you press.',
        'Phones and devices: keep your phone switched off or leave it with a parent. In many events, a phone found on a player can mean losing the game.',
        'If something seems wrong, stop the clock and call the arbiter. Do not argue with your opponent.'
      ] },
      { type: 'h2', text: 'The night before and the day itself' },
      { type: 'ul', items: [
        'Sleep matters more than last-minute opening study. Go to bed at the usual time.',
        'Eat a normal breakfast and pack water and simple snacks such as fruit or nuts for long rounds. Avoid heavy meals and sugary drinks just before a game.',
        'Arrive early, find your board number on the pairing list and get used to the hall.',
        'Bring a pen, and a sweater in case the hall is cold.'
      ] },
      { type: 'h2', text: 'Handling nerves and results' },
      { type: 'ul', items: [
        'Use your time: in a long game, there is no prize for moving fast. Before each move, check what your opponent is threatening.',
        'After each round, forget the result and get ready for the next one. Rounds in a Swiss tournament are paired by score, so a loss early on often leads to easier pairings later.',
        'Review your games with a coach after the event, not between rounds.'
      ] },
      { type: 'tip', text: 'Coach’s tip: set a goal you control, such as “use at least half my time in every game” or “write down every move cleanly”, rather than a goal about points or rating.' }
    ]
  },
  {
    slug: 'psychology-of-patience',
    title: 'Wait or Strike? The Psychology of Patience in Chess',
    excerpt: 'Why quiet, careful moves often beat flashy attacks, and simple routines that help players stay calm and avoid impulsive blunders.',
    description: 'How patience wins chess games: quiet moves, prophylaxis, a simple blunder-check routine and managing emotions and time during a game.',
    author: TEAM,
    date: 'November 22, 2026',
    isoDate: '2026-11-22',
    category: 'Psychology',
    image: 'https://images.unsplash.com/photo-1511874227301-4965152a466c?auto=format&fit=crop&q=80&w=1200',
    readMinutes: 5,
    body: [
      { type: 'p', text: 'Most games between developing players are not decided by brilliant combinations. They are decided by impulsive moves: an attack launched too early, a piece left undefended, a hasty recapture. Learning to wait is one of the fastest ways to improve.' },
      { type: 'h2', text: 'What is a “quiet move”?' },
      { type: 'p', text: 'A quiet move does not capture, check or make a direct threat. It improves a piece, removes a weakness or prepares a plan. Moving a knight to a better square, tucking the king one square further away, or making a useful pawn move before attacking are all quiet moves. Strong players make many of them because they make the eventual attack work.' },
      { type: 'h2', text: 'Prophylaxis: stopping your opponent’s plan' },
      { type: 'p', text: 'The chess thinker Aron Nimzowitsch popularised the idea of prophylaxis: before carrying out your own plan, ask what your opponent wants to do and prevent it. A single prophylactic move, such as protecting a square their knight wants or moving the king off a dangerous diagonal, often saves a game before any danger appears.' },
      { type: 'h2', text: 'A simple blunder-check routine' },
      { type: 'ul', items: [
        'Before every move, ask: what did my opponent’s last move change? What does it threaten?',
        'Look at all checks, captures and threats, first for your opponent, then for yourself.',
        'When you find a good move, sit on your hands for a moment and look for a better one.',
        'Before playing it, check: after this move, is any of my pieces undefended?'
      ] },
      { type: 'h2', text: 'Emotions and the clock' },
      { type: 'ul', items: [
        'After a mistake, the worst thing to do is move quickly. Take a breath and reassess the position as if it were a new game.',
        'When you are winning, slow down. Many won positions are thrown away by rushing.',
        'Spend more time on critical moments, such as when material is exchanged or the position opens, and less on obvious moves.'
      ] },
      { type: 'tip', text: 'Try this in your next five games: before every move, say silently “What is the threat?”. It feels slow at first, but it quickly becomes a habit and cuts out most one-move blunders.' }
    ]
  }
];

export const getArticle = (slug?: string) => BLOG_ARTICLES.find((a) => a.slug === slug);
