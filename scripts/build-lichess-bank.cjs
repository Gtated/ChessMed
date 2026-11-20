const fs = require('fs');
const { Chess } = require('chess.js');

async function build() {
  const url1 = 'https://datasets-server.huggingface.co/rows?dataset=Lichess/chess-puzzles&config=default&split=train&offset=0&length=100';
  const url2 = 'https://datasets-server.huggingface.co/rows?dataset=Lichess/chess-puzzles&config=default&split=train&offset=100&length=100';
  const url3 = 'https://datasets-server.huggingface.co/rows?dataset=Lichess/chess-puzzles&config=default&split=train&offset=200&length=100';
  const url4 = 'https://datasets-server.huggingface.co/rows?dataset=Lichess/chess-puzzles&config=default&split=train&offset=300&length=100';

  console.log('Fetching real Lichess puzzles from official open database...');
  const [r1, r2, r3, r4] = await Promise.all([fetch(url1), fetch(url2), fetch(url3), fetch(url4)]);
  const [j1, j2, j3, j4] = await Promise.all([r1.json(), r2.json(), r3.json(), r4.json()]);
  const rows = [...j1.rows, ...j2.rows, ...j3.rows, ...j4.rows];
  console.log('Fetched rows:', rows.length);

  const bank = [];
  const targetPerTier = 14; // 14 * 5 = 70 curated puzzles
  const counts = { easy: 0, medium: 0, hard: 0, expert: 0, master: 0 };

  for (const r of rows) {
    const row = r.row;
    const rating = row.Rating;
    const popularity = row.Popularity;
    const plays = row.NbPlays;

    // Strict quality filter: high popularity, ample plays
    if (popularity < 80 || plays < 100) continue;

    let difficulty = 'medium';
    if (rating < 1200) difficulty = 'easy';
    else if (rating < 1600) difficulty = 'medium';
    else if (rating < 2000) difficulty = 'hard';
    else if (rating < 2300) difficulty = 'expert';
    else difficulty = 'master';

    if (counts[difficulty] >= targetPerTier) continue;

    const rawFen = row.FEN;
    const movesList = row.Moves.trim().split(/\s+/);
    if (movesList.length < 2) continue;

    try {
      const chess = new Chess(rawFen);
      // Setup move - opponent setup move
      const setupUci = movesList[0];
      const setupObj = chess.move({
        from: setupUci.slice(0, 2),
        to: setupUci.slice(2, 4),
        promotion: setupUci.length > 4 ? setupUci[4] : undefined
      });
      if (!setupObj) continue;

      const puzzleFen = chess.fen();
      const sideToMove = chess.turn();

      // Verify solution moves
      const solution = [];
      let valid = true;
      for (let i = 1; i < movesList.length; i++) {
        const uci = movesList[i];
        const mObj = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined
        });
        if (!mObj) {
          valid = false;
          break;
        }
        solution.push(uci);
      }
      if (!valid || solution.length === 0) continue;

      const themes = row.Themes || [];
      const isFamous = themes.includes('master') || themes.includes('masterVsMaster') || themes.includes('superGM');

      // Extract a clean primary theme
      const priorityThemes = [
        'mateIn1', 'mateIn2', 'mateIn3', 'mate', 'fork', 'pin', 'skewer', 'sacrifice',
        'deflection', 'discoveredAttack', 'doubleCheck', 'hangingPiece', 'trappedPiece',
        'endgame', 'crushing', 'advantage'
      ];
      const foundPriority = priorityThemes.find(t => themes.includes(t));
      const rawTheme = foundPriority || themes[0] || 'tactics';
      const formattedTheme = rawTheme
        .replace(/([A-Z])/g, ' $1')
        .replace(/In(\d)/, ' in $1')
        .replace(/^./, str => str.toUpperCase())
        .trim();

      const xpRewards = {
        easy: { reward: 50, penalty: 20 },
        medium: { reward: 75, penalty: 30 },
        hard: { reward: 100, penalty: 40 },
        expert: { reward: 150, penalty: 50 },
        master: { reward: 250, penalty: 75 }
      }[difficulty];

      const pObj = {
        id: `lichess_${row.PuzzleId}`,
        lichessPuzzleId: row.PuzzleId,
        initialFen: rawFen,
        initialMove: setupUci,
        fen: puzzleFen,
        moves: movesList,
        solution,
        sideToMove,
        difficulty,
        theme: formattedTheme,
        themes,
        rating,
        ratingDeviation: row.RatingDeviation || 75,
        popularity,
        numberOfPlays: plays,
        gameUrl: `https://lichess.org/${row.GameId.split('/')[0]}`,
        openingTags: (row.OpeningTags || []).join(' '),
        xpReward: xpRewards.reward,
        xpPenalty: xpRewards.penalty,
        explanation: `Lichess #${row.PuzzleId} (${difficulty.toUpperCase()} • Rating ${rating}): Tactical motif ${formattedTheme}.`,
        source: 'Lichess Open Database',
        sourceUrl: `https://lichess.org/training/${row.PuzzleId}`,
        isFamousGame: isFamous,
        active: true,
        createdAt: '2026-09-18'
      };

      bank.push(pObj);
      counts[difficulty]++;
    } catch(e) {}
  }

  console.log('Tier breakdown:', counts);
  console.log('Total curated bank items:', bank.length);

  const fileContent = `import { Puzzle } from '../types/dailyPuzzles';\n\n/**\n * ChessMed Official Puzzle Bank\n * \n * SOURCED FROM THE OFFICIAL LICHESS PUZZLE DATABASE (https://database.lichess.org)\n * Every puzzle in this bank:\n * 1. Conforms to the strict Lichess FEN rule:\n *    - initialFen is the position before the opponent setup move\n *    - initialMove is the opponent setup move\n *    - fen is the resulting position AFTER applying initialMove (presented to the user)\n * 2. solution is the verified sequence starting with the user first move\n * 3. Verified 100% legal with chess.js rules engine\n * 4. Categorized into 5 distinct rating tiers: Easy, Medium, Hard, Expert, Master\n */\nexport const SEED_PUZZLE_BANK: Puzzle[] = ${JSON.stringify(bank, null, 2)};\n`;

  fs.writeFileSync('src/data/puzzleBank.ts', fileContent, 'utf8');
  console.log('Successfully wrote src/data/puzzleBank.ts!');
}

build();
