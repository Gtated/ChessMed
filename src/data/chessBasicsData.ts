export interface ChessBasicsStage {
  id: string; // e.g. "rook-1"
  title: string;
  instructions: string;
  hint?: string;
  pieceType: 'r' | 'b' | 'q' | 'k' | 'n' | 'p';
  pieceColor: 'w' | 'b';
  startSquare: string; // e.g. "a1"
  targets: string[]; // Squares that contain stars/coins to be captured or visited
  // Optional obstacles or extra opponent pieces that must be captured or avoided
  obstacles?: string[]; // e.g. ["c3"]
  enemyPieces?: { square: string; piece: string }[]; // e.g. [{ square: "d5", piece: "bP" }]
  extraFriendlyPieces?: { square: string; piece: string }[]; // e.g. [{ square: "c3", piece: "wB" }]
  fen?: string; // Full FEN position for engine verification
  optimalMoves: number; // For 3-star rating
  maxAllowedMoves?: number;
}

export interface ChessBasicsTopic {
  id: string; // "rook", "bishop", "queen", "king", "knight", "pawn", "capture", "checkmate"
  title: string;
  subtitle: string;
  iconPiece: 'r' | 'b' | 'q' | 'k' | 'n' | 'p' | 'target' | 'swords';
  color: string;
  description: string;
  stages: ChessBasicsStage[];
}

export interface UserBasicsProgress {
  [stageId: string]: {
    completed: boolean;
    stars: number; // 1, 2, or 3 stars
    movesTaken: number;
    bestMoves: number;
  };
}

export const CHESS_BASICS_TOPICS: ChessBasicsTopic[] = [
  // 1. THE ROOK
  {
    id: 'rook',
    title: 'The Rook',
    subtitle: 'Ranks & Files',
    iconPiece: 'r',
    color: 'from-blue-500 to-cyan-500',
    description: 'The Rook moves in straight lines along ranks (horizontal) and files (vertical) as far as it wants.',
    stages: [
      {
        id: 'rook-1',
        title: 'Straight Ahead',
        instructions: 'Click the Rook and move it straight up to collect the target star!',
        hint: 'Rooks move in straight horizontal and vertical paths.',
        pieceType: 'r',
        pieceColor: 'w',
        startSquare: 'e2',
        targets: ['e6'],
        optimalMoves: 1
      },
      {
        id: 'rook-2',
        title: 'Turn The Corner',
        instructions: 'Collect both stars. Move horizontally, then vertically!',
        hint: 'First grab the star to your right, then head up the file.',
        pieceType: 'r',
        pieceColor: 'w',
        startSquare: 'b2',
        targets: ['g2', 'g7'],
        optimalMoves: 2
      },
      {
        id: 'rook-3',
        title: 'Four Corners',
        instructions: 'Collect all 3 stars in the fewest possible moves!',
        hint: 'Plan your route like an open circuit around the board.',
        pieceType: 'r',
        pieceColor: 'w',
        startSquare: 'a1',
        targets: ['a7', 'h7', 'h3'],
        optimalMoves: 3
      },
      {
        id: 'rook-4',
        title: 'Navigate Around Obstacles',
        instructions: 'The stones block your path! Maneuver around them to collect the stars.',
        hint: 'Rooks cannot jump over other pieces or obstacles.',
        pieceType: 'r',
        pieceColor: 'w',
        startSquare: 'c3',
        obstacles: ['c5', 'e3'],
        targets: ['g3', 'g7', 'b7'],
        optimalMoves: 4
      }
    ]
  },

  // 2. THE BISHOP
  {
    id: 'bishop',
    title: 'The Bishop',
    subtitle: 'Diagonal Mastery',
    iconPiece: 'b',
    color: 'from-emerald-500 to-teal-500',
    description: 'The Bishop moves diagonally as far as it wants, staying forever on the color of square it started on.',
    stages: [
      {
        id: 'bishop-1',
        title: 'The Diagonal Glide',
        instructions: 'Move diagonally across the board to collect your first star.',
        hint: 'Follow the diagonal line of matching colored squares.',
        pieceType: 'b',
        pieceColor: 'w',
        startSquare: 'c1',
        targets: ['g5'],
        optimalMoves: 1
      },
      {
        id: 'bishop-2',
        title: 'Zig-Zag Path',
        instructions: 'Collect both stars by zig-zagging diagonally!',
        hint: 'Bishops can bounce back and forth along intersecting diagonals.',
        pieceType: 'b',
        pieceColor: 'w',
        startSquare: 'f1',
        targets: ['b5', 'e8'],
        optimalMoves: 2
      },
      {
        id: 'bishop-3',
        title: 'The Color Rule',
        instructions: 'Collect all 3 stars. Notice how all targets share your light square color!',
        hint: 'A light-squared bishop can never touch a dark square.',
        pieceType: 'b',
        pieceColor: 'w',
        startSquare: 'c3',
        targets: ['f6', 'b2', 'g7'],
        optimalMoves: 3
      },
      {
        id: 'bishop-4',
        title: 'Slalom Course',
        instructions: 'Dodge the boulders and capture all stars in order.',
        hint: 'Look for an unobstructed diagonal pathway.',
        pieceType: 'b',
        pieceColor: 'w',
        startSquare: 'b2',
        obstacles: ['d4', 'e3'],
        targets: ['a3', 'c5', 'g1'],
        optimalMoves: 4
      }
    ]
  },

  // 3. THE QUEEN
  {
    id: 'queen',
    title: 'The Queen',
    subtitle: 'Rook + Bishop Combined',
    iconPiece: 'q',
    color: 'from-amber-500 to-yellow-500',
    description: 'The most powerful piece! The Queen can move in any straight direction: vertically, horizontally, or diagonally.',
    stages: [
      {
        id: 'queen-1',
        title: 'Supreme Reach',
        instructions: 'The Queen can sweep straight or diagonal. Collect the far star in 1 move!',
        hint: 'The Queen combines the power of a Rook and Bishop.',
        pieceType: 'q',
        pieceColor: 'w',
        startSquare: 'd1',
        targets: ['h5'],
        optimalMoves: 1
      },
      {
        id: 'queen-2',
        title: 'Diagonal to Straight',
        instructions: 'Capture the diagonal star, then turn straight up the board.',
        hint: 'Switch effortlessly between diagonal and straight movements.',
        pieceType: 'q',
        pieceColor: 'w',
        startSquare: 'c2',
        targets: ['f5', 'f8'],
        optimalMoves: 2
      },
      {
        id: 'queen-3',
        title: 'Queen Constellation',
        instructions: 'Collect all 4 stars in just 4 swift moves.',
        hint: 'Find the sequence where each move lands directly on a star.',
        pieceType: 'q',
        pieceColor: 'w',
        startSquare: 'd4',
        targets: ['d8', 'h4', 'b2', 'b6'],
        optimalMoves: 4
      },
      {
        id: 'queen-4',
        title: 'Grand Sweep',
        instructions: 'Navigate around obstacles to gather all 4 stars in 4 moves.',
        hint: 'Don\'t run into obstacles; fly past them through diagonals.',
        pieceType: 'q',
        pieceColor: 'w',
        startSquare: 'a1',
        obstacles: ['c3', 'f4'],
        targets: ['a6', 'f1', 'h3', 'c8'],
        optimalMoves: 4
      }
    ]
  },

  // 4. THE KING
  {
    id: 'king',
    title: 'The King',
    subtitle: 'One Step in Any Direction',
    iconPiece: 'k',
    color: 'from-rose-500 to-pink-500',
    description: 'The most important piece in the game! The King moves exactly 1 square in any direction.',
    stages: [
      {
        id: 'king-1',
        title: 'The Royal Step',
        instructions: 'Move your King one square diagonally to reach the royal star.',
        hint: 'The King can step one square anywhere around him.',
        pieceType: 'k',
        pieceColor: 'w',
        startSquare: 'e1',
        targets: ['f2'],
        optimalMoves: 1
      },
      {
        id: 'king-2',
        title: 'Steady March',
        instructions: 'Step by step, march your King across the board to claim the stars.',
        hint: 'Take one deliberate step each turn.',
        pieceType: 'k',
        pieceColor: 'w',
        startSquare: 'c3',
        targets: ['c4', 'd5', 'e6'],
        optimalMoves: 3
      },
      {
        id: 'king-3',
        title: 'Crown Harvest',
        instructions: 'Collect the 3 stars nestled near the center.',
        hint: 'Find the tightest 3-step loop.',
        pieceType: 'k',
        pieceColor: 'w',
        startSquare: 'e4',
        targets: ['d4', 'd5', 'e5'],
        optimalMoves: 3
      },
      {
        id: 'king-4',
        title: 'Cautious Steps',
        instructions: 'Walk around the rock obstacles to gather all 3 stars in 5 steps.',
        hint: 'Carefully route around blocked squares.',
        pieceType: 'k',
        pieceColor: 'w',
        startSquare: 'd3',
        obstacles: ['d4', 'e4'],
        targets: ['c4', 'c5', 'e5'],
        optimalMoves: 5
      }
    ]
  },

  // 5. THE KNIGHT
  {
    id: 'knight',
    title: 'The Knight',
    subtitle: 'The L-Shape Leaper',
    iconPiece: 'n',
    color: 'from-violet-500 to-purple-500',
    description: 'The Knight moves in an "L-shape" (2 squares in one direction, 1 square to the side) and is the ONLY piece that can jump over others!',
    stages: [
      {
        id: 'knight-1',
        title: 'The First Leap',
        instructions: 'Leap in an L-shape (2 up, 1 right or 1 up, 2 right) to grab the star!',
        hint: 'Knights land on squares of the opposite color from where they start.',
        pieceType: 'n',
        pieceColor: 'w',
        startSquare: 'b1',
        targets: ['c3'],
        optimalMoves: 1
      },
      {
        id: 'knight-2',
        title: 'Jumping Over Obstacles',
        instructions: 'The walls can\'t stop you! Jump right over the obstacles to grab the star.',
        hint: 'Knights ignore pieces and obstacles between them and their landing square.',
        pieceType: 'n',
        pieceColor: 'w',
        startSquare: 'b1',
        obstacles: ['b2', 'c2', 'a2'],
        targets: ['c3', 'e4'],
        optimalMoves: 2
      },
      {
        id: 'knight-3',
        title: 'The Knight\'s Wheel',
        instructions: 'Collect all 3 stars in 3 jumps. Notice the changing square colors with each jump!',
        hint: 'Black -> White -> Black square alternation is guaranteed on every leap.',
        pieceType: 'n',
        pieceColor: 'w',
        startSquare: 'd4',
        targets: ['f5', 'e7', 'c6'],
        optimalMoves: 3
      },
      {
        id: 'knight-4',
        title: 'Precision Leaps',
        instructions: 'Navigate across the board to capture all 4 stars in 4 moves.',
        hint: 'Count two squares forward and one square to the side for each target.',
        pieceType: 'n',
        pieceColor: 'w',
        startSquare: 'a1',
        targets: ['b3', 'c5', 'e6', 'g7'],
        optimalMoves: 4
      }
    ]
  },

  // 6. THE PAWN
  {
    id: 'pawn',
    title: 'The Pawn',
    subtitle: 'Steps, Diagonal Attacks & Promotion',
    iconPiece: 'p',
    color: 'from-amber-600 to-orange-600',
    description: 'Pawns move 1 square forward (or 2 on their first move), capture diagonally forward, and promote when they reach the other side!',
    stages: [
      {
        id: 'pawn-1',
        title: 'First Step Double Advance',
        instructions: 'From the starting 2nd rank, a Pawn can leap 2 squares forward!',
        hint: 'Pawns on their starting rank have the superpower to jump two squares forward to e4.',
        pieceType: 'p',
        pieceColor: 'w',
        startSquare: 'e2',
        targets: ['e4'],
        optimalMoves: 1
      },
      {
        id: 'pawn-2',
        title: 'Diagonal Capture',
        instructions: 'Pawns move straight, but CAPTURE diagonally forward! Strike and capture the enemy piece on e5.',
        hint: 'Pawns cannot capture straight ahead, only diagonally forward on e5.',
        pieceType: 'p',
        pieceColor: 'w',
        startSquare: 'd4',
        enemyPieces: [{ square: 'e5', piece: 'bP' }],
        targets: ['e5'],
        optimalMoves: 1
      },
      {
        id: 'pawn-3',
        title: 'Step and Strike',
        instructions: 'Step forward one square to d5, then capture diagonally forward on e6!',
        hint: 'Move forward first to d5, then capture the enemy piece on e6.',
        pieceType: 'p',
        pieceColor: 'w',
        startSquare: 'd4',
        enemyPieces: [{ square: 'e6', piece: 'bN' }],
        targets: ['e6'],
        optimalMoves: 2
      },
      {
        id: 'pawn-4',
        title: 'Pawn Promotion',
        instructions: 'Push your pawn all the way to the 8th rank to promote into a mighty Queen!',
        hint: 'Advance two steps forward to e8 to promote your pawn.',
        pieceType: 'p',
        pieceColor: 'w',
        startSquare: 'e6',
        targets: ['e8'],
        optimalMoves: 2
      }
    ]
  },

  // 7. COMBAT & CAPTURE
  {
    id: 'capture',
    title: 'Combat & Capture',
    subtitle: 'Take Free Pieces',
    iconPiece: 'swords',
    color: 'from-red-500 to-rose-600',
    description: 'Identify undefended enemy pieces and capture them cleanly to win material.',
    stages: [
      {
        id: 'capture-1',
        title: 'The Free Bishop',
        instructions: 'Black\'s Bishop is undefended. Use your Rook to capture it!',
        hint: 'Move your Rook along the file to capture the opponent Bishop.',
        pieceType: 'r',
        pieceColor: 'w',
        startSquare: 'a1',
        enemyPieces: [{ square: 'a7', piece: 'bB' }],
        targets: ['a7'],
        optimalMoves: 1
      },
      {
        id: 'capture-2',
        title: 'Fork and Take',
        instructions: 'Your Queen can see both undefended pieces. Take them both in 2 moves!',
        hint: 'Capture the Knight first, then swoop across to take the Rook.',
        pieceType: 'q',
        pieceColor: 'w',
        startSquare: 'd1',
        enemyPieces: [{ square: 'd6', piece: 'bN' }, { square: 'h6', piece: 'bR' }],
        targets: ['d6', 'h6'],
        optimalMoves: 2
      },
      {
        id: 'capture-3',
        title: 'Knight Hunting',
        instructions: 'Jump and capture all 3 hanging enemy pawns without losing your Knight!',
        hint: 'Plan each leap so you land squarely on an enemy pawn.',
        pieceType: 'n',
        pieceColor: 'w',
        startSquare: 'c3',
        enemyPieces: [{ square: 'e4', piece: 'bP' }, { square: 'g5', piece: 'bP' }, { square: 'f7', piece: 'bP' }],
        targets: ['e4', 'g5', 'f7'],
        optimalMoves: 3
      },
      {
        id: 'capture-4',
        title: 'Clean the Board',
        instructions: 'Use your Bishop to slice through all 3 undefended pieces!',
        hint: 'Stay on the diagonal circuit.',
        pieceType: 'b',
        pieceColor: 'w',
        startSquare: 'b2',
        enemyPieces: [{ square: 'e5', piece: 'bN' }, { square: 'h2', piece: 'bP' }, { square: 'c7', piece: 'bR' }],
        targets: ['e5', 'h2', 'c7'],
        optimalMoves: 3
      }
    ]
  },

  // 8. CHECKMATE IN 1
  {
    id: 'checkmate',
    title: 'Checkmate in 1',
    subtitle: 'Deliver The Final Blow',
    iconPiece: 'target',
    color: 'from-amber-400 to-yellow-500',
    description: 'Trap the enemy King so he is attacked and has no legal escape squares. Checkmate ends and wins the game!',
    stages: [
      {
        id: 'mate-1',
        title: 'Back Rank Mate',
        instructions: 'Black\'s King is trapped behind his own pawns! Deliver checkmate with your Rook on the 8th rank.',
        hint: 'Slide your Rook from d1 to d8. The King is attacked with no flight squares.',
        pieceType: 'r',
        pieceColor: 'w',
        startSquare: 'd1',
        fen: '6k1/5ppp/8/8/8/8/8/3R3K w - - 0 1',
        extraFriendlyPieces: [{ square: 'h1', piece: 'wK' }],
        enemyPieces: [
          { square: 'g8', piece: 'bK' },
          { square: 'f7', piece: 'bP' },
          { square: 'g7', piece: 'bP' },
          { square: 'h7', piece: 'bP' }
        ],
        targets: ['d8'],
        optimalMoves: 1
      },
      {
        id: 'mate-2',
        title: 'The Kiss of Death',
        instructions: 'Deliver checkmate with Queen directly in front of the King on g7, protected by your Bishop on c3!',
        hint: 'Move your Queen to g7. Protected by your Bishop on c3, Black cannot take her or escape.',
        pieceType: 'q',
        pieceColor: 'w',
        startSquare: 'h6',
        fen: '4r1k1/5p1p/7Q/8/8/2B5/8/7K w - - 0 1',
        extraFriendlyPieces: [
          { square: 'h1', piece: 'wK' },
          { square: 'c3', piece: 'wB' }
        ],
        enemyPieces: [
          { square: 'g8', piece: 'bK' },
          { square: 'e8', piece: 'bR' },
          { square: 'f7', piece: 'bP' },
          { square: 'h7', piece: 'bP' }
        ],
        targets: ['g7'],
        optimalMoves: 1
      },
      {
        id: 'mate-3',
        title: 'Edge King & Rook Mate',
        instructions: 'The enemy King is locked on the edge of the board. Deliver checkmate with your Rook on h8!',
        hint: 'Slide your Rook all the way to h8. Your King on b6 cuts off the King\'s escape to b8 and b7.',
        pieceType: 'r',
        pieceColor: 'w',
        startSquare: 'h1',
        fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1',
        extraFriendlyPieces: [{ square: 'b6', piece: 'wK' }],
        enemyPieces: [
          { square: 'a8', piece: 'bK' }
        ],
        targets: ['h8'],
        optimalMoves: 1
      },
      {
        id: 'mate-4',
        title: 'Smothered Mate',
        instructions: 'Deliver checkmate using your Knight leaping into f7 while the King is boxed in by his own army!',
        hint: 'Leap the Knight to f7. The enemy King is completely suffocated by his own pieces.',
        pieceType: 'n',
        pieceColor: 'w',
        startSquare: 'e5',
        fen: '6rk/6pp/8/4N3/8/8/8/7K w - - 0 1',
        extraFriendlyPieces: [{ square: 'h1', piece: 'wK' }],
        enemyPieces: [
          { square: 'h8', piece: 'bK' },
          { square: 'g8', piece: 'bR' },
          { square: 'f7', piece: 'bP' },
          { square: 'g7', piece: 'bP' },
          { square: 'h7', piece: 'bP' }
        ],
        targets: ['f7'],
        optimalMoves: 1
      }
    ]
  }
];
