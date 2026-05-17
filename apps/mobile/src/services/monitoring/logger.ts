import AsyncStorage from '@react-native-async-storage/async-storage';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  category: string;
  message: string;
  data?: any;
}

export class Logger {
  private static instance: Logger;
  private logs: LogEntry[] = [];
  private currentLevel: LogLevel = LogLevel.INFO;
  private maxLogs: number = 1000;

  private constructor() {
    this.loadLogs();
  }

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  setLevel(level: LogLevel) {
    this.currentLevel = level;
  }

  private async loadLogs() {
    try {
      const stored = await AsyncStorage.getItem('logs');
      if (stored) {
        this.logs = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load logs', error);
    }
  }

  private async saveLogs() {
    try {
      // Keep only last maxLogs entries
      const logsToSave = this.logs.slice(-this.maxLogs);
      await AsyncStorage.setItem('logs', JSON.stringify(logsToSave));
    } catch (error) {
      console.error('Failed to save logs', error);
    }
  }

  private log(level: LogLevel, category: string, message: string, data?: any) {
    if (level < this.currentLevel) return;

    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      category,
      message,
      data,
    };

    this.logs.push(entry);
    this.saveLogs();

    // Also log to console
    const levelName = LogLevel[level];
    const prefix = `[${category}] ${levelName}:`;
    
    if (data) {
      console.log(prefix, message, data);
    } else {
      console.log(prefix, message);
    }
  }

  debug(message: string, data?: any, category: string = 'DEBUG') {
    this.log(LogLevel.DEBUG, category, message, data);
  }

  info(message: string, data?: any, category: string = 'INFO') {
    this.log(LogLevel.INFO, category, message, data);
  }

  warn(message: string, data?: any, category: string = 'WARN') {
    this.log(LogLevel.WARN, category, message, data);
  }

  error(message: string, data?: any, category: string = 'ERROR') {
    this.log(LogLevel.ERROR, category, message, data);
  }

  getLogs(level?: LogLevel, category?: string): LogEntry[] {
    return this.logs.filter(log => {
      if (level !== undefined && log.level < level) return false;
      if (category && log.category !== category) return false;
      return true;
    });
  }

  getRecentLogs(count: number = 100): LogEntry[] {
    return this.logs.slice(-count);
  }

  clearLogs() {
    this.logs = [];
    AsyncStorage.removeItem('logs');
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}
