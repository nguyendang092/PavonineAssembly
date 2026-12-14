import { useMemo, useSyncExternalStore } from "react";
import {
  getAnnualLeaveYearSnapshot,
  getLeaveAggYearSnapshot,
  isAnnualLeaveYearSnapshotReady,
  isLeaveAggYearSnapshotReady,
  subscribeAnnualLeaveYear,
  subscribeLeaveAggYear,
  subscribeAnnualLeaveDailySyncLock,
  getAnnualLeaveDailySyncLockSnapshot,
  isAnnualLeaveDailySyncLockLiveActive,
} from "./annualLeaveLiveStore";

export function useAnnualLeaveYearExternal(year, enabled = true) {
  const subscribe = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => () => {};
    }
    return (onChange) => subscribeAnnualLeaveYear(year, onChange);
  }, [year, enabled]);

  const getSnapshot = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => null;
    }
    return () => getAnnualLeaveYearSnapshot(year);
  }, [year, enabled]);

  const getReady = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => true;
    }
    return () => isAnnualLeaveYearSnapshotReady(year);
  }, [year, enabled]);

  const data = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const ready = useSyncExternalStore(subscribe, getReady, getReady);

  return { data, ready };
}

export function useAnnualLeaveDailySyncLock(year, enabled = true) {
  const subscribe = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => () => {};
    }
    return (onChange) => subscribeAnnualLeaveDailySyncLock(year, onChange);
  }, [year, enabled]);

  const getSnapshot = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => null;
    }
    return () => getAnnualLeaveDailySyncLockSnapshot(year);
  }, [year, enabled]);

  const getActive = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => false;
    }
    return () => isAnnualLeaveDailySyncLockLiveActive(year);
  }, [year, enabled]);

  const data = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const active = useSyncExternalStore(subscribe, getActive, getActive);

  return { data, active };
}

export function useLeaveAggYearExternal(year, enabled = true) {
  const subscribe = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => () => {};
    }
    return (onChange) => subscribeLeaveAggYear(year, onChange);
  }, [year, enabled]);

  const getSnapshot = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => null;
    }
    return () => getLeaveAggYearSnapshot(year);
  }, [year, enabled]);

  const getReady = useMemo(() => {
    if (!enabled || !year || !Number.isFinite(Number(year))) {
      return () => true;
    }
    return () => isLeaveAggYearSnapshotReady(year);
  }, [year, enabled]);

  const data = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const ready = useSyncExternalStore(subscribe, getReady, getReady);

  return { data, ready };
}
