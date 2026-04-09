import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { MapPin, RefreshCw, Wind, Droplets, Thermometer, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { subscribeToAirQualityReadings } from "@/integrations/firebase/firestore";
import type { AirQualityReading } from "@/integrations/firebase/firestore";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface AQIReading {
  id: string;
  location_name: string;
  latitude: number;
  longitude: number;
  aqi: number;
  pm25: number | null;
  pm10: number | null;
  temperature: number | null;
  humidity: number | null;
  recorded_at: string;
}

function getAQIStatus(aqi: number) {
  if (aqi <= 50) return { label: "Good", color: "bg-aqi-good", textColor: "text-aqi-good", advice: "Air quality is satisfactory." };
  if (aqi <= 100) return { label: "Moderate", color: "bg-aqi-moderate", textColor: "text-aqi-moderate", advice: "Acceptable quality. Sensitive groups should limit outdoor exertion." };
  if (aqi <= 150) return { label: "Unhealthy for Sensitive", color: "bg-aqi-unhealthy-sensitive", textColor: "text-aqi-unhealthy-sensitive", advice: "Sensitive groups may experience health effects." };
  if (aqi <= 200) return { label: "Unhealthy", color: "bg-aqi-unhealthy", textColor: "text-aqi-unhealthy", advice: "Everyone may begin to experience health effects." };
  if (aqi <= 300) return { label: "Very Unhealthy", color: "bg-aqi-very-unhealthy", textColor: "text-aqi-very-unhealthy", advice: "Health warnings. Avoid outdoor activities." };
  return { label: "Hazardous", color: "bg-aqi-hazardous", textColor: "text-aqi-hazardous", advice: "Health alert! Stay indoors." };
}

// Mock cities with AQI data
const mockCities = [
  { name: "New Delhi, India", lat: 28.6139, lng: 77.209, aqi: 156, pm25: 89, pm10: 142, temp: 32, humidity: 45 },
  { name: "Mumbai, India", lat: 19.076, lng: 72.8777, aqi: 98, pm25: 45, pm10: 78, temp: 30, humidity: 78 },
  { name: "Bengaluru, India", lat: 12.9716, lng: 77.5946, aqi: 72, pm25: 28, pm10: 52, temp: 26, humidity: 65 },
  { name: "Chennai, India", lat: 13.0827, lng: 80.2707, aqi: 85, pm25: 38, pm10: 65, temp: 33, humidity: 72 },
  { name: "Kolkata, India", lat: 22.5726, lng: 88.3639, aqi: 124, pm25: 62, pm10: 98, temp: 31, humidity: 82 },
  { name: "Hyderabad, India", lat: 17.385, lng: 78.4867, aqi: 68, pm25: 25, pm10: 48, temp: 29, humidity: 55 },
];

export default function RealtimeMonitor() {
  const [readings, setReadings] = useState<AQIReading[]>([]);
  const [selectedCity, setSelectedCity] = useState<AQIReading | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Initialize with mock data
    const mockReadings: AQIReading[] = mockCities.map((city, index) => ({
      id: `mock-${index}`,
      location_name: city.name,
      latitude: city.lat,
      longitude: city.lng,
      aqi: city.aqi + Math.floor(Math.random() * 20 - 10), // Add some variance
      pm25: city.pm25,
      pm10: city.pm10,
      temperature: city.temp,
      humidity: city.humidity,
      recorded_at: new Date().toISOString(),
    }));
    setReadings(mockReadings);
    setSelectedCity(mockReadings[0]);

    // Set up Firestore realtime subscription
    const unsubscribe = subscribeToAirQualityReadings((firestoreReadings) => {
      if (firestoreReadings.length > 0) {
        setReadings((prev) => {
          const newReadings = [...firestoreReadings, ...prev];
          // Deduplicate by id, keep latest
          const seen = new Set<string>();
          return newReadings.filter((r) => {
            if (seen.has(r.id)) return false;
            seen.add(r.id);
            return true;
          }).slice(0, 20);
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const getUserLocation = () => {
    setLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          toast.success("Location detected!");
          setLoading(false);
        },
        (error) => {
          toast.error("Could not get your location");
          console.error(error);
          setLoading(false);
        }
      );
    } else {
      toast.error("Geolocation is not supported by your browser");
      setLoading(false);
    }
  };

  const refreshData = () => {
    setLoading(true);
    // Simulate refresh with variance
    setTimeout(() => {
      const updated = readings.map((r) => ({
        ...r,
        aqi: Math.max(0, r.aqi + Math.floor(Math.random() * 20 - 10)),
        recorded_at: new Date().toISOString(),
      }));
      setReadings(updated);
      if (selectedCity) {
        const updatedSelected = updated.find((r) => r.id === selectedCity.id);
        if (updatedSelected) setSelectedCity(updatedSelected);
      }
      toast.success("Data refreshed!");
      setLoading(false);
    }, 1000);
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold">Realtime Monitor</h1>
            <p className="text-muted-foreground mt-1">
              Live air quality monitoring across cities
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={getUserLocation}
              disabled={loading}
            >
              <MapPin className="h-4 w-4 mr-2" />
              My Location
            </Button>
            <Button onClick={refreshData} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </div>

        {/* User location indicator */}
        {userLocation && (
          <div className="bg-primary/10 rounded-xl p-4 flex items-center gap-3">
            <MapPin className="h-5 w-5 text-primary" />
            <div>
              <p className="font-medium">Your Location Detected</p>
              <p className="text-sm text-muted-foreground">
                Lat: {userLocation.lat.toFixed(4)}, Lng: {userLocation.lng.toFixed(4)}
              </p>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* City List */}
          <div className="lg:col-span-1 space-y-3">
            <h2 className="font-display font-semibold text-lg mb-4">Monitored Cities</h2>
            {readings.map((reading) => {
              const status = getAQIStatus(reading.aqi);
              return (
                <button
                  key={reading.id}
                  onClick={() => setSelectedCity(reading)}
                  className={cn(
                    "w-full text-left p-4 rounded-xl transition-all",
                    "bg-card shadow-sm hover:shadow-md",
                    selectedCity?.id === reading.id && "ring-2 ring-primary"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn("w-3 h-3 rounded-full", status.color)} />
                      <div>
                        <p className="font-medium">{reading.location_name}</p>
                        <p className="text-xs text-muted-foreground">{status.label}</p>
                      </div>
                    </div>
                    <span className={cn("font-display font-bold text-2xl", status.textColor)}>
                      {reading.aqi}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected City Details */}
          <div className="lg:col-span-2">
            {selectedCity ? (
              <Card className="p-6 space-y-6">
                {(() => {
                  const status = getAQIStatus(selectedCity.aqi);
                  return (
                    <>
                      <div className="flex items-start justify-between">
                        <div>
                          <h2 className="font-display text-2xl font-bold">
                            {selectedCity.location_name}
                          </h2>
                          <p className="text-sm text-muted-foreground">
                            Last updated: {new Date(selectedCity.recorded_at).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="relative flex h-3 w-3">
                            <span className={cn(
                              "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
                              status.color
                            )} />
                            <span className={cn("relative inline-flex rounded-full h-3 w-3", status.color)} />
                          </span>
                          <span className="text-sm font-medium">Live</span>
                        </div>
                      </div>

                      {/* AQI Display */}
                      <div className="flex items-center gap-6">
                        <div className={cn(
                          "w-32 h-32 rounded-2xl flex flex-col items-center justify-center",
                          status.color
                        )}>
                          <span className="font-display text-5xl font-bold text-white">
                            {selectedCity.aqi}
                          </span>
                          <span className="text-white/80 text-sm">AQI</span>
                        </div>
                        <div className="flex-1">
                          <h3 className={cn("font-display text-2xl font-bold", status.textColor)}>
                            {status.label}
                          </h3>
                          <p className="text-muted-foreground mt-2">{status.advice}</p>
                        </div>
                      </div>

                      {/* AQI Scale */}
                      <div>
                        <h4 className="font-medium mb-3">AQI Scale</h4>
                        <div className="h-4 rounded-full bg-gradient-aqi relative">
                          <div
                            className="absolute top-1/2 -translate-y-1/2 w-4 h-6 bg-white border-2 border-foreground rounded shadow-md"
                            style={{ left: `${Math.min((selectedCity.aqi / 500) * 100, 100)}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground mt-1">
                          <span>0</span>
                          <span>Good</span>
                          <span>Moderate</span>
                          <span>Unhealthy</span>
                          <span>Very Unhealthy</span>
                          <span>500</span>
                        </div>
                      </div>

                      {/* Details Grid */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-muted/50 rounded-xl p-4">
                          <div className="flex items-center gap-2 text-muted-foreground mb-1">
                            <Wind className="h-4 w-4" />
                            <span className="text-sm">PM2.5</span>
                          </div>
                          <p className="font-display font-bold text-xl">
                            {selectedCity.pm25 ?? "N/A"} <span className="text-sm font-normal">µg/m³</span>
                          </p>
                        </div>
                        <div className="bg-muted/50 rounded-xl p-4">
                          <div className="flex items-center gap-2 text-muted-foreground mb-1">
                            <Wind className="h-4 w-4" />
                            <span className="text-sm">PM10</span>
                          </div>
                          <p className="font-display font-bold text-xl">
                            {selectedCity.pm10 ?? "N/A"} <span className="text-sm font-normal">µg/m³</span>
                          </p>
                        </div>
                        <div className="bg-muted/50 rounded-xl p-4">
                          <div className="flex items-center gap-2 text-muted-foreground mb-1">
                            <Thermometer className="h-4 w-4" />
                            <span className="text-sm">Temperature</span>
                          </div>
                          <p className="font-display font-bold text-xl">
                            {selectedCity.temperature ?? "N/A"}°C
                          </p>
                        </div>
                        <div className="bg-muted/50 rounded-xl p-4">
                          <div className="flex items-center gap-2 text-muted-foreground mb-1">
                            <Droplets className="h-4 w-4" />
                            <span className="text-sm">Humidity</span>
                          </div>
                          <p className="font-display font-bold text-xl">
                            {selectedCity.humidity ?? "N/A"}%
                          </p>
                        </div>
                      </div>

                      {/* Health Advisory */}
                      {selectedCity.aqi > 100 && (
                        <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-4 flex items-start gap-3">
                          <AlertTriangle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                          <div>
                            <h4 className="font-medium text-destructive">Health Advisory</h4>
                            <p className="text-sm text-muted-foreground mt-1">
                              Air quality is {status.label.toLowerCase()}. {status.advice}
                              Consider wearing a mask if going outdoors.
                            </p>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </Card>
            ) : (
              <Card className="p-12 text-center">
                <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Select a city to view details</p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
