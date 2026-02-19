import React, { useEffect, useState, useRef, useCallback } from 'react';
import GameCanvas from './components/GameCanvas';
import ControlPanel from './components/ControlPanel';
import { SimulationEngine } from './components/SimulationEngine';
import { GameStats, Colony, AntCaste } from './types';
import { generateColonyReport } from './services/geminiService';

const App = () => {
  // Initialize simulation engine ONCE
  const engineRef = useRef<SimulationEngine>(new SimulationEngine());
  
  // State for UI
  const [stats, setStats] = useState<GameStats>({
    antCount: 0,
    soldierCount: 0,
    enemyCount: 0,
    foodInNest: 0,
    totalFoodCollected: 0,
    dangerLevel: 'SAFE',
    currentSector: { x: 0, y: 0 },
    sectorStats: {}
  });
  
  const [aiMessage, setAiMessage] = useState("We have established the primary nest in Sector 0,0. The surrounding sectors are wild.");
  const [commandMode, setCommandMode] = useState(false);

  // UI Update Loop (Polled)
  // Physics is now driven by GameCanvas -> useFrame
  useEffect(() => {
    const interval = setInterval(() => {
      const currentStats = engineRef.current.getStats();
      setStats(prev => {
          // Throttled update: only update if something visually relevant changed
          // We always update if sector changed
          if (prev.currentSector.x !== currentStats.currentSector.x || 
              prev.currentSector.y !== currentStats.currentSector.y ||
              prev.antCount !== currentStats.antCount ||
              Math.abs(prev.foodInNest - currentStats.foodInNest) > 0.5 ||
              prev.dangerLevel !== currentStats.dangerLevel) {
              return currentStats;
          }
          return prev;
      });
    }, 200); // 5 FPS UI updates is plenty

    return () => clearInterval(interval);
  }, []);

  // Periodic AI Report
  useEffect(() => {
    const timer = setInterval(() => {
       fetchAiReport();
    }, 60000); 
    return () => clearInterval(timer);
  }, []);

  const fetchAiReport = async () => {
      const report = await generateColonyReport(engineRef.current.getStats(), "Routine sector scan complete.");
      setAiMessage(report);
  };

  const handleSpawnFood = () => {
      engineRef.current.spawnRandomFood();
      generateColonyReport(engineRef.current.getStats(), "Food discovered in local sector.").then(setAiMessage);
  };

  const handleSwitchSector = (x: number, y: number) => {
      engineRef.current.switchSector(x, y);
      // Force immediate update of stats to reflect new sector
      setStats(engineRef.current.getStats());
  };

  return (
    <div className={`w-full h-screen bg-neutral-900 relative overflow-hidden selection:bg-green-500 selection:text-white ${commandMode ? 'cursor-crosshair' : 'cursor-default'}`}>
      {/* 3D Scene Layer */}
      <div className="absolute inset-0 z-0">
        <GameCanvas 
            engine={engineRef.current} 
            commandMode={commandMode}
        />
      </div>

      {/* HUD Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        <ControlPanel 
            stats={stats} 
            aiMessage={aiMessage}
            commandMode={commandMode}
            onToggleCommand={() => setCommandMode(!commandMode)}
            onSpawnFood={handleSpawnFood}
            onRefreshReport={fetchAiReport}
            onSwitchSector={handleSwitchSector}
        />
      </div>
    </div>
  );
};

export default App;