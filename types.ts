
export enum AntState {
  IDLE = 'IDLE',
  FORAGING = 'FORAGING',
  RETURNING = 'RETURNING',
  EATING = 'EATING',
  FIGHTING = 'FIGHTING',
  FLEEING = 'FLEEING',
}

export enum Colony {
  PLAYER = 'PLAYER', // Black Ants
  ENEMY = 'ENEMY',   // Red Ants
}

export enum AntCaste {
  WORKER = 'WORKER',
  SOLDIER = 'SOLDIER',
}

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface AntEntity {
  id: string;
  colony: Colony;
  caste: AntCaste;
  position: Vector3;
  rotation: number; // Angle in radians around Y axis
  state: AntState;
  targetId: string | null; // ID of food or enemy being targeted
  carryingFood: boolean;
  
  // Biological Stats
  health: number;
  maxHealth: number;
  hunger: number;     // 0-100. Dies at 0.
  attackDamage: number;
  attackCooldown: number;
  lastSectorTransition: number; // Timestamp to prevent bouncing
  entryPoint: Vector3 | null; // The location where the ant entered the current sector
}

export interface FoodEntity {
  id: string;
  position: Vector3;
  amount: number;
}

export interface Pheromone {
  id: string;
  position: Vector3;
  type: 'TO_FOOD' | 'TO_HOME' | 'DANGER' | 'PLAYER_MARKER';
  strength: number;
  colony: Colony; // Pheromones are colony-specific
  createdAt: number;
}

export interface SectorCoordinates {
  x: number;
  y: number;
}

export interface SectorState {
  id: string; // "x,y"
  coords: SectorCoordinates;
  ants: AntEntity[];
  foods: FoodEntity[];
  pheromones: Pheromone[];
  foodInNestPlayer: number;
  foodInNestEnemy: number;
  lastUpdated: number;
}

export interface GameStats {
  antCount: number; // Total across all sectors
  soldierCount: number;
  enemyCount: number;
  totalFoodCollected: number;
  foodInNest: number;
  dangerLevel: string;
  currentSector: SectorCoordinates;
  sectorStats: {
     [key: string]: {
         playerAnts: number;
         enemyAnts: number;
         danger: 'SAFE' | 'CAUTION' | 'DANGER';
     }
  };
}

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  content: string;
}
