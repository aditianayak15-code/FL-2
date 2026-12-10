"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { buildBrief, projectNameFrom } from "@/lib/brief";
import type { AnalyzeResponse, CompareResponse, Point } from "@/lib/types";

interface ProjectContextValue {
  message: string;
  setMessage: (value: string) => void;
  data: AnalyzeResponse | null;
  setData: (value: AnalyzeResponse | null) => void;
  chosen: Record<string, number>;
  setChosen: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  replies: Record<string, string>;
  setReplies: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  results: Record<string, CompareResponse>;
  setResults: React.Dispatch<React.SetStateAction<Record<string, CompareResponse>>>;
  checked: Record<string, boolean>;
  setChecked: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  /** Set by another page when it wants the review page to run at once. */
  pendingAnalyze: boolean;
  requestAnalyze: () => void;
  clearPending: () => void;
  points: Point[];
  agreedPoints: Point[];
  brief: ReturnType<typeof buildBrief>;
  counts: { Confirmed: number; Unclear: number; Missing: number };
  projectName: string;
  lockedCount: number;
  resetProject: () => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, CompareResponse>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [pendingAnalyze, setPendingAnalyze] = useState(false);

  const points = data?.points ?? [];

  const agreedPoints = useMemo<Point[]>(() => {
    return points.map((point) => {
      const pick = chosen[point.id];
      const verdict = results[point.id]?.verdict;
      if (verdict === "Match" && pick !== undefined && point.readings[pick]) {
        return { ...point, label: "Confirmed", readings: [point.readings[pick]] };
      }
      return point;
    });
  }, [points, chosen, results]);

  const brief = useMemo(
    () => buildBrief(agreedPoints, projectNameFrom(data?.message ?? "")),
    [agreedPoints, data],
  );

  const counts = useMemo(() => {
    return agreedPoints.reduce(
      (acc, point) => {
        acc[point.label] += 1;
        return acc;
      },
      { Confirmed: 0, Unclear: 0, Missing: 0 },
    );
  }, [agreedPoints]);

  const lockedCount = useMemo(
    () => Object.values(results).filter((result) => result.verdict === "Match").length,
    [results],
  );

  const requestAnalyze = useCallback(() => setPendingAnalyze(true), []);
  const clearPending = useCallback(() => setPendingAnalyze(false), []);

  const resetProject = useCallback(() => {
    setMessage("");
    setData(null);
    setChosen({});
    setReplies({});
    setResults({});
    setChecked({});
    setPendingAnalyze(false);
  }, []);

  const value: ProjectContextValue = {
    message,
    setMessage,
    data,
    setData,
    chosen,
    setChosen,
    replies,
    setReplies,
    results,
    setResults,
    checked,
    setChecked,
    pendingAnalyze,
    requestAnalyze,
    clearPending,
    points,
    agreedPoints,
    brief,
    counts,
    projectName: data ? projectNameFrom(data.message) : "New project",
    lockedCount,
    resetProject,
  };

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject(): ProjectContextValue {
  const context = useContext(ProjectContext);
  if (!context) throw new Error("useProject must be used inside ProjectProvider");
  return context;
}
