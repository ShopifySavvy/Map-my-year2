import React, { useState, useEffect, useRef } from 'react';
import { GoalItem, Theme, User } from './types';
import CollageItem from './components/CollageItem';
import AIGenerator from './components/AIGenerator';
import AuthScreen from './components/AuthScreen';
import HomePage from './components/HomePage';
import { Layout, Type, Image as ImageIcon, Download, LogOut, User as UserIcon, Loader2, Undo, Redo, Layers, Eye, EyeOff, ChevronUp, ChevronDown, Trash2, Menu, GripVertical, ZoomIn, ZoomOut, RotateCw, RotateCcw, AlignLeft, AlignCenter, AlignRight, Palette, Group, Ungroup, Grid, Circle, Heart, Shuffle, Crosshair, LayoutTemplate, PaintBucket, Square, StickyNote, Frame } from 'lucide-react';
import html2canvas from 'html2canvas';

// Helper for UUID since we don't have the library
const generateId = () => Math.random().toString(36).substr(2, 9);

interface CanvasConfig {
  type: 'color' | 'pattern' | 'image';
  value: string; // Hex color, URL, or class
  style?: React.CSSProperties;
}

const backgroundOptions = [
  { id: 'cardboard', name: 'Cardboard', type: 'pattern', value: 'cardboard', style: { backgroundColor: '#f0e6d2', backgroundImage: 'url("https://www.transparenttextures.com/patterns/cardboard.png")' } },
  { id: 'cork', name: 'Cork', type: 'pattern', value: 'cork', style: { backgroundColor: '#e0ccb0', backgroundImage: 'url("https://www.transparenttextures.com/patterns/cork-board.png")' } },
  { id: 'grid', name: 'Grid', type: 'pattern', value: 'grid', style: { backgroundColor: '#f8f9fa', backgroundImage: 'url("https://www.transparenttextures.com/patterns/graphy.png")' } },
  { id: 'dots', name: 'Dots', type: 'pattern', value: 'dots', style: { backgroundColor: '#f1f5f9', backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '20px 20px' } },
  { id: 'solid-white', name: 'Clean', type: 'color', value: '#ffffff', style: { backgroundColor: '#ffffff' } },
  { id: 'solid-pink', name: 'Blush', type: 'color', value: '#fce7f3', style: { backgroundColor: '#fce7f3' } },
  { id: 'solid-blue', name: 'Sky', type: 'color', value: '#e0f2fe', style: { backgroundColor: '#e0f2fe' } },
  { id: 'solid-dark', name: 'Midnight', type: 'color', value: '#111827', style: { backgroundColor: '#111827' } },
];

const cardColors = [
  '#fffdf0', // Yellow (Default)
  '#ffffff', // White
  '#dcfce7', // Green
  '#dbeafe', // Blue
  '#fae8ff', // Purple
  '#ffe4e6', // Pink
  '#ffedd5', // Orange
];

const App: React.FC = () => {
  // User State
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [showAuth, setShowAuth] = useState(false);

  // App State
  const [items, setItems] = useState<GoalItem[]>([]);
  const [maxZIndex, setMaxZIndex] = useState(1);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  
  // Selection State: Now a Set to support multi-select
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

  const [draggedLayerId, setDraggedLayerId] = useState<string | null>(null);
  
  // Canvas Configuration
  const [canvasConfig, setCanvasConfig] = useState<CanvasConfig>(backgroundOptions[0] as CanvasConfig);
  
  // Sidebar State
  const [sidebarTab, setSidebarTab] = useState<'add' | 'templates' | 'style' | 'layers'>('add');

  // History State
  const [history, setHistory] = useState<GoalItem[][]>([[]]);
  const [historyStep, setHistoryStep] = useState(0);

  // Theme is always SCRAPBOOK now
  const theme = Theme.SCRAPBOOK;
  
  // Input State
  const [textInput, setTextInput] = useState('');
  const [activeTab, setActiveTab] = useState<'text' | 'upload' | 'ai'>('text');
  
  // Text Styling State
  const [textFont, setTextFont] = useState('font-marker');
  const [textColor, setTextColor] = useState('#1f2937');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('center');
  
  // Export State
  const [isExporting, setIsExporting] = useState(false);
  const collageRef = useRef<HTMLDivElement>(null);

  // Persistence Effects
  useEffect(() => {
    const session = localStorage.getItem('map_my_year_session');
    if (session) {
      try {
        setUser(JSON.parse(session));
      } catch (e) {
        localStorage.removeItem('map_my_year_session');
      }
    }
    setLoadingAuth(false);
  }, []);

  // Keyboard Shortcuts for Undo/Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid triggering when typing in inputs
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;

      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === 'Escape') {
        setSelectedItemIds(new Set());
      } else if ((e.key === 'Backspace' || e.key === 'Delete') && selectedItemIds.size > 0) {
        handleRemoveSelected();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyStep, history, selectedItemIds]); 

  const handleLogout = () => {
    localStorage.removeItem('map_my_year_session');
    setUser(null);
    setShowAuth(false);
    setItems([]); 
    setHistory([[]]);
    setHistoryStep(0);
  };

  // History Management
  const commitToHistory = (newItems: GoalItem[]) => {
    const newHistory = history.slice(0, historyStep + 1);
    newHistory.push(newItems);
    setHistory(newHistory);
    setHistoryStep(newHistory.length - 1);
    setItems(newItems);
  };

  const undo = () => {
    if (historyStep > 0) {
      const prevStep = historyStep - 1;
      setHistoryStep(prevStep);
      setItems(history[prevStep]);
    }
  };

  const redo = () => {
    if (historyStep < history.length - 1) {
      const nextStep = historyStep + 1;
      setHistoryStep(nextStep);
      setItems(history[nextStep]);
    }
  };

  // Helper to generate random position within a reasonable view area
  const getRandomPosition = () => {
    // Better positioning logic for mobile/desktop
    const isMobile = window.innerWidth < 768;
    const maxX = isMobile ? window.innerWidth * 0.6 : 400;
    const maxY = isMobile ? window.innerHeight * 0.3 : 400;
    
    const x = 50 + Math.random() * maxX; 
    const y = 50 + Math.random() * maxY;
    return { x, y };
  };

  // Layout Logic
  const handleApplyLayout = (type: 'grid' | 'circle' | 'focus' | 'scatter' | 'heart') => {
    if (!collageRef.current) return;
    
    // Get visible area approximation
    const canvasWidth = collageRef.current.clientWidth || 800;
    const canvasHeight = collageRef.current.clientHeight || 600;
    
    // Use a padded center to avoid edges
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;

    // Use current items or generate placeholders if empty
    let targetItems = [...items];
    let isNewItems = false;
    
    if (targetItems.length === 0) {
       isNewItems = true;
       // Ideal counts for templates
       const count = type === 'grid' ? 6 : type === 'circle' ? 6 : type === 'focus' ? 5 : type === 'heart' ? 10 : 5;
       
       for (let i = 0; i < count; i++) {
           targetItems.push({
               id: generateId(),
               type: 'text',
               content: i === 0 && type === 'focus' ? 'MY MAIN GOAL' : `Goal #${i+1}`,
               rotation: 0,
               scale: 1,
               timestamp: Date.now(),
               x: 0, 
               y: 0, 
               zIndex: i + 1,
               name: `Goal ${i+1}`,
               visible: true,
               fontFamily: 'font-marker',
               color: '#1f2937',
               textAlign: 'center',
               backgroundColor: '#fffdf0',
               borderStyle: 'tape'
           });
       }
       setMaxZIndex(prev => prev + count);
    }

    const count = targetItems.length;

    const newItems = targetItems.map((item, index) => {
        let x = 0;
        let y = 0;
        let rotation = 0;
        let scale = item.scale;

        // Reset scale close to 1 for cleaner layout application unless it was manually heavily modified,
        // but for new items set ideal defaults.
        if (isNewItems) scale = 0.9;

        if (type === 'grid') {
            const cols = Math.ceil(Math.sqrt(count));
            // Ensure reasonable width
            const displayCols = Math.min(cols, 4); 
            const gap = 240; 
            
            const col = index % displayCols;
            const row = Math.floor(index / displayCols);
            
            // Center the grid block
            const gridWidth = (displayCols - 1) * gap;
            // Rows height
            const totalRows = Math.ceil(count / displayCols);
            const gridHeight = (totalRows - 1) * gap;

            const startX = centerX - gridWidth / 2;
            const startY = centerY - gridHeight / 2;
            
            x = startX + col * gap - 125; 
            y = startY + row * gap - 75;  
            rotation = (Math.random() * 6) - 3; 
        } 
        else if (type === 'circle') {
             const radius = Math.min(canvasWidth, canvasHeight) * 0.3;
             const angle = (index / count) * 2 * Math.PI;
             x = centerX + radius * Math.cos(angle) - 125;
             y = centerY + radius * Math.sin(angle) - 75;
             rotation = (angle * (180 / Math.PI)) + 90; 
             if (rotation > 90 && rotation < 270) rotation += 180;
             scale = 0.8;
        } 
        else if (type === 'focus') {
             if (index === 0) {
                 // Center item
                 x = centerX - 125;
                 y = centerY - 75;
                 scale = 1.4;
                 rotation = 0;
             } else {
                 // Surrounding
                 const surroundingCount = count - 1;
                 const radius = 320;
                 const angle = ((index - 1) / surroundingCount) * 2 * Math.PI;
                 x = centerX + radius * Math.cos(angle) - 125;
                 y = centerY + radius * Math.sin(angle) - 75;
                 scale = 0.75;
                 rotation = (Math.random() * 10) - 5;
             }
        } 
        else if (type === 'scatter') {
             // Random placement within safe area
             const safeW = canvasWidth * 0.6;
             const safeH = canvasHeight * 0.6;
             x = centerX - safeW/2 + Math.random() * safeW - 125;
             y = centerY - safeH/2 + Math.random() * safeH - 75;
             rotation = (Math.random() * 60) - 30;
             scale = 0.7 + Math.random() * 0.5;
        } 
        else if (type === 'heart') {
             // Parametric Heart
             const t = (index / count) * 2 * Math.PI;
             const s = 15; 
             
             const hx = 16 * Math.pow(Math.sin(t), 3);
             const hy = -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t));
             
             x = centerX + (hx * s) - 125;
             y = centerY + (hy * s) - 75 - 50; 
             rotation = (Math.random() * 10) - 5;
             scale = 0.75;
        }

        return { ...item, x, y, rotation, scale };
    });

    commitToHistory(newItems);
    if (isNewItems) {
        setSelectedItemIds(new Set(newItems.map(i => i.id)));
    }
  };

  // Selection Logic
  const handleSelect = (id: string, multi: boolean) => {
    setSelectedItemIds(prev => {
      const newSet = new Set(multi ? prev : []);
      if (multi && newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const clearSelection = () => {
    setSelectedItemIds(new Set());
  };

  // Grouping Logic
  const handleGroupItems = () => {
    const selectedItems = items.filter(i => selectedItemIds.has(i.id));
    if (selectedItems.length < 2) return;

    // Calculate bounding box top-left
    const minX = Math.min(...selectedItems.map(i => i.x));
    const minY = Math.min(...selectedItems.map(i => i.y));
    
    // Create group item
    const groupId = generateId();
    const groupItem: GoalItem = {
      id: groupId,
      type: 'group',
      content: 'Group', // Placeholder
      x: minX,
      y: minY,
      width: 0, 
      height: 0,
      scale: 1,
      rotation: 0,
      zIndex: maxZIndex + 1,
      name: `Group ${items.length + 1}`,
      visible: true,
      timestamp: Date.now(),
      children: selectedItems.map(item => ({
        ...item,
        // Convert to relative coordinates
        x: item.x - minX,
        y: item.y - minY,
      }))
    };

    setMaxZIndex(prev => prev + 1);

    // Remove original items and add group
    const remainingItems = items.filter(i => !selectedItemIds.has(i.id));
    const newItems = [...remainingItems, groupItem];

    commitToHistory(newItems);
    setSelectedItemIds(new Set([groupId]));
  };

  const handleUngroupItems = () => {
    if (selectedItemIds.size !== 1) return;
    const groupId = Array.from(selectedItemIds)[0];
    const groupItem = items.find(i => i.id === groupId);
    
    if (!groupItem || groupItem.type !== 'group' || !groupItem.children) return;

    // Calculate world coordinates for children
    const groupRad = (groupItem.rotation * Math.PI) / 180;
    const cos = Math.cos(groupRad);
    const sin = Math.sin(groupRad);

    const releasedChildren = groupItem.children.map(child => {
      const childScale = child.scale * groupItem.scale;
      const childRotation = child.rotation + groupItem.rotation;
      const rx = child.x * groupItem.scale;
      const ry = child.y * groupItem.scale;
      const rotatedX = rx * cos - ry * sin;
      const rotatedY = rx * sin + ry * cos;

      return {
        ...child,
        x: groupItem.x + rotatedX,
        y: groupItem.y + rotatedY,
        scale: childScale,
        rotation: childRotation,
        zIndex: maxZIndex + 1 
      };
    });

    setMaxZIndex(prev => prev + 1);

    const remainingItems = items.filter(i => i.id !== groupId);
    const newItems = [...remainingItems, ...releasedChildren];

    commitToHistory(newItems);
    setSelectedItemIds(new Set(releasedChildren.map(c => c.id)));
  };


  // Add Text Goal
  const handleAddText = () => {
    if (!textInput.trim()) return;
    const { x, y } = getRandomPosition();
    const id = generateId();
    const newItem: GoalItem = {
      id,
      type: 'text',
      content: textInput,
      rotation: (Math.random() * 10) - 5,
      scale: 1,
      timestamp: Date.now(),
      x,
      y,
      zIndex: maxZIndex + 1,
      name: `Text ${items.length + 1}`,
      visible: true,
      fontFamily: textFont,
      color: textColor,
      textAlign: textAlign,
      backgroundColor: '#fffdf0',
      borderStyle: 'tape'
    };
    setMaxZIndex(prev => prev + 1);
    
    const newItems = [newItem, ...items];
    commitToHistory(newItems);
    setTextInput('');
    setSelectedItemIds(new Set([id]));
  };

  // Add Image Upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const { x, y } = getRandomPosition();
        const id = generateId();
        const newItem: GoalItem = {
          id,
          type: 'image',
          content: reader.result as string,
          rotation: (Math.random() * 24) - 12, 
          scale: 0.85 + (Math.random() * 0.3),
          timestamp: Date.now(),
          x,
          y,
          zIndex: maxZIndex + 1,
          name: `Image ${items.length + 1}`,
          visible: true,
          borderStyle: 'polaroid'
        };
        setMaxZIndex(prev => prev + 1);
        
        const newItems = [newItem, ...items];
        commitToHistory(newItems);
        setSelectedItemIds(new Set([id]));
      };
      reader.readAsDataURL(file);
    }
  };

  // Add AI Image
  const handleAIImageGenerated = (imageUrl: string) => {
    const { x, y } = getRandomPosition();
    const id = generateId();
    const newItem: GoalItem = {
      id,
      type: 'ai-image',
      content: imageUrl,
      rotation: (Math.random() * 24) - 12, 
      scale: 0.85 + (Math.random() * 0.3),
      timestamp: Date.now(),
      x,
      y,
      zIndex: maxZIndex + 1,
      name: `AI Dream ${items.length + 1}`,
      visible: true,
      borderStyle: 'polaroid'
    };
    setMaxZIndex(prev => prev + 1);
    
    const newItems = [newItem, ...items];
    commitToHistory(newItems);
    setSelectedItemIds(new Set([id]));
  };

  const handleRemoveItem = (id: string) => {
    const newItems = items.filter(item => item.id !== id);
    commitToHistory(newItems);
    if (selectedItemIds.has(id)) {
      const newSet = new Set(selectedItemIds);
      newSet.delete(id);
      setSelectedItemIds(newSet);
    }
  };

  const handleRemoveSelected = () => {
    const newItems = items.filter(item => !selectedItemIds.has(item.id));
    commitToHistory(newItems);
    setSelectedItemIds(new Set());
  };

  const handleUpdatePosition = (id: string, x: number, y: number) => {
    const updatedItems = items.map(item => 
      item.id === id ? { ...item, x, y } : item
    );

    const currentHistoryState = history[historyStep];
    const oldItem = currentHistoryState.find(i => i.id === id);
    const newItem = updatedItems.find(i => i.id === id);

    if (!oldItem || !newItem || oldItem.x !== newItem.x || oldItem.y !== newItem.y || oldItem.zIndex !== newItem.zIndex) {
      commitToHistory(updatedItems);
    }
  };

  const handleRotateItem = (id: string, newRotation: number) => {
    const updatedItems = items.map(item => 
      item.id === id ? { ...item, rotation: newRotation } : item
    );
    commitToHistory(updatedItems);
  };

  const handleScaleItem = (id: string, newScale: number) => {
    const clampedScale = Math.max(0.5, Math.min(3, newScale));
    const updatedItems = items.map(item => 
      item.id === id ? { ...item, scale: clampedScale } : item
    );
    commitToHistory(updatedItems);
  };
  
  const handleTextAlignItem = (id: string, align: 'left' | 'center' | 'right') => {
    const updatedItems = items.map(item => 
      item.id === id ? { ...item, textAlign: align } : item
    );
    commitToHistory(updatedItems);
  };

  const handleItemStyleChange = (id: string, updates: Partial<GoalItem>) => {
    const updatedItems = items.map(item => 
      item.id === id ? { ...item, ...updates } : item
    );
    commitToHistory(updatedItems);
  };

  const handleDragStart = (id: string) => {
     // No-op for now
  };

  const handleExport = async () => {
    if (!collageRef.current || items.length === 0) return;
    
    // Deselect everything for clean export
    const previousSelection = new Set(selectedItemIds);
    setSelectedItemIds(new Set());

    setIsExporting(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 200));
      const canvas = await html2canvas(collageRef.current, {
        useCORS: true,
        scale: 2, 
        backgroundColor: canvasConfig.style?.backgroundColor || '#f0e6d2',
        logging: false,
      });

      const image = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = image;
      link.download = `map-my-year-${new Date().toISOString().split('T')[0]}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export your collage. Please try again.");
    } finally {
      setIsExporting(false);
      setSelectedItemIds(previousSelection);
    }
  };

  // Layer Panel Functions
  const handleToggleVisibility = (id: string) => {
    const updatedItems = items.map(item => 
      item.id === id ? { ...item, visible: !item.visible } : item
    );
    commitToHistory(updatedItems);
  };

  const handleRenameItem = (id: string, newName: string) => {
    const updatedItems = items.map(item => 
      item.id === id ? { ...item, name: newName } : item
    );
    setItems(updatedItems);
  };

  const handleRenameCommit = () => {
    commitToHistory(items);
  };

  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    const sortedItems = [...items].sort((a, b) => a.zIndex - b.zIndex);
    const currentIndex = sortedItems.findIndex(i => i.id === id);

    if (currentIndex === -1) return;

    let targetIndex = -1;
    if (direction === 'up' && currentIndex < sortedItems.length - 1) {
      targetIndex = currentIndex + 1;
    } else if (direction === 'down' && currentIndex > 0) {
      targetIndex = currentIndex - 1;
    }

    if (targetIndex !== -1) {
      const itemA = sortedItems[currentIndex];
      const itemB = sortedItems[targetIndex];
      const zIndexA = itemA.zIndex;
      const zIndexB = itemB.zIndex;

      const updatedItems = items.map(item => {
        if (item.id === itemA.id) return { ...item, zIndex: zIndexB };
        if (item.id === itemB.id) return { ...item, zIndex: zIndexA };
        return item;
      });

      commitToHistory(updatedItems);
    }
  };

  const handleLayerDragStart = (e: React.DragEvent<HTMLDivElement>, id: string) => {
    setDraggedLayerId(id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleLayerDragOver = (e: React.DragEvent<HTMLLIElement>, index: number) => {
    e.preventDefault(); 
    e.dataTransfer.dropEffect = "move";
  };

  const handleLayerDrop = (e: React.DragEvent<HTMLLIElement>, targetIndex: number) => {
    e.preventDefault();
    if (!draggedLayerId) return;

    // Source of truth for visual order
    const sortedItems = [...items].sort((a, b) => b.zIndex - a.zIndex);
    const sourceIndex = sortedItems.findIndex(item => item.id === draggedLayerId);
    
    if (sourceIndex === targetIndex) {
      setDraggedLayerId(null);
      return;
    }

    // Move item in the array
    const newSortedItems = [...sortedItems];
    const [movedItem] = newSortedItems.splice(sourceIndex, 1);
    newSortedItems.splice(targetIndex, 0, movedItem);

    // Re-assign zIndex
    const total = newSortedItems.length;
    const reorderedItems = newSortedItems.map((item, index) => ({
      ...item,
      zIndex: total - index
    }));

    setMaxZIndex(total);
    commitToHistory(reorderedItems);
    setDraggedLayerId(null);
  };

  const layerItems = [...items].sort((a, b) => b.zIndex - a.zIndex);
  
  const selectionCount = selectedItemIds.size;
  const singleSelectedId = selectionCount === 1 ? Array.from(selectedItemIds)[0] : null;
  const singleSelectedItem = singleSelectedId ? items.find(i => i.id === singleSelectedId) : null;
  const isGroupSelected = singleSelectedItem?.type === 'group';

  if (loadingAuth) {
    return <div className="flex items-center justify-center h-screen bg-[#f0e6d2]">Loading...</div>;
  }

  if (!user) {
    if (showAuth) {
      return <AuthScreen onLogin={setUser} onBack={() => setShowAuth(false)} />;
    }
    return <HomePage onGetStarted={() => setShowAuth(true)} />;
  }

  const colors = [
    '#1f2937', // Dark Gray
    '#dc2626', // Red
    '#ea580c', // Orange
    '#f59e0b', // Amber
    '#16a34a', // Green
    '#2563eb', // Blue
    '#7c3aed', // Violet
    '#db2777', // Pink
  ];

  return (
    <div className="flex flex-col md:flex-row h-screen w-full overflow-hidden bg-gray-100">
      
      {/* Sidebar Controls - Bottom on mobile, Left on Desktop */}
      <div className="w-full md:w-96 flex-shrink-0 flex flex-col shadow-[0_-5px_25px_rgba(0,0,0,0.1)] md:shadow-xl z-20 bg-white md:border-r border-t md:border-t-0 border-gray-200 text-gray-900 h-[45vh] md:h-full order-2 md:order-1 transition-all rounded-t-3xl md:rounded-none">
        
        {/* Header - Desktop Only */}
        <div className="hidden md:block p-6 border-b border-gray-200/10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight font-sans">
                Map-My-Year
              </h1>
              <p className="text-xs opacity-60 mt-1 flex items-center gap-1">
                <UserIcon className="w-3 h-3" /> {user.username}
              </p>
            </div>
            <button 
              onClick={handleLogout}
              className="p-2 rounded-full hover:bg-gray-200/20 transition-colors"
              title="Log Out"
            >
              <LogOut className="w-5 h-5 opacity-70" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-200 sticky top-0 bg-white z-10 rounded-t-3xl md:rounded-none">
          <button 
            onClick={() => setSidebarTab('add')}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${sidebarTab === 'add' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            Add Goals
          </button>
           <button 
            onClick={() => setSidebarTab('templates')}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${sidebarTab === 'templates' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            Templates
          </button>
          <button 
            onClick={() => setSidebarTab('style')}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${sidebarTab === 'style' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            Design
          </button>
          <button 
            onClick={() => setSidebarTab('layers')}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${sidebarTab === 'layers' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            Layers ({items.length})
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto bg-gray-50/50 pb-4 md:pb-0">
          
          {/* Add Goal Tab */}
          {sidebarTab === 'add' && (
            <div className="p-6 space-y-6 md:space-y-8 animate-in fade-in slide-in-from-left-4 duration-300">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider opacity-50 mb-3 block flex items-center gap-2">
                  <Layout className="w-3 h-3" /> Create New
                </label>
                <div className="flex p-1 rounded-lg mb-4 border bg-gray-100/50 border-gray-200">
                  <button onClick={() => setActiveTab('text')} className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${activeTab === 'text' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>Text</button>
                  <button onClick={() => setActiveTab('upload')} className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${activeTab === 'upload' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>Upload</button>
                  <button onClick={() => setActiveTab('ai')} className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${activeTab === 'ai' ? 'bg-white shadow text-purple-600' : 'text-purple-400/70 hover:text-purple-500'}`}>AI</button>
                </div>

                <div className="animate-in fade-in duration-300">
                  {activeTab === 'text' && (
                    <div className="space-y-3">
                      <textarea 
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder="E.g. Learn to play guitar..." 
                        className={`w-full p-4 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-gray-900/10 focus:border-gray-400 outline-none h-24 resize-none bg-white placeholder:text-gray-400 transition-all shadow-sm hover:border-gray-300 ${textFont}`}
                        style={{ color: textColor, textAlign: textAlign }}
                      />

                      {/* Text Customization Controls */}
                      <div className="bg-white p-3 rounded-xl border border-gray-200 space-y-3">
                        {/* Fonts */}
                        <div className="flex gap-2">
                          <button 
                            onClick={() => setTextFont('font-sans')}
                            className={`flex-1 py-1.5 text-xs rounded border transition-all font-sans ${textFont === 'font-sans' ? 'border-gray-900 bg-gray-50 font-bold' : 'border-gray-200 hover:border-gray-400'}`}
                          >
                            Sans
                          </button>
                          <button 
                            onClick={() => setTextFont('font-marker')}
                            className={`flex-1 py-1.5 text-xs rounded border transition-all font-marker ${textFont === 'font-marker' ? 'border-gray-900 bg-gray-50 font-bold' : 'border-gray-200 hover:border-gray-400'}`}
                          >
                            Marker
                          </button>
                          <button 
                            onClick={() => setTextFont('font-cyber')}
                            className={`flex-1 py-1.5 text-xs rounded border transition-all font-cyber ${textFont === 'font-cyber' ? 'border-gray-900 bg-gray-50 font-bold' : 'border-gray-200 hover:border-gray-400'}`}
                          >
                            Cyber
                          </button>
                        </div>

                        <div className="flex items-center justify-between">
                          {/* Colors */}
                          <div className="flex gap-1.5">
                            {colors.map(c => (
                              <button
                                key={c}
                                onClick={() => setTextColor(c)}
                                className={`w-5 h-5 rounded-full border border-gray-200 transition-transform hover:scale-110 ${textColor === c ? 'ring-2 ring-offset-1 ring-gray-400 scale-110' : ''}`}
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                          
                          {/* Alignment */}
                          <div className="flex bg-gray-100 rounded-lg p-0.5">
                             <button onClick={() => setTextAlign('left')} className={`p-1.5 rounded-md transition-all ${textAlign === 'left' ? 'bg-white shadow text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}>
                               <AlignLeft className="w-3.5 h-3.5" />
                             </button>
                             <button onClick={() => setTextAlign('center')} className={`p-1.5 rounded-md transition-all ${textAlign === 'center' ? 'bg-white shadow text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}>
                               <AlignCenter className="w-3.5 h-3.5" />
                             </button>
                             <button onClick={() => setTextAlign('right')} className={`p-1.5 rounded-md transition-all ${textAlign === 'right' ? 'bg-white shadow text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}>
                               <AlignRight className="w-3.5 h-3.5" />
                             </button>
                          </div>
                        </div>
                      </div>

                      <button 
                        onClick={handleAddText}
                        disabled={!textInput.trim()}
                        className="w-full py-2.5 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed bg-gray-900 text-white hover:bg-gray-800 shadow-sm active:scale-[0.98] transition-transform"
                      >
                        Add to Collage
                      </button>
                    </div>
                  )}

                  {activeTab === 'upload' && (
                    <div className="border-2 border-dashed rounded-lg p-6 md:p-8 text-center transition-colors relative border-gray-300 hover:bg-gray-50 bg-transparent">
                      <input 
                        type="file" 
                        accept="image/*"
                        capture="environment" 
                        onChange={handleImageUpload}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <ImageIcon className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm font-medium text-gray-500">Tap to upload</p>
                      <p className="text-xs text-gray-400 mt-1">or take a photo</p>
                    </div>
                  )}

                  {activeTab === 'ai' && (
                    <AIGenerator 
                      onGenerate={handleAIImageGenerated}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Templates Tab */}
          {sidebarTab === 'templates' && (
            <div className="p-6 space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
              <div>
                  <label className="text-xs font-bold uppercase tracking-wider opacity-50 mb-3 block flex items-center gap-2">
                      <LayoutTemplate className="w-3 h-3" /> Layouts
                  </label>
                  <p className="text-xs text-gray-500 mb-4">
                      Select a template to arrange your goals. If your board is empty, we'll create placeholders for you.
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={() => handleApplyLayout('grid')} 
                        className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-900 hover:shadow-md transition-all gap-2 group"
                      >
                          <Grid className="w-6 h-6 text-gray-400 group-hover:text-gray-900" /> 
                          <span className="text-xs font-medium">Grid</span>
                      </button>
                      <button 
                        onClick={() => handleApplyLayout('circle')} 
                        className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-900 hover:shadow-md transition-all gap-2 group"
                      >
                          <Circle className="w-6 h-6 text-gray-400 group-hover:text-gray-900" /> 
                          <span className="text-xs font-medium">Circle</span>
                      </button>
                       <button 
                        onClick={() => handleApplyLayout('heart')} 
                        className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-900 hover:shadow-md transition-all gap-2 group"
                      >
                          <Heart className="w-6 h-6 text-gray-400 group-hover:text-gray-900" /> 
                          <span className="text-xs font-medium">Heart</span>
                      </button>
                       <button 
                        onClick={() => handleApplyLayout('focus')} 
                        className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-900 hover:shadow-md transition-all gap-2 group"
                      >
                          <Crosshair className="w-6 h-6 text-gray-400 group-hover:text-gray-900" /> 
                          <span className="text-xs font-medium">Focus</span>
                      </button>
                      <button 
                        onClick={() => handleApplyLayout('scatter')} 
                        className="flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-900 hover:shadow-md transition-all gap-2 group col-span-2"
                      >
                          <Shuffle className="w-6 h-6 text-gray-400 group-hover:text-gray-900" /> 
                          <span className="text-xs font-medium">Scatter</span>
                      </button>
                  </div>
              </div>
            </div>
          )}

          {/* Design Tab (New) */}
          {sidebarTab === 'style' && (
             <div className="p-6 space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
               <div>
                  <label className="text-xs font-bold uppercase tracking-wider opacity-50 mb-3 block flex items-center gap-2">
                      <Palette className="w-3 h-3" /> Canvas Background
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {backgroundOptions.map(bg => (
                      <button
                        key={bg.id}
                        onClick={() => setCanvasConfig(bg as CanvasConfig)}
                        className={`group relative aspect-video rounded-xl overflow-hidden border-2 transition-all ${canvasConfig.value === bg.value ? 'border-gray-900 ring-2 ring-gray-200' : 'border-gray-200 hover:border-gray-400'}`}
                      >
                        <div className="absolute inset-0" style={bg.style}></div>
                        <div className="absolute inset-x-0 bottom-0 p-2 bg-white/90 backdrop-blur-sm text-[10px] font-medium text-center">
                          {bg.name}
                        </div>
                      </button>
                    ))}
                  </div>
               </div>
             </div>
          )}

          {/* Layers Tab */}
          {sidebarTab === 'layers' && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-300">
               {layerItems.length === 0 ? (
                 <div className="p-8 text-center text-gray-400">
                   <Layers className="w-8 h-8 mx-auto mb-2 opacity-50" />
                   <p className="text-sm">No layers yet. Add some goals!</p>
                 </div>
               ) : (
                 <ul className="divide-y divide-gray-100">
                   {layerItems.map((item, index) => (
                     <li 
                      key={item.id} 
                      className={`transition-colors p-3 flex items-center gap-3 group border-b border-transparent ${selectedItemIds.has(item.id) ? 'bg-blue-50' : 'bg-white hover:bg-gray-50'} ${draggedLayerId === item.id ? 'opacity-50 border-blue-500 border-2 border-dashed' : ''}`}
                      onClick={() => handleSelect(item.id, false)}
                      onDragOver={(e) => handleLayerDragOver(e, index)}
                      onDrop={(e) => handleLayerDrop(e, index)}
                     >
                       <div 
                        className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 p-1"
                        draggable
                        onDragStart={(e) => handleLayerDragStart(e, item.id)}
                       >
                         <GripVertical className="w-4 h-4" />
                       </div>

                       <button 
                         onClick={(e) => { e.stopPropagation(); handleToggleVisibility(item.id); }}
                         className="text-gray-400 hover:text-gray-700 transition-colors p-1"
                         title={item.visible ? "Hide" : "Show"}
                       >
                         {item.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                       </button>
                       
                       <div className="w-8 h-8 rounded bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
                         {item.type === 'text' ? (
                           <Type className="w-4 h-4 text-gray-400" />
                         ) : item.type === 'group' ? (
                           <Group className="w-4 h-4 text-blue-500" />
                         ) : (
                           <img src={item.content} alt="" className="w-full h-full object-cover" />
                         )}
                       </div>

                       <input 
                         type="text"
                         value={item.name || ''}
                         onChange={(e) => handleRenameItem(item.id, e.target.value)}
                         onBlur={handleRenameCommit}
                         onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                         onClick={(e) => e.stopPropagation()}
                         className="flex-1 bg-transparent border-none text-sm font-medium text-gray-700 focus:ring-0 px-0 min-w-0"
                       />

                       <div className="flex items-center gap-1">
                         <button 
                           onClick={(e) => { e.stopPropagation(); handleMoveLayer(item.id, 'up'); }}
                           disabled={index === 0}
                           className="p-1 text-gray-400 hover:text-gray-800 disabled:opacity-30 disabled:hover:text-gray-400 hidden group-hover:block md:group-hover:block"
                           title="Bring Forward"
                         >
                           <ChevronUp className="w-4 h-4" />
                         </button>
                         <button 
                           onClick={(e) => { e.stopPropagation(); handleMoveLayer(item.id, 'down'); }}
                           disabled={index === items.length - 1}
                           className="p-1 text-gray-400 hover:text-gray-800 disabled:opacity-30 disabled:hover:text-gray-400 hidden group-hover:block md:group-hover:block"
                           title="Send Backward"
                         >
                           <ChevronDown className="w-4 h-4" />
                         </button>
                         <button 
                            onClick={(e) => { e.stopPropagation(); handleRemoveItem(item.id); }}
                            className="p-1 text-red-300 hover:text-red-500 ml-1"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                       </div>
                     </li>
                   ))}
                 </ul>
               )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200/10">
          <button 
            onClick={handleExport}
            disabled={isExporting || items.length === 0}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border font-medium text-sm transition-all border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm active:scale-[0.98]"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {isExporting ? 'Exporting...' : 'Export Collage'}
          </button>
        </div>
      </div>

      {/* Main Canvas Area */}
      <div 
        className="flex-1 overflow-hidden relative order-1 md:order-2 touch-none select-none transition-all duration-500"
        style={canvasConfig.style}
        onClick={clearSelection}
      >
        
        {/* Mobile Header Overlay */}
        <div className="md:hidden absolute top-0 left-0 right-0 p-4 flex justify-between items-start z-50 pointer-events-none">
          <div className="bg-white/80 backdrop-blur-md rounded-lg p-2 shadow-sm pointer-events-auto">
             <h1 className="text-lg font-bold tracking-tight font-sans text-gray-900">Map-My-Year</h1>
          </div>
          <div className="flex gap-2 pointer-events-auto">
             <button 
              onClick={handleLogout}
              className="p-2 bg-white/80 backdrop-blur-md rounded-lg shadow-sm text-gray-700"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Desktop Undo/Redo */}
        <div className="absolute top-4 right-4 z-40 flex gap-2 pointer-events-none md:pointer-events-auto">
          <div className="pointer-events-auto flex gap-2">
            <button 
              onClick={(e) => { e.stopPropagation(); undo(); }}
              disabled={historyStep === 0}
              className="p-2 bg-white rounded-lg shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 transition-all border border-gray-200"
              title="Undo"
            >
              <Undo className="w-5 h-5" />
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); redo(); }}
              disabled={historyStep === history.length - 1}
              className="p-2 bg-white rounded-lg shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 transition-all border border-gray-200"
              title="Redo"
            >
              <Redo className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div 
          ref={collageRef}
          className="h-full w-full relative p-4"
        >
          {items.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center opacity-40 pointer-events-none">
              <div className="w-24 h-24 rounded-full border-4 border-dashed mb-4 flex items-center justify-center border-gray-300 text-gray-400">
                <Type className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-medium mb-2 text-gray-500">Your canvas is empty</h3>
              <p className="max-w-xs text-gray-400">Use the panel below to start building your vision board.</p>
            </div>
          ) : (
            items.map((item) => (
              <CollageItem 
                key={item.id} 
                item={item} 
                theme={theme} 
                isSelected={selectedItemIds.has(item.id)}
                onSelect={handleSelect}
                onDragStop={handleUpdatePosition}
                onDragStart={handleDragStart} 
              />
            ))
          )}
        </div>

        {/* Contextual Toolbar for Selected Items */}
        {selectionCount > 0 && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 p-2 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200 animate-in slide-in-from-bottom-10 fade-in duration-300">
            
            {/* Multi-selection Actions */}
            {selectionCount > 1 && (
               <div className="flex items-center gap-1 pr-2 border-r border-gray-200">
                 <button 
                   onClick={(e) => { e.stopPropagation(); handleGroupItems(); }}
                   className="p-2.5 rounded-xl hover:bg-blue-50 text-blue-600 active:scale-95 transition-all flex items-center gap-2 text-sm font-medium px-3"
                   title="Group Selected Items"
                 >
                   <Group className="w-5 h-5" /> Group ({selectionCount})
                 </button>
               </div>
            )}

            {/* Group specific actions */}
            {isGroupSelected && selectionCount === 1 && (
              <div className="flex items-center gap-1 pr-2 border-r border-gray-200">
                 <button 
                   onClick={(e) => { e.stopPropagation(); handleUngroupItems(); }}
                   className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all flex items-center gap-2 text-sm font-medium px-3"
                   title="Ungroup"
                 >
                   <Ungroup className="w-5 h-5" /> Ungroup
                 </button>
              </div>
            )}

            {/* Item Styling Controls */}
            {singleSelectedItem && (
              <div className="flex items-center gap-1 pr-2 border-r border-gray-200">
                 {/* Card Color for Text */}
                 {singleSelectedItem.type === 'text' && (
                   <div className="flex items-center gap-1">
                      {cardColors.map(c => (
                        <button
                          key={c}
                          onClick={(e) => { e.stopPropagation(); handleItemStyleChange(singleSelectedItem.id, { backgroundColor: c }); }}
                          className={`w-6 h-6 rounded-full border border-gray-200 shadow-sm ${singleSelectedItem.backgroundColor === c ? 'ring-2 ring-blue-400 ring-offset-1 scale-110' : ''}`}
                          style={{ backgroundColor: c }}
                          title="Card Color"
                        />
                      ))}
                   </div>
                 )}

                 {/* Border Styles for Images/Text */}
                 <div className="flex items-center gap-1 ml-2 pl-2 border-l border-gray-100">
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleItemStyleChange(singleSelectedItem.id, { borderStyle: 'tape' }); }}
                      className={`p-2 rounded-lg hover:bg-gray-100 text-gray-500 ${singleSelectedItem.borderStyle === 'tape' || !singleSelectedItem.borderStyle ? 'bg-gray-100 text-gray-900' : ''}`}
                      title="Tape Style"
                    >
                      <StickyNote className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleItemStyleChange(singleSelectedItem.id, { borderStyle: 'polaroid' }); }}
                      className={`p-2 rounded-lg hover:bg-gray-100 text-gray-500 ${singleSelectedItem.borderStyle === 'polaroid' ? 'bg-gray-100 text-gray-900' : ''}`}
                      title="Polaroid Style"
                    >
                      <Frame className="w-4 h-4" />
                    </button>
                     <button 
                      onClick={(e) => { e.stopPropagation(); handleItemStyleChange(singleSelectedItem.id, { borderStyle: 'none' }); }}
                      className={`p-2 rounded-lg hover:bg-gray-100 text-gray-500 ${singleSelectedItem.borderStyle === 'none' ? 'bg-gray-100 text-gray-900' : ''}`}
                      title="No Border"
                    >
                      <Square className="w-4 h-4" />
                    </button>
                 </div>
              </div>
            )}

            {/* Text Alignment Controls */}
            {singleSelectedItem && singleSelectedItem.type === 'text' && (
              <div className="flex items-center gap-1 pr-2 border-r border-gray-200">
                <button 
                  onClick={(e) => { e.stopPropagation(); handleTextAlignItem(singleSelectedItem.id, 'left'); }}
                  className={`p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all ${singleSelectedItem.textAlign === 'left' ? 'bg-gray-200 text-gray-900' : ''}`}
                  title="Align Left"
                >
                  <AlignLeft className="w-5 h-5" />
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); handleTextAlignItem(singleSelectedItem.id, 'center'); }}
                  className={`p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all ${(!singleSelectedItem.textAlign || singleSelectedItem.textAlign === 'center') ? 'bg-gray-200 text-gray-900' : ''}`}
                  title="Align Center"
                >
                  <AlignCenter className="w-5 h-5" />
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); handleTextAlignItem(singleSelectedItem.id, 'right'); }}
                  className={`p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all ${singleSelectedItem.textAlign === 'right' ? 'bg-gray-200 text-gray-900' : ''}`}
                  title="Align Right"
                >
                  <AlignRight className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Single Selection Transform Controls (Scale/Rotate) */}
            {selectionCount === 1 && (
              <>
                <div className="flex items-center gap-1 pr-2 border-r border-gray-200">
                  <button 
                    onClick={(e) => { e.stopPropagation(); if(singleSelectedItem) handleScaleItem(singleSelectedItem.id, singleSelectedItem.scale - 0.1); }}
                    className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); if(singleSelectedItem) handleScaleItem(singleSelectedItem.id, singleSelectedItem.scale + 0.1); }}
                    className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-1 pr-2 border-r border-gray-200">
                  <button 
                    onClick={(e) => { e.stopPropagation(); if(singleSelectedItem) handleRotateItem(singleSelectedItem.id, singleSelectedItem.rotation - 15); }}
                    className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all"
                    title="Rotate Left"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); if(singleSelectedItem) handleRotateItem(singleSelectedItem.id, singleSelectedItem.rotation + 15); }}
                    className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-700 active:scale-95 transition-all"
                    title="Rotate Right"
                  >
                    <RotateCw className="w-5 h-5" />
                  </button>
                </div>
              </>
            )}

            <button 
              onClick={(e) => { e.stopPropagation(); handleRemoveSelected(); }}
              className="p-2.5 rounded-xl hover:bg-red-50 text-red-500 active:scale-95 transition-all"
              title="Delete"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        )}

      </div>

    </div>
  );
};

export default App;