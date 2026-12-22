import { TileLayer } from "react-leaflet";

// The usage policy asks for this exact address and a visible credit: https://operations.osmfoundation.org/policies/tiles/
export function OsmTileLayer() {
  return (
    <TileLayer
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      maxZoom={19}
    />
  );
}
