import { useEffect, useReducer, useRef } from 'react';
import { motionOn } from './look.js';
import { LEAVE_MS, keepLeaving } from './leavingList.js';

// The rows to show: [{ item, leaving }]. A row that is gone from the list stays for its way out.
export function useLeaving(list, keyOf) {
  const shown = useRef([]);
  const [, again] = useReducer((n) => n + 1, 0);
  shown.current = motionOn() ? keepLeaving(shown.current, list, keyOf, Date.now()) : list.map((item) => ({ item }));
  const rows = shown.current, waits = rows.some((r) => r.leaving);
  useEffect(() => {
    if (!waits) return undefined;
    const id = setTimeout(again, LEAVE_MS + 20);
    return () => clearTimeout(id);
  }, [waits, rows.length]);
  return rows;
}
