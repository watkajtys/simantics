
import { AntEntity, AntState, FoodEntity, Vector3, Pheromone, Colony, AntCaste, SectorState, SectorCoordinates, GameStats } from "../types";

// Constants
const WORLD_SIZE = 60;
const SECTOR_BOUNDARY = 25; // Boundary where transition happens
const NEST_POSITION_PLAYER = { x: -15, y: 0, z: -15 };
const NEST_POSITION_ENEMY = { x: 15, y: 0, z: 15 };

const ANT_SPEED_WORKER = 0.08;
const ANT_SPEED_SOLDIER = 0.05;
const SENSOR_RADIUS = 5; // Visual range
const PICKUP_RADIUS = 1.5; // Increased to ensure easy pickup
const NEST_RADIUS = 2.0;
const ATTACK_RANGE = 1.5;

// Spatial Partitioning
const SPATIAL_CELL_SIZE = 5; // Matches SENSOR_RADIUS for efficient lookups

// Separation / Boids constants
const SEPARATION_RADIUS = 0.7; // How close is too close?
const SEPARATION_FORCE = 0.05; // How hard they push apart

const MAX_HUNGER = 100;
const HUNGER_DECAY = 0.005; 
const FOOD_TO_SPAWN = 10; 

// Grid Constants
const GRID_SIZE = 3; 

// ANTENNAE PHYSICS
const SENSOR_ANGLE = 0.6; // ~35 degrees offset from forward vector
const SENSOR_DIST = 2.0;  // How far ahead the sensors are
const SENSE_RADIUS = 2.5; // Radius of the sensor tip
const TURN_SPEED = 0.15;  // How fast they steer towards signal
const WANDER_STRENGTH = 0.05; // Random wobble

export class SimulationEngine {
  sectors: Map<string, SectorState> = new Map();
  currentSectorCoords: SectorCoordinates = { x: 0, y: 0 };
  
  // Spatial Grid for O(1) neighbor lookups
  // Key: "gridX,gridY", Value: Array of ants in that cell
  private spatialGrid: Map<string, AntEntity[]> = new Map();

  // Stats tracking
  totalFoodCollected: number = 0;
  private lastId = 0;

  constructor() {
    this.initializeWorld();
  }

  private generateId(): string {
    return `id_${++this.lastId}`;
  }

  private getSectorKey(x: number, y: number): string {
    return `${x},${y}`;
  }

  private initializeWorld() {
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        const key = this.getSectorKey(x, y);
        const sector: SectorState = {
          id: key,
          coords: { x, y },
          ants: [],
          foods: [],
          pheromones: [],
          foodInNestPlayer: 0,
          foodInNestEnemy: 0,
          lastUpdated: Date.now()
        };

        // --- LEVEL DESIGN ---
        
        // (0,0) PLAYER HOME
        if (x === 0 && y === 0) {
            this.spawnAntInSector(sector, Colony.PLAYER, AntCaste.WORKER, 8);
            this.spawnAntInSector(sector, Colony.PLAYER, AntCaste.SOLDIER, 2);
            sector.foodInNestPlayer = 20;
            this.spawnFoodInSector(sector, { x: 0, y: 0, z: 0 }, 10);
        }
        
        // (2,2) ENEMY HOME
        else if (x === 2 && y === 2) {
            this.spawnAntInSector(sector, Colony.ENEMY, AntCaste.WORKER, 10);
            this.spawnAntInSector(sector, Colony.ENEMY, AntCaste.SOLDIER, 5);
            sector.foodInNestEnemy = 20;
            this.spawnFoodInSector(sector, { x: 0, y: 0, z: 0 }, 10);
        }
        
        // (1,1) THE BATTLEFIELD
        else if (x === 1 && y === 1) {
            this.spawnFoodInSector(sector, { x: 0, y: 0, z: 0 }, 15);
            this.spawnFoodInSector(sector, { x: 10, y: 0, z: -10 }, 15);
            // Small skirmish groups
            this.spawnAntInSector(sector, Colony.PLAYER, AntCaste.WORKER, 2);
            this.spawnAntInSector(sector, Colony.ENEMY, AntCaste.WORKER, 2);
        }
        
        // WILDERNESS (Other sectors)
        else {
            this.spawnFoodInSector(sector, { x: (Math.random()-0.5)*20, y: 0, z: (Math.random()-0.5)*20 }, 5 + Math.floor(Math.random()*10));
        }

        this.sectors.set(key, sector);
      }
    }
  }

  // --- ENTITY MANAGEMENT HELPERS ---

  private spawnAntInSector(sector: SectorState, colony: Colony, caste: AntCaste, count: number) {
    const nestPos = colony === Colony.PLAYER ? NEST_POSITION_PLAYER : NEST_POSITION_ENEMY;
    
    // Determine spawn point
    let baseX = 0;
    let baseZ = 0;

    const isPlayerHome = sector.coords.x === 0 && sector.coords.y === 0;
    const isEnemyHome = sector.coords.x === 2 && sector.coords.y === 2;

    if (colony === Colony.PLAYER) {
        if (isPlayerHome) { baseX = nestPos.x; baseZ = nestPos.z; }
        else { baseX = -10; baseZ = -10; } // Enter from corner
    } else {
        if (isEnemyHome) { baseX = nestPos.x; baseZ = nestPos.z; }
        else { baseX = 10; baseZ = 10; } // Enter from corner
    }

    for (let i = 0; i < count; i++) {
      const isWorker = caste === AntCaste.WORKER;
      sector.ants.push({
        id: this.generateId(),
        colony,
        caste,
        position: { 
            x: baseX + (Math.random() - 0.5) * 5, 
            y: 0, 
            z: baseZ + (Math.random() - 0.5) * 5 
        },
        rotation: Math.random() * Math.PI * 2,
        state: AntState.FORAGING,
        targetId: null,
        carryingFood: false,
        health: isWorker ? 20 : 50,
        maxHealth: isWorker ? 20 : 50,
        hunger: MAX_HUNGER,
        attackDamage: isWorker ? 1 : 5,
        attackCooldown: 0,
        lastSectorTransition: 0,
        entryPoint: null
      });
    }
  }

  private spawnFoodInSector(sector: SectorState, center: Vector3, count: number) {
    for (let i = 0; i < count; i++) {
      sector.foods.push({
        id: this.generateId(),
        position: { 
          x: center.x + (Math.random() - 0.5) * 8,
          y: 0,
          z: center.z + (Math.random() - 0.5) * 8
        },
        amount: 10, // Each food pile contains 10 units
      });
    }
  }

  // --- PUBLIC API FOR COMPONENT ---

  getActiveSector(): SectorState {
      return this.sectors.get(this.getSectorKey(this.currentSectorCoords.x, this.currentSectorCoords.y))!;
  }
  
  switchSector(x: number, y: number) {
      if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
          this.currentSectorCoords = { x, y };
      }
  }

  spawnAnt(colony: Colony, caste: AntCaste, count: number) {
      // Spawn in current sector
      const sector = this.getActiveSector();
      this.spawnAntInSector(sector, colony, caste, count);
  }

  spawnRandomFood() {
      const sector = this.getActiveSector();
      this.spawnFoodInSector(sector, { x: 0, y: 0, z: 0 }, 5);
  }

  spawnPlayerPheromone(position: Vector3) {
      const sector = this.getActiveSector();
      sector.pheromones.push({
          id: this.generateId(),
          position: { ...position },
          type: 'PLAYER_MARKER',
          strength: 10.0, // Very strong
          colony: Colony.PLAYER,
          createdAt: Date.now()
      });
  }

  // --- SPATIAL GRID HELPERS ---

  private updateSpatialGrid(ants: AntEntity[]) {
      this.spatialGrid.clear();
      for (const ant of ants) {
          const key = `${Math.floor(ant.position.x / SPATIAL_CELL_SIZE)},${Math.floor(ant.position.z / SPATIAL_CELL_SIZE)}`;
          if (!this.spatialGrid.has(key)) {
              this.spatialGrid.set(key, []);
          }
          this.spatialGrid.get(key)!.push(ant);
      }
  }

  private getNearbyAnts(ant: AntEntity): AntEntity[] {
      const x = Math.floor(ant.position.x / SPATIAL_CELL_SIZE);
      const z = Math.floor(ant.position.z / SPATIAL_CELL_SIZE);
      const result: AntEntity[] = [];
      
      // Check 3x3 grid around the ant
      for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
              const key = `${x+i},${z+j}`;
              const cell = this.spatialGrid.get(key);
              if (cell) {
                  for(const neighbor of cell) {
                      result.push(neighbor);
                  }
              }
          }
      }
      return result;
  }

  // --- UPDATE LOOPS ---

  update() {
      const currentKey = this.getSectorKey(this.currentSectorCoords.x, this.currentSectorCoords.y);
      
      // Update ALL sectors
      this.sectors.forEach((sector, key) => {
          if (key === currentKey) {
              this.updateActiveSector(sector);
          } else {
              this.updateBackgroundSector(sector);
          }
      });
  }

  // DETAILED PHYSICS SIMULATION
  private updateActiveSector(sector: SectorState) {
    // 0. Natural Regrowth
    if (Math.random() < 0.005) { 
        this.spawnFoodInSector(sector, { x: (Math.random()-0.5)*20, y: 0, z: (Math.random()-0.5)*20 }, 1);
    }

    // 1. Pheromone Decay (Updated for cleaner trails)
    sector.pheromones = sector.pheromones.filter(p => {
        let decayRate = 0.005;
        if (p.type === 'PLAYER_MARKER') decayRate = 0.02;
        if (p.type === 'TO_HOME') decayRate = 0.002; // Faster decay to prevent infinite loops
        if (p.type === 'TO_FOOD') decayRate = 0.002; 

        p.strength -= decayRate;
        return p.strength > 0;
    });

    // 2. Queen/Nest Logic
    this.processNestLogic(sector);

    // 3. Ant Logic & Physics
    // Clean dead ants first
    sector.ants = sector.ants.filter(ant => ant.health > 0 && ant.hunger > 0);
    
    // BUILD SPATIAL GRID
    this.updateSpatialGrid(sector.ants);

    const antsToTransfer: { ant: AntEntity, toX: number, toY: number, entrancePos: Vector3 }[] = [];
    const antsToRemoveIds: Set<string> = new Set();

    for (const ant of sector.ants) {
      this.updateAntBehavior(ant, sector);
      
      // Check Boundary Crossing
      const transition = this.checkSectorTransition(ant, sector.coords);
      if (transition) {
          antsToTransfer.push(transition);
          antsToRemoveIds.add(ant.id);
      }
    }

    // Handle Transfers
    if (antsToTransfer.length > 0) {
        // Remove from current
        sector.ants = sector.ants.filter(a => !antsToRemoveIds.has(a.id));
        
        // Add to neighbors
        antsToTransfer.forEach(t => {
            const key = this.getSectorKey(t.toX, t.toY);
            const targetSector = this.sectors.get(key);
            if (targetSector) {
                // UPDATE MEMORY
                // The ant now knows it entered this new sector at `entrancePos`
                t.ant.entryPoint = { ...t.entrancePos };

                // BRIDGE THE GAP
                if (t.ant.carryingFood) {
                    targetSector.pheromones.push({
                        id: this.generateId(),
                        position: { ...t.ant.position },
                        type: 'TO_FOOD',
                        strength: 2.0, // Burst of strength on entry
                        colony: t.ant.colony,
                        createdAt: Date.now()
                    });
                } else {
                    targetSector.pheromones.push({
                        id: this.generateId(),
                        position: { ...t.ant.position },
                        type: 'TO_HOME',
                        strength: 1.0,
                        colony: t.ant.colony,
                        createdAt: Date.now()
                    });
                }
                targetSector.ants.push(t.ant);
            }
        });
    }
  }

  private checkSectorTransition(ant: AntEntity, currentCoords: SectorCoordinates): { ant: AntEntity, toX: number, toY: number, entrancePos: Vector3 } | null {
      // Hysteresis check
      if (Date.now() - ant.lastSectorTransition < 3000) return null;

      let newX = currentCoords.x;
      let newY = currentCoords.y;
      let transitioned = false;
      const offset = 3; 

      // Save the position relative to the NEW sector boundary as the entry point
      let entranceX = ant.position.x;
      let entranceZ = ant.position.z;

      // Check X (East/West)
      if (ant.position.x > SECTOR_BOUNDARY) {
          newX += 1;
          if (newX < GRID_SIZE) {
              ant.position.x = -SECTOR_BOUNDARY + offset;
              transitioned = true;
              entranceX = -SECTOR_BOUNDARY; // The "door" in the new sector
          } else {
              ant.position.x = SECTOR_BOUNDARY - 0.5;
              ant.rotation = Math.PI - ant.rotation; 
          }
      } else if (ant.position.x < -SECTOR_BOUNDARY) {
          newX -= 1;
          if (newX >= 0) {
              ant.position.x = SECTOR_BOUNDARY - offset;
              transitioned = true;
              entranceX = SECTOR_BOUNDARY;
          } else {
              ant.position.x = -SECTOR_BOUNDARY + 0.5;
              ant.rotation = Math.PI - ant.rotation;
          }
      }

      // Check Z (North/South)
      if (ant.position.z > SECTOR_BOUNDARY) {
          newY += 1;
          if (newY < GRID_SIZE) {
              ant.position.z = -SECTOR_BOUNDARY + offset;
              transitioned = true;
              entranceZ = -SECTOR_BOUNDARY;
          } else {
              ant.position.z = SECTOR_BOUNDARY - 0.5;
              ant.rotation = -ant.rotation; 
          }
      } else if (ant.position.z < -SECTOR_BOUNDARY) {
          newY -= 1;
          if (newY >= 0) {
              ant.position.z = SECTOR_BOUNDARY - offset;
              transitioned = true;
              entranceZ = SECTOR_BOUNDARY;
          } else {
              ant.position.z = -SECTOR_BOUNDARY + 0.5;
              ant.rotation = -ant.rotation;
          }
      }

      if (transitioned) {
          ant.targetId = null; 
          ant.lastSectorTransition = Date.now();
          return { 
              ant, 
              toX: newX, 
              toY: newY, 
              entrancePos: { x: entranceX, y: 0, z: entranceZ } 
          };
      }
      return null;
  }

  // --- ANTENNAE SENSOR LOGIC ---

  private getSensorPositions(ant: AntEntity): { left: Vector3, right: Vector3 } {
    return {
        left: {
            x: ant.position.x + Math.cos(ant.rotation + SENSOR_ANGLE) * SENSOR_DIST,
            y: 0,
            z: ant.position.z + Math.sin(ant.rotation + SENSOR_ANGLE) * SENSOR_DIST
        },
        right: {
            x: ant.position.x + Math.cos(ant.rotation - SENSOR_ANGLE) * SENSOR_DIST,
            y: 0,
            z: ant.position.z + Math.sin(ant.rotation - SENSOR_ANGLE) * SENSOR_DIST
        }
    };
  }

  private sensePheromones(pos: Vector3, sector: SectorState, colony: Colony, type: 'TO_FOOD' | 'TO_HOME' | 'PLAYER_MARKER'): number {
      let strength = 0;
      const SENSE_RADIUS_SQ = SENSE_RADIUS * SENSE_RADIUS;

      for (const p of sector.pheromones) {
          if (p.colony === colony && p.type === type) {
             const distSq = (pos.x - p.position.x)**2 + (pos.z - p.position.z)**2;
             if (distSq < SENSE_RADIUS_SQ) {
                 // Inverse linear falloff for smoother gradients
                 const falloff = 1 - (distSq / SENSE_RADIUS_SQ);
                 strength += p.strength * falloff;
             }
          }
      }
      return strength;
  }

  private updateAntBehavior(ant: AntEntity, sector: SectorState) {
      const isWorker = ant.caste === AntCaste.WORKER;
      const speed = isWorker ? ANT_SPEED_WORKER : ANT_SPEED_SOLDIER;
      const nestPos = ant.colony === Colony.PLAYER ? NEST_POSITION_PLAYER : NEST_POSITION_ENEMY;
      
      const isHomeSector = (ant.colony === Colony.PLAYER && sector.coords.x === 0 && sector.coords.y === 0) ||
                           (ant.colony === Colony.ENEMY && sector.coords.x === 2 && sector.coords.y === 2);

      // Biological decay
      ant.hunger -= HUNGER_DECAY;
      if (ant.attackCooldown > 0) ant.attackCooldown--;

      // Refuel Logic
      if (isHomeSector && this.distSq(ant.position, nestPos) < NEST_RADIUS * NEST_RADIUS) {
          ant.hunger = MAX_HUNGER;
      }

      // SURVIVAL INSTINCT
      if (ant.hunger < 30 && ant.state !== AntState.RETURNING && ant.state !== AntState.FIGHTING) {
          ant.state = AntState.RETURNING;
          ant.targetId = null; 
      }

      // --- SENSORS & COMBAT (Immediate Vicinity using SPATIAL GRID) ---
      let enemyTarget: AntEntity | null = null;
      let minEnemyDist = SENSOR_RADIUS * SENSOR_RADIUS;

      // BOIDS: Separation Logic variables
      let sepX = 0;
      let sepZ = 0;
      const separationSq = SEPARATION_RADIUS * SEPARATION_RADIUS;

      // OPTIMIZATION: Use Spatial Grid instead of iterating all ants
      const nearbyAnts = this.getNearbyAnts(ant);

      for (const other of nearbyAnts) {
          if (other.id === ant.id) continue;
          
          const d = this.distSq(ant.position, other.position);

          if (other.colony !== ant.colony) {
              // Enemy Logic
              if (d < minEnemyDist) {
                  minEnemyDist = d;
                  enemyTarget = other;
              }
          } else {
              // Friendly Logic: Separation
              if (d < separationSq) {
                  // Calculate repulsion vector: (Position - OtherPosition)
                  const pushX = ant.position.x - other.position.x;
                  const pushZ = ant.position.z - other.position.z;
                  
                  // Weight by distance (closer = stronger push)
                  // Avoid division by zero by using a small epsilon if needed, but d < 0 check implies d is small
                  const strength = 1.0 - (d / separationSq); 
                  
                  sepX += pushX * strength;
                  sepZ += pushZ * strength;
              }
          }
      }

      // Apply Separation Force directly to position (sliding) before movement logic
      // This prevents stacking without interfering too much with rotation steering
      if (sepX !== 0 || sepZ !== 0) {
          ant.position.x += sepX * SEPARATION_FORCE;
          ant.position.z += sepZ * SEPARATION_FORCE;
      }

      // Combat State Triggers
      if (enemyTarget && minEnemyDist < SENSOR_RADIUS * SENSOR_RADIUS) {
          if (ant.caste === AntCaste.SOLDIER || minEnemyDist < ATTACK_RANGE * ATTACK_RANGE) {
              ant.state = AntState.FIGHTING;
          } else if (ant.caste === AntCaste.WORKER && !ant.carryingFood) {
              ant.state = AntState.FLEEING;
          }
      } else if (ant.state === AntState.FIGHTING || ant.state === AntState.FLEEING) {
          ant.state = ant.carryingFood ? AntState.RETURNING : AntState.FORAGING;
      }

      // --- EXECUTE STATE ---
      if (ant.state === AntState.FIGHTING && enemyTarget) {
          const dx = enemyTarget.position.x - ant.position.x;
          const dz = enemyTarget.position.z - ant.position.z;
          ant.rotation = Math.atan2(dz, dx);
          
          if (minEnemyDist < ATTACK_RANGE * ATTACK_RANGE) {
              if (ant.attackCooldown <= 0) {
                  enemyTarget.health -= ant.attackDamage;
                  ant.attackCooldown = 15;
              }
          } else {
               ant.position.x += Math.cos(ant.rotation) * speed;
               ant.position.z += Math.sin(ant.rotation) * speed;
          }
      }
      else if (ant.state === AntState.FLEEING && enemyTarget) {
          const dx = ant.position.x - enemyTarget.position.x;
          const dz = ant.position.z - enemyTarget.position.z;
          ant.rotation = Math.atan2(dz, dx) + (Math.random() - 0.5);
          ant.position.x += Math.cos(ant.rotation) * speed * 1.5;
          ant.position.z += Math.sin(ant.rotation) * speed * 1.5;
      }
      else if (ant.state === AntState.FORAGING) {
        
        // Drop Breadcrumbs (Weak TO_HOME)
        if (Math.random() < 0.05) { 
            sector.pheromones.push({
                id: this.generateId(),
                position: { ...ant.position },
                type: 'TO_HOME',
                strength: 0.5,
                colony: ant.colony,
                createdAt: Date.now()
            });
        }

        // PLAYER MARKER: Global Attraction (High Priority)
        let foundPlayerMarker = false;
        if (ant.colony === Colony.PLAYER) {
            const sensors = this.getSensorPositions(ant);
            const leftSignal = this.sensePheromones(sensors.left, sector, ant.colony, 'PLAYER_MARKER');
            const rightSignal = this.sensePheromones(sensors.right, sector, ant.colony, 'PLAYER_MARKER');
            
            if (leftSignal > 0 || rightSignal > 0) {
                foundPlayerMarker = true;
                if (leftSignal > rightSignal) ant.rotation += TURN_SPEED * 2;
                else ant.rotation -= TURN_SPEED * 2;
            }
        }

        if (!foundPlayerMarker) {
             if (isWorker) {
                // 1. VISUAL: Find Food nearby
                let targetFood: FoodEntity | null = null;
                let minFoodDist = SENSOR_RADIUS * SENSOR_RADIUS;
                
                for (const food of sector.foods) {
                  const d = this.distSq(ant.position, food.position);
                  if (d < minFoodDist) {
                    minFoodDist = d;
                    targetFood = food;
                  }
                }

                if (targetFood) {
                  const dx = targetFood.position.x - ant.position.x;
                  const dz = targetFood.position.z - ant.position.z;
                  
                  // Simple steering towards visible food
                  const desiredAngle = Math.atan2(dz, dx);
                  const diff = desiredAngle - ant.rotation;
                  const normalizedDiff = Math.atan2(Math.sin(diff), Math.cos(diff)); // Shortest turn
                  ant.rotation += normalizedDiff * 0.2; // Fast turn
                  
                  if (minFoodDist < PICKUP_RADIUS * PICKUP_RADIUS) {
                    ant.state = AntState.RETURNING;
                    ant.carryingFood = true;
                    ant.rotation += Math.PI; // Immediate about-face
                    targetFood.amount -= 1;
                    if (targetFood.amount <= 0) {
                        sector.foods = sector.foods.filter(f => f.id !== targetFood!.id);
                    }
                  }
                } else {
                  // 2. SMELL: Antennae Sensing for TO_FOOD
                  const sensors = this.getSensorPositions(ant);
                  const leftSignal = this.sensePheromones(sensors.left, sector, ant.colony, 'TO_FOOD');
                  const rightSignal = this.sensePheromones(sensors.right, sector, ant.colony, 'TO_FOOD');

                  if (leftSignal > 0.1 || rightSignal > 0.1) {
                      // Steer towards stronger signal
                      if (leftSignal > rightSignal) ant.rotation += TURN_SPEED;
                      else if (rightSignal > leftSignal) ant.rotation -= TURN_SPEED;
                      
                      // Add random jitter based on how similar signals are (uncertainty)
                      ant.rotation += (Math.random() - 0.5) * WANDER_STRENGTH;
                  } else {
                      // 3. WANDER: No trail, explore randomly
                      ant.rotation += (Math.random() - 0.5) * 0.2;
                      
                      // Soft bound checks to turn them back to center if they wander too far
                      if (Math.abs(ant.position.x) > SECTOR_BOUNDARY - 2 || Math.abs(ant.position.z) > SECTOR_BOUNDARY - 2) {
                          const angleToCenter = Math.atan2(-ant.position.z, -ant.position.x);
                          const diff = angleToCenter - ant.rotation;
                          ant.rotation += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.1;
                      }
                  }
                }
            } else {
                // Soldiers wander more efficiently
                ant.rotation += (Math.random() - 0.5) * 0.1;
            }
        }
        ant.position.x += Math.cos(ant.rotation) * speed;
        ant.position.z += Math.sin(ant.rotation) * speed;
      } 
      else if (ant.state === AntState.RETURNING) {
        
        // Drop Strong TO_FOOD trail
        if (Math.random() < 0.15) { // Frequent drops for solid highway
             sector.pheromones.push({
                 id: this.generateId(),
                 position: { ...ant.position },
                 type: 'TO_FOOD',
                 strength: 0.8,
                 colony: ant.colony,
                 createdAt: Date.now()
             });
        }

        let steerOverride = false;

        // PRIORITY 1: Visual Nest
        if (isHomeSector && this.distSq(ant.position, nestPos) < NEST_RADIUS * NEST_RADIUS * 4) {
             const dx = nestPos.x - ant.position.x;
             const dz = nestPos.z - ant.position.z;
             const desiredAngle = Math.atan2(dz, dx);
             const diff = desiredAngle - ant.rotation;
             ant.rotation += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.2;
             steerOverride = true;
        } 
        // PRIORITY 2: Entry Point Memory (Compass)
        else if (ant.entryPoint && this.distSq(ant.position, ant.entryPoint) < SENSOR_RADIUS * SENSOR_RADIUS) {
            const dx = ant.entryPoint.x - ant.position.x;
            const dz = ant.entryPoint.z - ant.position.z;
             const desiredAngle = Math.atan2(dz, dx);
             const diff = desiredAngle - ant.rotation;
             ant.rotation += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.2;
             steerOverride = true;
        }

        if (!steerOverride) {
            // PRIORITY 3: Smell Home (TO_HOME)
            const sensors = this.getSensorPositions(ant);
            const leftSignal = this.sensePheromones(sensors.left, sector, ant.colony, 'TO_HOME');
            const rightSignal = this.sensePheromones(sensors.right, sector, ant.colony, 'TO_HOME');

            if (leftSignal > 0.1 || rightSignal > 0.1) {
                if (leftSignal > rightSignal) ant.rotation += TURN_SPEED;
                else if (rightSignal > leftSignal) ant.rotation -= TURN_SPEED;
            } else {
                // Fallback: Global Compass (If no trail, head generally towards home/entry)
                let targetX = 0, targetZ = 0;
                
                if (ant.entryPoint) {
                    targetX = ant.entryPoint.x;
                    targetZ = ant.entryPoint.z;
                } else if (isHomeSector) {
                    targetX = nestPos.x;
                    targetZ = nestPos.z;
                } else {
                    // Primitive Compass: Just go towards 0,0 roughly
                    // Adjust based on sector
                    if (sector.coords.x > 0) targetX = -35; 
                    else if (sector.coords.x === 0) targetX = ant.position.x;
                    
                    if (sector.coords.y > 0) targetZ = -35;
                    else if (sector.coords.y === 0) targetZ = ant.position.z;
                }

                const dx = targetX - ant.position.x;
                const dz = targetZ - ant.position.z;
                const desiredAngle = Math.atan2(dz, dx);
                const diff = desiredAngle - ant.rotation;
                // Slow steer towards general direction
                ant.rotation += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.05;
                ant.rotation += (Math.random() - 0.5) * 0.1; // Add noise
            }
        }

        // Arrival Check
        if (isHomeSector && this.distSq(ant.position, nestPos) < NEST_RADIUS * NEST_RADIUS) {
          ant.state = AntState.FORAGING; 
          
          if (ant.carryingFood) {
              ant.carryingFood = false;
              if (ant.colony === Colony.PLAYER) {
                  sector.foodInNestPlayer++;
                  this.totalFoodCollected++;
              } else {
                  sector.foodInNestEnemy++;
              }
          }
          ant.rotation += Math.PI; // Turn around to go back out
        }
        
        ant.position.x += Math.cos(ant.rotation) * speed;
        ant.position.z += Math.sin(ant.rotation) * speed;
      }
  }

  // UPDATED BACKGROUND SIMULATION (Keep ants alive)
  private updateBackgroundSector(sector: SectorState) {
      this.processNestLogic(sector);

      sector.ants = sector.ants.filter(ant => {
          ant.hunger -= HUNGER_DECAY;
          
          if (ant.carryingFood) {
               const isHome = (ant.colony === Colony.PLAYER && sector.coords.x === 0 && sector.coords.y === 0) ||
                              (ant.colony === Colony.ENEMY && sector.coords.x === 2 && sector.coords.y === 2);
               if (isHome && Math.random() < 0.01) {
                   ant.carryingFood = false;
                   ant.state = AntState.FORAGING;
                   if (ant.colony === Colony.PLAYER) sector.foodInNestPlayer++;
                   else sector.foodInNestEnemy++;
               }
          } else {
              if (sector.foods.length > 0 && Math.random() < 0.01) {
                  const food = sector.foods[0];
                  ant.carryingFood = true;
                  ant.state = AntState.RETURNING;
                  food.amount--;
                  if (food.amount <= 0) sector.foods.shift();
              }
          }
          if (ant.hunger <= 0) return false;
          return ant.health > 0;
      });
  }

  private processNestLogic(sector: SectorState) {
        if (sector.foodInNestPlayer >= FOOD_TO_SPAWN) {
            sector.foodInNestPlayer -= FOOD_TO_SPAWN;
            const caste = Math.random() > 0.8 ? AntCaste.SOLDIER : AntCaste.WORKER;
            this.spawnAntInSector(sector, Colony.PLAYER, caste, 1);
        }
        
        if (sector.foodInNestEnemy >= FOOD_TO_SPAWN) {
            sector.foodInNestEnemy -= FOOD_TO_SPAWN;
            const caste = Math.random() > 0.7 ? AntCaste.SOLDIER : AntCaste.WORKER;
            this.spawnAntInSector(sector, Colony.ENEMY, caste, 1);
        }
  }

  // --- UTILS ---
  distSq(v1: Vector3, v2: Vector3): number {
    const dx = v1.x - v2.x;
    const dz = v1.z - v2.z;
    return dx * dx + dz * dz;
  }

  getStats(): GameStats {
    let totalAnts = 0;
    let totalSoldiers = 0;
    let totalEnemies = 0;
    
    const sectorStats: GameStats['sectorStats'] = {};

    this.sectors.forEach((sector, key) => {
        let pAnts = 0;
        let eAnts = 0;
        let sAnts = 0;

        // Optimized single-pass stats collection
        for(const a of sector.ants) {
            if (a.colony === Colony.PLAYER) {
                pAnts++;
                if (a.caste === AntCaste.SOLDIER) sAnts++;
            } else {
                eAnts++;
            }
        }

        totalAnts += pAnts;
        totalEnemies += eAnts;
        totalSoldiers += sAnts;

        let danger: 'SAFE' | 'CAUTION' | 'DANGER' = 'SAFE';
        if (eAnts > pAnts) danger = 'DANGER';
        else if (eAnts > 0) danger = 'CAUTION';

        sectorStats[key] = {
            playerAnts: pAnts,
            enemyAnts: eAnts,
            danger
        };
    });

    return {
      antCount: totalAnts,
      soldierCount: totalSoldiers,
      enemyCount: totalEnemies,
      foodInNest: this.getActiveSector().foodInNestPlayer, 
      totalFoodCollected: this.totalFoodCollected,
      dangerLevel: sectorStats[this.getSectorKey(this.currentSectorCoords.x, this.currentSectorCoords.y)].danger,
      currentSector: this.currentSectorCoords,
      sectorStats
    };
  }
}
