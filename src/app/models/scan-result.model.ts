export interface ScanResult {
  id: string;
  typeName: string;
  value: string;
  isUrl: boolean;
  timestamp: Date;
  polygon: Point[];
}

export interface Point {
  x: number;
  y: number;
}
