import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db } from "./client";
import type { ActivityResult } from "@/lib/carbonEngine";

// ==========================================
// PROFILES
// ==========================================

export interface ProfileData {
  id?: string;
  user_id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  location_city: string | null;
  location_country: string | null;
  total_carbon_saved: number;
  eco_score: number;
  streak_days: number;
  weekly_budget: number;        // kg CO₂ — default 20
  badges: string[];             // list of earned badge IDs
}

const profilesCol = () => collection(db, "profiles");

export async function getProfileByUserId(userId: string): Promise<ProfileData | null> {
  const q = query(profilesCol(), where("user_id", "==", userId));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const docSnap = snapshot.docs[0];
  return { id: docSnap.id, ...docSnap.data() } as ProfileData;
}

export async function createProfile(userId: string, data: Partial<ProfileData>): Promise<void> {
  const profileRef = doc(profilesCol());
  await setDoc(profileRef, {
    user_id: userId,
    username: data.username || null,
    full_name: data.full_name || null,
    avatar_url: data.avatar_url || null,
    location_city: data.location_city || null,
    location_country: data.location_country || null,
    total_carbon_saved: 0,
    eco_score: 0,
    streak_days: 0,
    weekly_budget: 20,
    badges: [],
    created_at: serverTimestamp(),
  });
}

export async function upsertProfile(userId: string, data: Partial<ProfileData>): Promise<void> {
  const existing = await getProfileByUserId(userId);
  if (!existing || !existing.id) {
    await createProfile(userId, data);
    return;
  }
  const docRef = doc(db, "profiles", existing.id);
  await updateDoc(docRef, { ...data });
}

// Alias used by Profile page
export const updateProfileByUserId = upsertProfile;

export async function getLeaderboard(
  sortField: "eco_score" | "total_carbon_saved" | "streak_days" = "eco_score",
  maxResults = 50
): Promise<ProfileData[]> {
  const q = query(profilesCol(), orderBy(sortField, "desc"), limit(maxResults));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ProfileData));
}

// ==========================================
// CARBON ACTIVITIES  (new structure)
// ==========================================

/**
 * Stored activity — mirrors ActivityResult from carbonEngine plus Firestore id.
 * The `created_at` field is set server-side; `timestamp` is client ISO string.
 */
export interface StoredActivity extends ActivityResult {
  id?: string;
  user_id: string;
}

const carbonCol = () => collection(db, "carbon_activities");

/** Fetch all activities for a user, newest first */
export async function getCarbonActivities(userId: string): Promise<StoredActivity[]> {
  const q = query(
    carbonCol(),
    where("user_id", "==", userId)
    // removed orderBy("created_at", "desc") to avoid requiring a composite index
  );
  const snapshot = await getDocs(q);
  const activities = snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      timestamp:
        data.created_at?.toDate?.()?.toISOString() ||
        data.timestamp || new Date().toISOString(),
    } as StoredActivity;
  });

  return activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

/** Save a computed ActivityResult to Firestore */
export async function addCarbonActivity(
  userId: string,
  activity: ActivityResult
): Promise<void> {
  await addDoc(carbonCol(), {
    user_id: userId,
    ...activity,
    created_at: serverTimestamp(),   // server timestamp for ordering
  });
}

/** Delete an activity by Firestore doc id */
export async function deleteCarbonActivity(activityId: string): Promise<void> {
  await deleteDoc(doc(db, "carbon_activities", activityId));
}

// ==========================================
// AIR QUALITY READINGS (Firestore realtime)
// ==========================================

export interface AirQualityReading {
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

export function subscribeToAirQualityReadings(
  callback: (readings: AirQualityReading[]) => void
): () => void {
  const q = query(
    collection(db, "air_quality_readings"),
    orderBy("recorded_at", "desc"),
    limit(20)
  );
  return onSnapshot(q, (snapshot) => {
    const readings = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        recorded_at:
          data.recorded_at instanceof Timestamp
            ? data.recorded_at.toDate().toISOString()
            : data.recorded_at,
      } as AirQualityReading;
    });
    callback(readings);
  });
}
