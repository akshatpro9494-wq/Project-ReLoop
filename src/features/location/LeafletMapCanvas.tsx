import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface LeafletMapCanvasProps {
  lat: number;
  lng: number;
  onSelectCoordinates: (lat: number, lng: number) => void;
}

const markerIcon = L.divIcon({
  className: 'reloop-map-pin',
  html: `<div style="width:22px;height:22px;border-radius:9999px;background:#163D2B;border:3px solid #CDE89A;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const LeafletMapCanvas: React.FC<LeafletMapCanvasProps> = ({
  lat,
  lng,
  onSelectCoordinates,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 14,
    });

    const tileUrl =
      import.meta.env.VITE_OSM_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: markerIcon,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onSelectCoordinates(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      marker.setLatLng(ev.latlng);
      onSelectCoordinates(Number(ev.latlng.lat.toFixed(6)), Number(ev.latlng.lng.toFixed(6)));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []); // mount once

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], mapRef.current.getZoom(), { animate: true });
    }
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      data-testid="reloop-leaflet-map"
      className="w-full h-64 rounded-xl border border-[#242D28]/15 overflow-hidden z-0"
    />
  );
};

export default LeafletMapCanvas;
