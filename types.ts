export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface VisualizerData {
  inputVolume: number;
  outputVolume: number;
}

export interface Task {
  id: string;
  title: string;
  date: string;
  time: string;
  endTime?: string;
  completed: boolean;
  type?: 'task' | 'event';
  eventType?: string;
  colorId?: string;
  source?: string;
  description?: string;
}

export interface GoogleEvent {
  id: string;
  summary: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  eventType?: string;
  colorId?: string;
  source?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  color: string;
  date: string;
  time: string;
}

declare global {
  interface Window {
    electron: {
      authenticate: () => Promise<boolean>;
      openExternal: (url: string) => Promise<void>;
      onDeepLinkAuth: (callback: (token: string) => void) => void;
    };
  }
}