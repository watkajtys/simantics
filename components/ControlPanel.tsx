
import React, { useState } from 'react';
import { GameStats } from '../types';
import { Bug, Database, Plus, Leaf, Map as MapIcon, X, MousePointerClick, Activity, Navigation, Radio } from 'lucide-react';

interface ControlPanelProps {
  stats: GameStats;
  aiMessage: string;
  commandMode: boolean;
  onToggleCommand: () => void;
  onSpawnFood: () => void;
  onRefreshReport: () => void;
  onSwitchSector: (x: number, y: number) => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ stats, aiMessage, commandMode, onToggleCommand, onSpawnFood, onRefreshReport, onSwitchSector }) => {
  const [mapOpen, setMapOpen] = useState(false);

  const renderGridMap = () => {
      const grid = [];
      for(let y=2; y>=0; y--) { // Render Top to Bottom
          const row = [];
          for(let x=0; x<3; x++) {
              const key = `${x},${y}`;
              const sectorData = stats.sectorStats?.[key];
              const isCurrent = stats.currentSector.x === x && stats.currentSector.y === y;
              const hasEnemies = sectorData?.enemyAnts > 0;
              const hasPlayer = sectorData?.playerAnts > 0;
              
              let bgColor = "bg-neutral-800";
              if (x===0 && y===0) bgColor = "bg-blue-900/30"; // Home
              if (x===2 && y===2) bgColor = "bg-red-900/30"; // Enemy Base

              row.push(
                  <button 
                    key={key}
                    onClick={() => onSwitchSector(x, y)}
                    className={`
                        w-12 h-12 m-0.5 rounded border relative flex items-center justify-center transition-all
                        ${isCurrent ? 'border-yellow-400 bg-neutral-700 z-10 shadow-[0_0_10px_rgba(250,204,21,0.2)]' : 'border-neutral-700 hover:border-neutral-500'}
                        ${bgColor}
                    `}
                  >
                      <div className="flex gap-0.5 absolute top-1 right-1">
                          {hasPlayer && <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_4px_rgba(59,130,246,1)]" />}
                          {hasEnemies && <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_4px_rgba(239,68,68,1)]" />}
                      </div>
                      <span className="text-[10px] text-neutral-500 font-mono absolute bottom-0.5 left-1 leading-none">{x},{y}</span>
                  </button>
              );
          }
          grid.push(<div key={y} className="flex">{row}</div>);
      }
      return grid;
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 font-sans select-none">
      
      {/* --- TOP BAR --- */}
      <div className="flex justify-between items-start pointer-events-auto w-full max-w-7xl mx-auto">
        
        {/* Top Left: System Stats */}
        <div className="bg-neutral-900/90 text-green-500 p-3 rounded-lg border border-green-900/50 shadow-lg backdrop-blur-md min-w-[200px] flex flex-col gap-2">
          <div className="flex items-center gap-2 border-b border-green-900/50 pb-2 mb-1">
             <Bug className="w-5 h-5 text-green-400" />
             <span className="font-bold tracking-widest text-sm pixel-font">SIMANTICS v2.1</span>
          </div>
          
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono">
            <span className="text-green-700">POPULATION</span>
            <span className="text-right font-bold text-green-300">{stats.antCount}</span>
            
            <span className="text-green-700">BIOMASS</span>
            <span className="text-right font-bold text-green-300">{stats.foodInNest}</span>
            
            <span className="text-green-700">SECTOR</span>
            <span className="text-right font-bold text-yellow-500">[{stats.currentSector.x}, {stats.currentSector.y}]</span>
            
            <span className="text-green-700">ALERT</span>
            <span className={`text-right font-bold ${stats.dangerLevel === 'SAFE' ? 'text-blue-400' : 'text-red-500 animate-pulse'}`}>
                {stats.dangerLevel}
            </span>
          </div>
        </div>

        {/* Top Right: AI Advisor */}
        <div className="bg-amber-950/90 text-amber-200/90 p-3 rounded-lg border border-amber-900/50 shadow-lg backdrop-blur-md max-w-md animate-fade-in group">
          <div className="flex items-center justify-between mb-2 pb-2 border-b border-amber-900/30">
             <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-amber-500">
                <Database className="w-3 h-3" /> Royal Advisor
             </div>
             <button 
                onClick={onRefreshReport}
                className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] bg-amber-900/50 hover:bg-amber-800 px-2 py-0.5 rounded text-amber-300"
             >
                UPDATE
             </button>
          </div>
          <p className="text-sm font-serif italic leading-snug">"{aiMessage}"</p>
        </div>
      </div>

      {/* --- BOTTOM CENTER TOOLBAR --- */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-3 w-full max-w-xl z-20">
        
        {/* Interaction Hint Pill */}
        <div className={`
             text-[10px] uppercase tracking-widest px-4 py-1.5 rounded-full backdrop-blur-md border border-white/5 flex items-center gap-2 shadow-sm transition-colors
             ${commandMode ? 'bg-blue-900/60 text-blue-200 border-blue-500/30' : 'bg-black/60 text-white/60'}
        `}>
            {commandMode ? (
                <>
                    <Activity className="w-3 h-3 text-blue-400 animate-pulse" />
                    <span>Signal Mode Active: Click Terrain to Command</span>
                </>
            ) : (
                <>
                    <MousePointerClick className="w-3 h-3 text-white/40" />
                    <span>Observation Mode</span>
                </>
            )}
        </div>

        {/* Main Controls Dock */}
        <div className="flex items-center gap-1 p-1.5 bg-neutral-900/90 border border-neutral-700/50 rounded-xl backdrop-blur-xl shadow-2xl relative">
            
            {/* Map Popover */}
            {mapOpen && (
              <div className="absolute bottom-full left-0 mb-3 ml-0 bg-neutral-900/95 p-3 rounded-lg border border-purple-500/30 shadow-2xl z-50 animate-in slide-in-from-bottom-2 fade-in duration-200 backdrop-blur-xl">
                  <div className="flex justify-between items-center mb-2 pb-1 border-b border-purple-800/30">
                    <span className="text-[10px] text-purple-400 font-bold tracking-widest">SECTOR NET</span>
                    <button onClick={() => setMapOpen(false)} className="text-purple-500 hover:text-purple-300"><X className="w-3 h-3" /></button>
                  </div>
                  <div className="flex flex-col items-center bg-black/20 p-2 rounded border border-white/5">
                    {renderGridMap()}
                  </div>
              </div>
            )}

            {/* Map Toggle */}
            <button 
                onClick={() => setMapOpen(!mapOpen)}
                className={`
                    h-12 px-4 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all min-w-[70px]
                    ${mapOpen 
                    ? 'bg-purple-600 text-white shadow-[0_0_15px_rgba(147,51,234,0.3)]' 
                    : 'bg-neutral-800 text-purple-400 hover:bg-neutral-700 hover:text-purple-300'}
                `}
            >
                <MapIcon className="w-5 h-5" />
                <span className="text-[9px] font-bold tracking-wider">MAP</span>
            </button>

            <div className="w-px h-8 bg-neutral-800 mx-1"></div>

            {/* Actions */}
            <button 
                onClick={onToggleCommand}
                className={`
                    h-12 px-4 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 min-w-[80px] group
                    ${commandMode 
                    ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.4)]' 
                    : 'bg-blue-900/20 text-blue-400 hover:bg-blue-900/40 border border-blue-900/30'}
                `}
            >
                <Radio className={`w-5 h-5 ${commandMode ? 'animate-pulse' : ''}`} />
                <span className="text-[9px] font-bold tracking-wider">SIGNAL</span>
            </button>
            
            <button 
                onClick={onSpawnFood}
                className="h-12 px-4 bg-emerald-900/20 hover:bg-emerald-900/40 text-emerald-400 hover:text-emerald-300 border border-emerald-900/30 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 min-w-[80px] group"
            >
                <Leaf className="w-5 h-5 group-hover:-rotate-12 transition-transform" />
                <span className="text-[9px] font-bold tracking-wider">FOOD</span>
            </button>

            <div className="w-px h-8 bg-neutral-800 mx-1"></div>

            {/* Decorative Status Indicators */}
            <div className="flex flex-col gap-1 px-2 opacity-50">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                <div className="w-1.5 h-1.5 rounded-full bg-neutral-600" />
                <div className="w-1.5 h-1.5 rounded-full bg-neutral-600" />
            </div>

        </div>
      </div>
    </div>
  );
};

export default ControlPanel;
