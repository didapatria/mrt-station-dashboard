import { useEffect } from "react";
import { useMap } from "react-leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { useThemeStore } from "@/store/theme.store";

setWorkerUrl(workerUrl);

/** Positron or Dark of OpenFreeMap: no key, no limit, the credit must stay visible. https://openfreemap.org/tos/ */
export function BaseMapLayer() {
  const map = useMap();
  const { theme } = useThemeStore();

  useEffect(() => {
    const layer = maplibreGL({
      style: `https://tiles.openfreemap.org/styles/${theme === "dark" ? "dark" : "positron"}`,
      attributionControl: {
        customAttribution:
          '<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    });
    try {
      layer.addTo(map);
    } catch (error) {
      // Without WebGL the stations still show, on a plain background.
      console.warn("Base map is not available:", error);
      return;
    }
    return () => {
      layer.remove();
    };
  }, [map, theme]);

  return null;
}
