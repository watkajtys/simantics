
# SimAntics 2.0: The Red Menace Update
**Design Specification for Systemic Evolution**

## Core Philosophy
Shift from a "Sandbox Spawner" to a "Biological Factory Simulation". The player manages flows (Food -> Eggs -> Ants) and territory, rather than individual units.

---

## 1. The Biological Loop (The "Factorio" Layer)
The colony is now a self-sustaining engine.
*   **The Queen:** The central production unit. She consumes **Food** to produce **Eggs**.
*   **Cost:** 1 New Ant = 10 Food.
*   **Upkeep:** Every ant burns **Hunger** over time.
    *   Hunger > 0: Ant performs tasks.
    *   Hunger = 0: Ant dies (starvation).
*   **Failure State:** If the colony runs out of food, the population collapses, reducing gathering capacity, leading to a death spiral (Game Over).

## 2. Castes (Specialization)
Ants are no longer generic.
*   **Workers (90% of spawn):**
    *   Fast movement.
    *   Can carry food.
    *   Low Health, Low Attack.
    *   *Role:* Logistics and Economy.
*   **Soldiers (10% of spawn):**
    *   Large, slow.
    *   **Cannot** carry food.
    *   High Health, High Attack.
    *   *Role:* Territory control and defense.

## 3. The Antagonist: The Red Colony
A mirror of the player's colony located on the opposite side of the map.
*   **Behavior:** They forage for the same food sources as the player.
*   **Territoriality:**
    *   If a Red Ant sees a Black Ant, it attacks.
    *   Soldiers aggressively hunt enemies.
*   **The Threat:** If Red Ants steal all the food, the Player's colony starves.

## 4. Interaction: Pheromones (The "RTS" Layer)
The player does not directly control ants (except in Hero Mode). The player paints **Intent** on the terrain.
*   **Green Pheromone (Gather):** Increases the "attractiveness" of an area for Workers.
*   **Red Pheromone (Combat):** Summons Soldiers to a location; overrides Worker foraging (triggers flee or swarm behavior).
*   **Decay:** Pheromones fade over time, requiring active management.

## 5. Technical Architecture
*   **Entities:** Now possess `health`, `maxHealth`, `colony` (ID), and `caste`.
*   **Simulation Loop:**
    1.  Decay Pheromones.
    2.  Tick Hunger/Health.
    3.  Resolve Combat (Distance checks).
    4.  Run AI State Machines (Forage/Return/Fight).
    5.  Queen Production Check.

---

## Future Enhancements (Roadmap)

### 6. Social Biology: Trophallaxis (Food Sharing)
*   **Concept:** Ants should not starve individually if the colony has food.
*   **Behavior:** If a `FORAGING` ant is starving (< 20% hunger) and meets a `RETURNING` ant (carrying food), they initiate a transfer.
*   **Visual:** Ants pause face-to-face for 1-2s.
*   **Outcome:** Extends effective foraging range.

### 7. Advanced Pheromones & Signals
*   **Dynamic Strength:** Trail strength proportional to food source quality (pile size).
*   **Alarm Pheromones:** Released on death/damage.
    *   Workers: Flee from gradient center.
    *   Soldiers: Move towards gradient center.
    *   High volatility (fast evaporation).

### 8. Swarm Combat (Lanchester's Laws)
*   **Flanking Bonus:** Damage multiplier applied when multiple ants attack a single target (e.g., 1.5x for 2v1).
*   **Focus Fire:** Ants prioritize targets already under attack within range to quickly eliminate threats.

### 9. Movement: Separation (Boids Logic)
*   **Problem:** Ants stack into a single point on trails.
*   **Solution:** Apply a repulsion vector when ants of the same colony are within `0.5` units.
*   **Result:** Emergent "lanes" on highways and natural spacing in clusters.

### 10. Abstracted Background Warfare
*   **Problem:** Background sectors are static.
*   **Solution:** Calculate "Combat Power" (Count * Attack) for each side in background sectors.
*   **Attrition:** Remove ants from the weaker side deterministically.
*   **Strategy:** Losing a sector off-screen has real consequences (loss of territory).

### 11. The Corpse Mechanic (Necrophoresis)
*   **Object:** Dead ants become `CORPSE` objects.
*   **Task:** Workers prioritize picking up corpses.
*   **Destination:** Dump corpses in a "Midden" (graveyard) far from the nest entrance to prevent "infection" (stat penalty).
