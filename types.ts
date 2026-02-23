
export interface Question {
  pregunta: string;
  opciones: string[];
  correcta: string;
  id?: string;
  respuesta_correcta?: string;
  question?: string;
  options?: string[];
  answer?: string;
  is_flagged?: boolean;
  status?: 'correct' | 'incorrect' | 'unanswered' | 'answered'; // Added 'answered' for Exam Mode
  selected_answer?: string | null;
  imageUrl?: string; // New field for web images embedded in the question
}

export interface Test {
  id: string;
  title: string;
  folder: string;
  questions: Question[];
  createdAt: number;
  sourceContent?: string;
  contextImages?: string[]; // Arrays of Base64 strings for attached visual context
}

export interface User {
  email: string;
  lastLogin: number;
  provider: 'local' | 'google' | 'microsoft';
  accessToken?: string;
  photoUrl?: string;
}

export type ViewType = 'selector' | 'quiz' | 'editor' | 'store';

export interface AppState {
  tests: Test[];
  currentTest: Test | null;
  currentView: ViewType;
  theme: 'light' | 'dark';
  user: User | null;
}

export type AccessoryType = 'hat' | 'glasses' | 'item';

export interface Accessory {
  id: string;
  name: string;
  type: AccessoryType;
  price: number;
  icon: string; 
}

export interface GamificationState {
  coins: number;
  inventory: string[]; // List of owned Accessory IDs
  equipped: {
    hat?: string;
    glasses?: string;
    item?: string;
  };
}
