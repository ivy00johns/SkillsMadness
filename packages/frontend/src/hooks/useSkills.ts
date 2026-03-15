import { useState, useCallback, useEffect, useRef } from 'react';
import type { Skill, GraphData, WSEvent } from '@skillsmadness/shared';
import { useWebSocket } from './useWebSocket';

interface UseSkillsResult {
  skills: Skill[];
  graphData: GraphData | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useSkills(): UseSkillsResult {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchingRef = useRef(false);

  const fetchAll = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setLoading(true);
    setError(null);

    try {
      const [skillsRes, graphRes] = await Promise.all([
        fetch('/api/skills'),
        fetch('/api/graph'),
      ]);

      if (!skillsRes.ok) throw new Error(`Skills fetch failed: ${skillsRes.status}`);
      if (!graphRes.ok) throw new Error(`Graph fetch failed: ${graphRes.status}`);

      const skillsData = await skillsRes.json() as { skills: Skill[]; total: number };
      const graphDataResult = await graphRes.json() as GraphData;

      setSkills(skillsData.skills);
      setGraphData(graphDataResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }, []);

  const handleWSEvent = useCallback((event: WSEvent) => {
    switch (event.type) {
      case 'skill:added':
      case 'skill:updated': {
        const updatedSkill = event.skill;
        setSkills((prev) => {
          const idx = prev.findIndex((s) => s.id === updatedSkill.id);
          if (idx === -1) return [...prev, updatedSkill];
          const next = [...prev];
          next[idx] = updatedSkill;
          return next;
        });
        // Refetch graph data since edges may have changed
        fetch('/api/graph')
          .then((r) => r.json())
          .then((data: GraphData) => setGraphData(data))
          .catch(() => void 0);
        break;
      }

      case 'skill:removed': {
        const removedId = event.skillId;
        setSkills((prev) => prev.filter((s) => s.id !== removedId));
        // Refetch graph
        fetch('/api/graph')
          .then((r) => r.json())
          .then((data: GraphData) => setGraphData(data))
          .catch(() => void 0);
        break;
      }

      case 'sync:changed': {
        const { skillId, target } = event;
        setSkills((prev) =>
          prev.map((s) => {
            if (s.id !== skillId) return s;
            const targets = s.sync_targets.map((t) =>
              t.target_dir === target.target_dir ? target : t
            );
            // Add target if not present
            if (!targets.some((t) => t.target_dir === target.target_dir)) {
              targets.push(target);
            }
            return { ...s, sync_targets: targets };
          })
        );
        break;
      }

      case 'scan:complete': {
        // Full refetch after scan
        void fetchAll();
        break;
      }
    }
  }, [fetchAll]);

  useWebSocket(handleWSEvent);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  return { skills, graphData, loading, error, refetch: fetchAll };
}
