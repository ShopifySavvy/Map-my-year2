export type GoalType = 'text' | 'image' | 'ai-image' | 'group';

export interface GoalItem {
  id: string;
  type: GoalType;
  content: string; // Text content or Image URL (base64)
  rotation: number; // For scrapbook feel
  scale: number;
  timestamp: number;
  x: number;
  y: number;
  zIndex: number;
  name: string;
  visible: boolean;
  // Text Styling
  fontFamily?: string;
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  // Card Styling
  backgroundColor?: string; // For text note background
  borderStyle?: 'none' | 'polaroid' | 'tape' | 'minimal';
  // Group Properties
  children?: GoalItem[];
  width?: number;
  height?: number;
}

export enum Theme {
  SCRAPBOOK = 'Scrapbook',
}

export interface User {
  username: string;
  email: string;
}