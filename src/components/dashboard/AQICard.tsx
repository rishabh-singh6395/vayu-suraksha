import { cn } from "@/lib/utils";
import { Wind, Droplets, Thermometer } from "lucide-react";

interface AQICardProps {
  aqi: number;
  location: string;
  temperature?: number;
  humidity?: number;
  pm25?: number;
  className?: string;
}

function getAQIStatus(aqi: number) {
  if (aqi <= 50) return { label: "Good", color: "aqi-good", textColor: "text-aqi-good" };
  if (aqi <= 100) return { label: "Moderate", color: "aqi-moderate", textColor: "text-aqi-moderate" };
  if (aqi <= 150) return { label: "Unhealthy for Sensitive", color: "aqi-unhealthy-sensitive", textColor: "text-aqi-unhealthy-sensitive" };
  if (aqi <= 200) return { label: "Unhealthy", color: "aqi-unhealthy", textColor: "text-aqi-unhealthy" };
  if (aqi <= 300) return { label: "Very Unhealthy", color: "aqi-very-unhealthy", textColor: "text-aqi-very-unhealthy" };
  return { label: "Hazardous", color: "aqi-hazardous", textColor: "text-aqi-hazardous" };
}

export function AQICard({ aqi, location, temperature, humidity, pm25, className }: AQICardProps) {
  const status = getAQIStatus(aqi);

  return (
    <div className={cn(
      "relative overflow-hidden rounded-2xl bg-card shadow-card hover-lift p-6",
      className
    )}>
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-secondary/5" />
      
      <div className="relative">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-sm text-muted-foreground">Air Quality Index</p>
            <h3 className="font-display font-semibold text-lg">{location}</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className={cn(
                "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
                status.color
              )} />
              <span className={cn("relative inline-flex rounded-full h-3 w-3", status.color)} />
            </span>
            <span className="text-xs font-medium text-muted-foreground">Live</span>
          </div>
        </div>

        {/* AQI Value */}
        <div className="flex items-end gap-4 mb-6">
          <div className={cn("text-6xl font-display font-bold", status.textColor)}>
            {aqi}
          </div>
          <div className="pb-2">
            <span className={cn(
              "px-3 py-1 rounded-full text-sm font-medium",
              status.color
            )}>
              {status.label}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {pm25 !== undefined && (
            <div className="flex items-center gap-2">
              <Wind className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">PM2.5</p>
                <p className="font-semibold">{pm25} µg/m³</p>
              </div>
            </div>
          )}
          {temperature !== undefined && (
            <div className="flex items-center gap-2">
              <Thermometer className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Temp</p>
                <p className="font-semibold">{temperature}°C</p>
              </div>
            </div>
          )}
          {humidity !== undefined && (
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Humidity</p>
                <p className="font-semibold">{humidity}%</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
