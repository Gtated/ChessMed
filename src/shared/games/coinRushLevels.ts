/** Knight Coin Rush levels (app and website). Moved from the old website page src/pages/PlayZone/CoinRushGame.tsx. */

// Define the shape of level targets / enemies / state
export interface Enemy {
  type: 'rook' | 'bishop';
  r: number;
  c: number;
  minC?: number;
  maxC?: number;
  minR?: number;
  maxR?: number;
  dir: number; // 1 or -1
  name: string;
}

export interface LevelConfig {
  number: number;
  name: string;
  rows: number;
  cols: number;
  startR: number;
  startC: number;
  exitR: number;
  exitC: number;
  coins: { r: number; c: number }[];
  obstacles: { r: number; c: number }[];
  enemies: Enemy[];
  moveLimit: number;
  timeLimit: number; // in seconds
  xpReward: number;
  tips: string;
}

export const RUSH_LEVELS: LevelConfig[] = [
  {
    number: 1,
    name: "Knight's Training Academy",
    rows: 6,
    cols: 6,
    startR: 5,
    startC: 0,
    exitR: 0,
    exitC: 5,
    coins: [
      { r: 4, c: 2 },
      { r: 2, c: 1 },
      { r: 1, c: 3 },
      { r: 3, c: 5 },
      { r: 0, c: 2 }
    ],
    obstacles: [],
    enemies: [],
    moveLimit: 14,
    timeLimit: 45,
    xpReward: 15,
    tips: "Learn how the Knight leaps! Focus on planning 2 squares straight and 1 to the side. Collect all 5 coins, then rush to the Castle Gate! 🏰"
  },
  {
    number: 2,
    name: "The High-Voltage Fields",
    rows: 8,
    cols: 8,
    startR: 7,
    startC: 0,
    exitR: 0,
    exitC: 7,
    coins: [
      { r: 5, c: 2 },
      { r: 6, c: 5 },
      { r: 3, c: 1 },
      { r: 2, c: 6 },
      { r: 1, c: 2 },
      { r: 0, c: 4 }
    ],
    obstacles: [
      { r: 4, c: 3 },
      { r: 4, c: 4 },
      { r: 3, c: 3 },
      { r: 3, c: 4 }
    ],
    enemies: [],
    moveLimit: 18,
    timeLimit: 60,
    xpReward: 20,
    tips: "Watch out for the central Power Station (shaded red grid block obstacles). Knights can jump over obstacles, but you cannot land on them!"
  },
  {
    number: 3,
    name: "Rook's Laser Patrol",
    rows: 8,
    cols: 8,
    startR: 7,
    startC: 1,
    exitR: 0,
    exitC: 4,
    coins: [
      { r: 6, c: 3 },
      { r: 5, c: 6 },
      { r: 2, c: 1 },
      { r: 1, c: 7 },
      { r: 0, c: 0 }
    ],
    obstacles: [
      { r: 3, c: 2 },
      { r: 4, c: 5 }
    ],
    enemies: [
      {
        type: 'rook',
        r: 3,
        c: 0,
        minC: 0,
        maxC: 7,
        dir: 1,
        name: "Patrolling Rook"
      }
    ],
    moveLimit: 22,
    timeLimit: 75,
    xpReward: 25,
    tips: "An enemy Patrolling Rook (♜) moves left and right along row 4 on every hop you make! Avoid landing on row 4 when the rook's laser attack intersects!"
  },
  {
    number: 4,
    name: "Bishop's Crossfire Valley",
    rows: 8,
    cols: 8,
    startR: 7,
    startC: 0,
    exitR: 0,
    exitC: 7,
    coins: [
      { r: 5, c: 1 },
      { r: 3, c: 5 },
      { r: 1, c: 3 },
      { r: 2, c: 0 },
      { r: 0, c: 5 },
      { r: 6, c: 6 }
    ],
    obstacles: [
      { r: 2, c: 2 },
      { r: 5, c: 5 }
    ],
    enemies: [
      {
        type: 'bishop',
        r: 4,
        c: 4,
        minR: 1,
        maxR: 6,
        dir: 1,
        name: "Sniping Bishop"
      }
    ],
    moveLimit: 25,
    timeLimit: 90,
    xpReward: 30,
    tips: "A Sniping Bishop (♝) is guarding the diagonal crossroads. It shifts along its diagonal alignment on every turn you take."
  },
  {
    number: 5,
    name: "The Royal Maze Vault",
    rows: 9,
    cols: 9,
    startR: 8,
    startC: 0,
    exitR: 4,
    exitC: 4,
    coins: [
      { r: 1, c: 1 },
      { r: 1, c: 7 },
      { r: 7, c: 1 },
      { r: 7, c: 7 },
      { r: 3, c: 3 },
      { r: 5, c: 5 },
      { r: 0, c: 4 },
      { r: 8, c: 8 }
    ],
    obstacles: [
      { r: 2, c: 1 }, { r: 2, c: 2 }, { r: 2, c: 3 },
      { r: 6, c: 5 }, { r: 6, c: 6 }, { r: 6, c: 7 }
    ],
    enemies: [
      {
        type: 'rook',
        r: 4,
        c: 0,
        minC: 0,
        maxC: 8,
        dir: 1,
        name: "Master Rook"
      },
      {
        type: 'bishop',
        r: 4,
        c: 4,
        minR: 2,
        maxR: 6,
        dir: -1,
        name: "Grandmaster Bishop"
      }
    ],
    moveLimit: 30,
    timeLimit: 120,
    xpReward: 40,
    tips: "The ultimate vault! Both Rook and Bishop are patrolling. Grid size is 9x9. Leap over walls and slip past guard lines to open the central gate! 🏰"
  }
];
