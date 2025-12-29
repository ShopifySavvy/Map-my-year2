import React, { useRef, useState } from 'react';
import { GoalItem, Theme } from '../types';
import Draggable, { DraggableData, DraggableEvent } from 'react-draggable';
import { RotateCw, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface CollageItemProps {
  item: GoalItem;
  theme: Theme;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onDragStop: (id: string, x: number, y: number) => void;
  onDragStart: (id: string) => void;
  onRotate: (id: string, rotation: number) => void;
  onScale: (id: string, scale: number) => void;
}

const CollageItem: React.FC<CollageItemProps> = ({ 
  item, 
  theme, 
  isSelected,
  onSelect,
  onRemove, 
  onDragStop, 
  onDragStart, 
  onRotate, 
  onScale 
}) => {
  const nodeRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!item.visible) return null;

  const handleStart = (e: DraggableEvent) => {
    // Select on drag start
    onSelect(item.id);
    setIsDragging(true);
    onDragStart(item.id);
  };

  const handleStop = (e: DraggableEvent, data: DraggableData) => {
    setIsDragging(false);
    onDragStop(item.id, data.x, data.y);
  };

  // Determine frame style classes
  const getFrameStyles = () => {
    const base = `transition-all duration-300 ease-out group select-none touch-none ${
      isDragging || isSelected
        ? 'ring-2 ring-blue-400/50 z-50' 
        : 'hover:shadow-xl'
    }`;

    // Default to 'tape' if undefined for backward compatibility
    const style = item.borderStyle || 'tape';

    switch (style) {
      case 'polaroid':
        return `${base} bg-white p-3 pb-12 shadow-lg`;
      case 'minimal':
        return `${base} border-4 border-white shadow-md`;
      case 'none':
        return `${base} shadow-none`;
      case 'tape':
      default:
        return `${base} bg-white p-3 shadow-lg`;
    }
  };

  const frameClasses = getFrameStyles();
  const showTape = (item.borderStyle || 'tape') === 'tape';

  // Card Background Color for Text
  const cardBgColor = item.backgroundColor || '#fffdf0';

  const styles = {
    image: "rounded-sm filter pointer-events-none select-none", 
    textContainer: "shadow-inner relative overflow-hidden",
    text: "text-xl leading-relaxed select-none w-full break-words whitespace-pre-wrap", 
  };

  return (
    <Draggable
      nodeRef={nodeRef}
      defaultPosition={{ x: item.x, y: item.y }}
      onStart={handleStart}
      onStop={handleStop}
      cancel=".no-drag"
    >
      <div 
        ref={nodeRef}
        className="absolute cursor-move touch-none"
        style={{ 
          zIndex: item.zIndex,
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(item.id);
        }}
      >
        {/* User Transforms (Rotation + Scale) */}
        <div 
          style={{ 
            transform: `rotate(${item.rotation}deg) scale(${item.scale})`,
            transition: 'transform 0.1s ease-out'
          }}
          className="origin-center"
        >
          {/* Visual Wrapper */}
          <div className={`${frameClasses} ${isDragging ? 'scale-105' : 'hover:scale-[1.02]'}`}>
              {/* Scrapbook specific decoration (Tape) */}
              {showTape && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-8 bg-yellow-200/50 rotate-1 backdrop-blur-[1px] shadow-sm z-20 pointer-events-none transform -skew-y-1"></div>
              )}

              {/* Content */}
              {item.type === 'text' ? (
                <div 
                  className={`min-h-[150px] w-[250px] flex items-center justify-center ${styles.textContainer} border border-black/5`}
                  style={{ backgroundColor: cardBgColor }}
                >
                  <p 
                    className={`${styles.text} ${item.fontFamily || 'font-marker'}`}
                    style={{ 
                      color: item.color || '#1f2937',
                      textAlign: (item.textAlign as any) || 'center'
                    }}
                  >
                    {item.content}
                  </p>
                </div>
              ) : item.type === 'group' && item.children ? (
                <div className="relative min-w-[200px] min-h-[200px]">
                  {item.children.map(child => (
                     <div key={child.id} style={{
                         position: 'absolute',
                         left: child.x,
                         top: child.y,
                         transform: `rotate(${child.rotation}deg) scale(${child.scale})`,
                         zIndex: child.zIndex
                     }}>
                         {child.type === 'text' ? (
                             <div 
                              className={`${styles.textContainer} p-4 shadow-sm min-w-[150px]`}
                              style={{ backgroundColor: child.backgroundColor || '#fffdf0' }}
                             >
                                 <p className={`${styles.text} ${child.fontFamily || 'font-marker'}`} style={{ color: child.color, textAlign: child.textAlign as any, fontSize: '1rem' }}>{child.content}</p>
                             </div>
                         ) : (
                             <img src={child.content} alt="Group item" className={`${styles.image} shadow-sm w-[150px]`} />
                         )}
                     </div>
                  ))}
                </div>
              ) : (
                <div className="relative w-[250px]">
                  <img 
                    src={item.content} 
                    alt="Goal" 
                    className={`w-full h-auto object-cover ${styles.image} ${item.borderStyle === 'polaroid' ? 'grayscale-[0.1] contrast-110' : ''}`} 
                  />
                </div>
              )}
          </div>
        </div>
      </div>
    </Draggable>
  );
};

export default CollageItem;