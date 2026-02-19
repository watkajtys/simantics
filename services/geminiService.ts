import { GameStats } from "../types";

// Replaced GenAI with a deterministic rule-based advisor to save tokens.

export const generateColonyReport = async (stats: GameStats, recentEvent: string): Promise<string> => {
  // Priority 1: Immediate Danger
  if (stats.dangerLevel === 'DANGER') {
      return "ALERT: Enemy forces outnumber us in this sector! Mobilize soldiers immediately or retreat.";
  }
  
  // Priority 2: Starvation Warning
  if (stats.foodInNest < 5 && stats.antCount > 5) {
      return "CRITICAL: Food stores are empty. The brood is starving. Foraging is our only priority.";
  }

  // Priority 3: Event Commentary
  if (recentEvent && recentEvent.length > 5) {
      return `Update: ${recentEvent}`;
  }

  // Priority 4: Strategic Advice
  if (stats.dangerLevel === 'CAUTION') {
      return "Scouts report enemy movement. Keep the workers close to the nest.";
  }
  
  if (stats.foodInNest > 50) {
      return "The larders are overflowing. It is a good time to expand to new sectors.";
  }

  // Priority 5: Ambient Flavor Text
  const ambientMessages = [
      "The workers are maintaining the pheromone trails efficiently.",
      "Humidity levels in the brood chamber are optimal for egg hatching.",
      "The Queen is pleased with the colony's progress.",
      "Soldiers are patrolling the perimeter.",
      "The hive mind is calm."
  ];
  
  return ambientMessages[Math.floor(Math.random() * ambientMessages.length)];
};

export const consultMyrmecologist = async (query: string, stats: GameStats): Promise<string> => {
    const q = query.toLowerCase();

    // Simple keyword matching database
    if (q.includes("food") || q.includes("eat") || q.includes("hungry")) {
        return "Ants use chemotaxis (following chemical trails) to find food. Workers have a crop (social stomach) to carry food back to the colony.";
    }
    
    if (q.includes("fight") || q.includes("war") || q.includes("red") || q.includes("enemy")) {
        return "Ant warfare is chemical and physical. Soldiers (majors) use enlarged mandibles to crush exoskeletons. Alarm pheromones summon reinforcements.";
    }
    
    if (q.includes("queen")) {
        return "The Queen is the reproductive engine. She can live for decades, while workers only live for months. Without her, the colony dies.";
    }
    
    if (q.includes("die") || q.includes("dead")) {
        return "Dead ants release oleic acid, signaling workers to move the corpse to a midden (graveyard) to prevent infection.";
    }
    
    if (q.includes("help") || q.includes("play")) {
        return "Guide your colony by painting pheromones. Ensure food income exceeds metabolic cost. Expand to new sectors to escape the Red Menace.";
    }

    return "I am observing the colony closely. (AI Uplink Offline: Ask about food, fighting, queens, or death)";
};