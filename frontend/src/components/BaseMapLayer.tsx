import { useEffect } from "react";
import { useMap } from "react-leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { useThemeStore } from "@/store/theme.store";

setWorkerUrl(workerUrl);

type Paint = "line-color" | "line-opacity" | "fill-color" | "text-color";

/** Stronger roads and labels than the plain style: toll roads yellow, main roads with a clear edge. */
const LOOK: Record<
  "light" | "dark",
  { style: string; paint: [layer: string, property: Paint, value: string | number][] }
> = {
  light: {
    style: "positron",
    paint: [
      ["water", "fill-color", "#a9d5ee"],
      ["waterway", "line-color", "#a9d5ee"],
      ["park", "fill-color", "#cfe8cb"],
      ["highway_minor", "line-color", "#dcdee1"],
      ["highway_major_casing", "line-color", "#858d97"],
      ["highway_motorway_casing", "line-color", "#d9962b"],
      ["highway_motorway_inner", "line-color", "#fccf5b"],
      ["highway_motorway_bridge_casing", "line-color", "#d9962b"],
      ["highway_motorway_bridge_inner", "line-color", "#fccf5b"],
      ["tunnel_motorway_casing", "line-color", "#d9962b"],
      ["tunnel_motorway_inner", "line-color", "#fde3a0"],
      ["boundary_3", "line-opacity", 0.35],
    ],
  },
  dark: {
    style: "dark",
    paint: [
      ["water", "fill-color", "#16303f"],
      ["waterway", "line-color", "#16303f"],
      ["landuse_park", "fill-color", "#16271c"],
      ["highway_minor", "line-color", "#262a2e"],
      ["highway_major_casing", "line-color", "#50575f"],
      ["highway_major_inner", "line-color", "#343a41"],
      ["highway_motorway_casing", "line-color", "#8a6a2a"],
      ["highway_motorway_inner", "line-color", "#5e4a20"],
      ["highway_name_other", "text-color", "#9aa1a9"],
      ["highway_name_motorway", "text-color", "#d3b673"],
      ["place_other", "text-color", "#b3bac2"],
      ["place_suburb", "text-color", "#b3bac2"],
      ["place_village", "text-color", "#b3bac2"],
      ["place_town", "text-color", "#c9ced4"],
      ["place_city", "text-color", "#e2e5e8"],
      ["place_city_large", "text-color", "#e2e5e8"],
    ],
  },
};

/** OpenFreeMap: no key, no limit, the credit must stay visible. https://openfreemap.org/tos/ */
export function BaseMapLayer() {
  const map = useMap();
  const { theme } = useThemeStore();

  useEffect(() => {
    map.attributionControl.setPrefix(false);
    const look = LOOK[theme === "dark" ? "dark" : "light"];
    const layer = maplibreGL({
      style: `https://tiles.openfreemap.org/styles/${look.style}`,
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
    const gl = layer.getMaplibreMap();
    gl.once("style.load", () => {
      for (const [id, property, value] of look.paint)
        if (gl.getLayer(id)) gl.setPaintProperty(id, property, value);
    });
    return () => {
      layer.remove();
    };
  }, [map, theme]);

  return null;
}
