import { useCallback, useEffect, useRef, useState } from 'react';

export type GpsStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'permission_denied'
  | 'timeout'
  | 'unavailable'
  | 'unsupported'
  | 'insecure_context';

export interface GpsResult {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: string;
}

export type CompassStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'relative_only'
  | 'permission_denied'
  | 'unsupported'
  | 'no_data'
  | 'insecure_context';

interface WebkitDeviceOrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}

interface DeviceOrientationEventConstructorWithPermission {
  new (type: string, eventInitDict?: DeviceOrientationEventInit): DeviceOrientationEvent;
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function normalizeHeading(deg: number): number {
  const n = ((deg % 360) + 360) % 360;
  return n >= 359.95 ? 0 : n;
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' ? legacy : 0;
}

function isLocalhostHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function hasSecureSensorContext(): boolean {
  if (typeof window === 'undefined') return false;
  return window.isSecureContext || isLocalhostHost();
}

export function useGeoLocation() {
  const [status, setStatus] = useState<GpsStatus>('idle');
  const [coords, setCoords] = useState<GpsResult | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestLocation = useCallback(
    (onSuccess?: (result: GpsResult) => void) => {
      if (!hasSecureSensorContext()) {
        setStatus('insecure_context');
        return;
      }
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setStatus('unsupported');
        return;
      }

      setStatus('loading');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!mountedRef.current) return;
          const result: GpsResult = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: new Date(pos.timestamp || Date.now()).toISOString(),
          };
          setCoords(result);
          setStatus('success');
          onSuccess?.(result);
        },
        (err) => {
          if (!mountedRef.current) return;
          if (err.code === err.PERMISSION_DENIED) {
            setStatus('permission_denied');
          } else if (err.code === err.TIMEOUT) {
            setStatus('timeout');
          } else {
            setStatus('unavailable');
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    },
    []
  );

  return { status, coords, requestLocation };
}

export function useDeviceCompass() {
  const [status, setStatus] = useState<CompassStatus>('idle');
  const [heading, setHeading] = useState<number | null>(null);
  const [smoothAngle, setSmoothAngle] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [isAbsolute, setIsAbsolute] = useState(false);

  const smoothRef = useRef<number | null>(null);
  const activeModeRef = useRef<'none' | 'absolute' | 'standard'>('none');
  const noDataTimerRef = useRef<number | null>(null);
  const absHandlerRef = useRef<((e: Event) => void) | null>(null);
  const stdHandlerRef = useRef<((e: Event) => void) | null>(null);
  const gotValidRef = useRef(false);
  const gotRelativeRef = useRef(false);
  const mountedRef = useRef(true);
  const sessionRef = useRef(0);

  const detachListeners = useCallback(() => {
    if (noDataTimerRef.current !== null) {
      window.clearTimeout(noDataTimerRef.current);
      noDataTimerRef.current = null;
    }
    if (absHandlerRef.current) {
      window.removeEventListener('deviceorientationabsolute', absHandlerRef.current, true);
      absHandlerRef.current = null;
    }
    if (stdHandlerRef.current) {
      window.removeEventListener('deviceorientation', stdHandlerRef.current, true);
      stdHandlerRef.current = null;
    }
    activeModeRef.current = 'none';
  }, []);

  const disableCompass = useCallback(() => {
    sessionRef.current += 1;
    detachListeners();
    gotValidRef.current = false;
    gotRelativeRef.current = false;
    smoothRef.current = null;
    setHeading(null);
    setSmoothAngle(null);
    setAccuracy(null);
    setIsAbsolute(false);
    setStatus('idle');
  }, [detachListeners]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
      detachListeners();
    };
  }, [detachListeners]);

  const applyHeading = useCallback((rawHeading: number, abs: boolean, acc?: number | null) => {
    const normalized = normalizeHeading(rawHeading);
    gotValidRef.current = true;
    if (noDataTimerRef.current !== null) {
      window.clearTimeout(noDataTimerRef.current);
      noDataTimerRef.current = null;
    }

    // Shortest-arc circular smoothing so crossing 359° -> 0° never spins backward
    if (smoothRef.current === null) {
      smoothRef.current = normalized;
    } else {
      const currentWrapped = normalizeHeading(smoothRef.current);
      const delta = ((normalized - currentWrapped + 540) % 360) - 180;
      smoothRef.current += delta * 0.28;
    }

    setHeading(normalized);
    setSmoothAngle(smoothRef.current);
    setIsAbsolute(abs);
    if (typeof acc === 'number' && acc >= 0) {
      setAccuracy(acc);
    }
    setStatus('active');
  }, []);

  const attachSensorListeners = useCallback(() => {
    detachListeners();
    gotValidRef.current = false;
    gotRelativeRef.current = false;

    const handleOrientation = (evt: Event, fromAbsoluteEvent: boolean) => {
      const e = evt as WebkitDeviceOrientationEvent;

      // 1. iOS / WebKit magnetic compass heading (already adjusted clockwise from North)
      if (typeof e.webkitCompassHeading === 'number' && Number.isFinite(e.webkitCompassHeading)) {
        const webkitAcc =
          typeof e.webkitCompassAccuracy === 'number' ? e.webkitCompassAccuracy : null;
        // Negative webkitCompassAccuracy on iOS means uncalibrated / invalid reading
        if (webkitAcc !== null && webkitAcc < 0) return;
        applyHeading(e.webkitCompassHeading, true, webkitAcc);
        return;
      }

      // 2. Standard W3C deviceorientationabsolute or absolute deviceorientation
      if (typeof e.alpha === 'number' && Number.isFinite(e.alpha)) {
        const screenAngle = getScreenOrientationAngle();
        const isAbsEvent = fromAbsoluteEvent || e.absolute === true;
        if (isAbsEvent) {
          const computed = normalizeHeading(360 - e.alpha + screenAngle);
          applyHeading(computed, true, null);
          return;
        }
        // Track that sensor events fired, but only as relative orientation (no magnetic north)
        gotRelativeRef.current = true;
      }
    };

    const supportsAbsoluteEvent = 'ondeviceorientationabsolute' in window;

    if (supportsAbsoluteEvent) {
      const absListener = (e: Event) => handleOrientation(e, true);
      absHandlerRef.current = absListener;
      activeModeRef.current = 'absolute';
      window.addEventListener('deviceorientationabsolute', absListener, true);
    } else {
      const stdListener = (e: Event) => handleOrientation(e, false);
      stdHandlerRef.current = stdListener;
      activeModeRef.current = 'standard';
      window.addEventListener('deviceorientation', stdListener, true);
    }

    // If no valid absolute heading arrives within 2.5s, fall back once to standard listener
    // (if we started on absolute) or surface a clear no-data / relative-only status.
    noDataTimerRef.current = window.setTimeout(() => {
      if (gotValidRef.current) return;

      if (supportsAbsoluteEvent && !stdHandlerRef.current) {
        const stdListener = (e: Event) => handleOrientation(e, false);
        stdHandlerRef.current = stdListener;
        window.addEventListener('deviceorientation', stdListener, true);

        noDataTimerRef.current = window.setTimeout(() => {
          if (gotValidRef.current) return;
          setStatus(gotRelativeRef.current ? 'relative_only' : 'no_data');
        }, 2000);
        return;
      }

      setStatus(gotRelativeRef.current ? 'relative_only' : 'no_data');
    }, 2500);
  }, [applyHeading, detachListeners]);

  const enableCompass = useCallback(async () => {
    if (!hasSecureSensorContext()) {
      setStatus('insecure_context');
      return;
    }
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setStatus('unsupported');
      return;
    }

    const sessionId = ++sessionRef.current;
    setStatus('requesting');
    const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventConstructorWithPermission;

    // iOS 13+ requires explicit permission call inside a direct user gesture
    if (typeof DOE.requestPermission === 'function') {
      try {
        const permission = await DOE.requestPermission();
        if (!mountedRef.current || sessionRef.current !== sessionId) return;
        if (permission !== 'granted') {
          setStatus('permission_denied');
          return;
        }
      } catch {
        if (!mountedRef.current || sessionRef.current !== sessionId) return;
        setStatus('permission_denied');
        return;
      }
    }

    if (!mountedRef.current || sessionRef.current !== sessionId) return;
    attachSensorListeners();
  }, [attachSensorListeners]);

  return {
    status,
    heading,
    smoothAngle,
    accuracy,
    isAbsolute,
    enableCompass,
    disableCompass,
  };
}
